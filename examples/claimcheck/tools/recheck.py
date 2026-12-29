#!/usr/bin/env python3
"""Re-extract and verify the seven local source snapshots against data/.

From ClaimCheck run python3 tools/recheck.py /path/to/snapshots.
Requires PyMuPDF and Tesseract with English language data. No downloads.
"""

import argparse
from decimal import Decimal
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys


DATA = Path(__file__).resolve().parents[1] / "data"
MAPPING = {
    "detail": ("omission", "Opus 4.8", None),
    "summary": ("omission", "Opus 4.8", None),
    "hub": ("omission", None, None),
    "launch": ("omission", None, None),
    "mythos": ("harmless", None, None),
    "opus47": ("appropriate", "Opus 4.7", "Opus 4.6"),
    "sonnet": ("browse", "Multi-agent", None),
}


def load(name):
    return json.loads((DATA / (name + ".json")).read_text(encoding="utf-8"))


def indexed(name):
    rows = load(name)
    records = {row["id"]: row for row in rows}
    if len(records) != len(rows):
        raise ValueError(f"Duplicate id in {name}.json")
    return records


def compare(label, actual, expected):
    if actual != expected:
        raise ValueError(f"Mismatch in {label}. Review the source and saved evidence.")


def check_sources(folder, fitz, read_snapshots):
    stored = load("manifest")
    quotes, observed = read_snapshots(folder, fitz)
    compare("Snapshot inventory", observed["files"].keys(), stored["files"].keys())
    changed = []
    for name, info in observed["files"].items():
        if info["sha256"] != stored["files"][name]["sha256"]:
            changed.append(name)
    if changed:
        raise ValueError("Snapshot SHA-256 changed for " + ", ".join(changed)
                         + ". Even unrelated page edits change the hash. Check the edition.")
    for name, info in observed["files"].items():
        for field, value in info.items():
            if field == "pages":
                value = {str(page): locator for page, locator in value.items()}
            compare(f"{name} {field}", value, stored["files"][name][field])

    passages = indexed("passages")
    compare("Passage ids", passages.keys(), MAPPING.keys())
    compare("Manifest ids", stored["passages"].keys(), passages.keys())
    # The distributed excerpt begins at the numerical rate. The full sentence
    # fragment still contributes to the normalized hash in the manifest.
    quotes["detail"] = quotes["detail"].split("only ", 1)[1]
    for key, row in passages.items():
        meta = stored["passages"][key]
        file_info = stored["files"][meta["file"]]
        fragment = f'#page={meta["page"]}' if meta["page"] else file_info["anchor"]
        compare(f"{key} URL", row["url"], file_info["url"] + fragment)
        compare(f"{key} excerpt", row["text"], quotes[key])
        compare(f"{key} excerpt hash", hashlib.sha256(quotes[key].encode()).hexdigest(),
                meta["excerpt_sha256"])
        for field, value in observed["passages"][key].items():
            compare(f"{key} {field}", value, meta[field])
        compare(f"{key} attribution", (row["metric"], row.get("target"), row.get("baseline")),
                MAPPING[key])
        compare(f"{key} review status", bool(row.get("review", "").strip()), key == "launch")
    compare("Extracted numeric evidence", observed["evidence"], stored["evidence"])
    return observed["evidence"]


def check_figures(folder, read_plot):
    first = read_plot(folder / "opus48.pdf", 126, "6.3.6.2.A")
    second = read_plot(folder / "fable.pdf", 155, "6.3.5.2.A")
    saved = load("charts")
    compare("Opus 4.8 figure OCR", first, saved["opus48"])
    compare("Fable 5 figure OCR", second, saved["fable"])
    common = sorted(first.keys() & second.keys())
    compare("Overlapping chart labels", common, saved["shared"])
    compare("Bar counts", (len(first), len(second), len(common)), (6, 7, 5))
    for name in common:
        compare(f"Shared chart value for {name}", first[name], second[name])
    return first


def check_metrics(evidence, omission):
    def rates(key):
        return {name: rate.removesuffix("%") for name, rate in evidence[key]["rates"].items()}

    sonnet = evidence["sonnet"]
    best = max((rate.removesuffix("%") for rate in sonnet["single_agent"].values()), key=Decimal)
    observed = {
        "omission": omission,
        "harmless": rates("mythos"),
        "appropriate": rates("opus47"),
        "browse": {"Multi-agent": sonnet["multi_agent"].removesuffix("%"), "Single-agent": best},
    }
    metrics = indexed("metrics")
    compare("Metric ids", metrics.keys(), observed.keys())
    for key, values in observed.items():
        compare(f"{key} values", values, metrics[key]["values"])
        compare(f"{key} direction", metrics[key]["direction"], "lower" if key == "omission" else "higher")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path, help="Directory with the seven files listed in data/manifest.json.")
    args = parser.parse_args()
    try:
        import fitz
        from read_sources import read_snapshots
        from check_charts import read_plot
    except ImportError as exc:
        parser.error(f"Recheck tools need PyMuPDF and the adjacent helper scripts ({exc}).")
    if not shutil.which("tesseract"):
        parser.error("Install Tesseract OCR with English data and put tesseract on PATH.")
    try:
        evidence = check_sources(args.folder, fitz, read_snapshots)
        omission = check_figures(args.folder, read_plot)
        check_metrics(evidence, omission)
    except subprocess.CalledProcessError as exc:
        parser.exit(1, "Tesseract OCR failed. Check English language data. "
                    + (exc.stderr or b"").decode(errors="replace").strip() + "\n")
    except (OSError, ValueError, RuntimeError, LookupError, TypeError, AttributeError) as exc:
        parser.exit(1, f"Source recheck failed: {exc}\n")
    print("Verified 7 snapshot hashes, 7 passages, 2 OCR charts with 5 shared values, and 4 metric sets.")


if __name__ == "__main__":
    sys.dont_write_bytecode = True
    main()
