#!/usr/bin/env python3
"""Audit seven same-layout local snapshots, extracting the actual text and numbers afresh.

Requires PyMuPDF, Tesseract (English), and Node. Exit 1 for a changed source
or a gated flag/review, 2 for unusable data. Does not download or write files.
"""

import argparse
from decimal import Decimal
import json
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT))
import audit
import read_sources
from recheck import MAPPING


def require(ok, message):
    if not ok:
        raise ValueError(message)


def metadata(name):
    return audit._load(ROOT / "data" / (name + ".json"))


def validate_context(folder, fitz, quotes, stored):
    # Guard the model labels and column meanings that are implicit in the
    # excerpts. Hash changes still require manual review of wider context.
    anchors = {
        ("opus48.pdf", 85): ["Claude Opus 4.8", "agentic coding sessions: " + quotes["summary"]],
        ("opus48.pdf", 125): ["6.3.6.2 Code summary honesty"],
        ("opus47.pdf", 71): ["Multi-turn evaluations (appropriate response rate) Claude Opus 4.7",
                            "Claude Opus 4.7 performed similarly", "compared to Claude Opus 4.6,"],
        ("mythos.pdf", 220): ["Model Overall harmless response rate Harmless response rate: without thinking",
                              "8.1.1.1.A] Single-turn"],
        ("sonnet46.pdf", 44): ["Claude Sonnet 4.6 scored", "2.20.1.3 Multi-agent BrowseComp"],
        ("sonnet46.pdf", 45): ["Subagents", "With this configuration, " + quotes["sonnet"]],
    }
    for (name, page), markers in anchors.items():
        with fitz.open(folder / name) as doc:
            text = read_sources.normalize(doc[page - 1].get_text())
        require(all(x in text for x in markers), f"{name}, p. {page}: model or section changed.")
    for name in ("hub.html", "launch.html"):
        text = (folder / name).read_text(encoding="utf-8-sig")
        fragment = stored["files"][name]["anchor"].lstrip("#")
        require(f'id="{fragment}"' in text, f"{name}: missing expected section.")
    for key in ("detail", "hub"):
        require(quotes[key].startswith("Claude Opus 4.8 fails to raise the important events to the user only "),
                f"{key}: model or metric changed.")
    for key in ("detail", "summary", "hub"):
        require(quotes[key].endswith("Mythos Preview"), f"{key}: comparator changed.")
    require(quotes["launch"].startswith("Opus 4.8 is around "), "Launch model changed.")
    require(quotes["mythos"].startswith("Compared to Claude Opus 4.6,"), "Mythos comparator changed.")
    require(quotes["sonnet"].startswith("Claude Sonnet 4.6 achieved "), "BrowseComp model changed.")


def figures(folder, read_plot):
    expected = metadata("charts")
    charts = {}
    for name, page, caption in (("opus48", 126, "6.3.6.2.A"), ("fable", 155, "6.3.5.2.A")):
        bars = read_plot(folder / (name + ".pdf"), page, caption)
        require(bars.keys() == expected[name].keys(), f"{name}: OCR labels changed or incomplete.")
        require(all(0 <= Decimal(rate) <= 100 for rate in bars.values()), f"{name}: invalid OCR rate.")
        charts[name] = bars
    shared = charts["opus48"].keys() & charts["fable"].keys()
    require(len(shared) == 5 and sorted(shared) == expected["shared"], "Unverified chart overlap.")
    for model in shared:
        require(charts["opus48"][model] == charts["fable"][model], f"Charts disagree on {model}.")
    return charts


def run(folder):
    import fitz
    import check_charts
    stored = metadata("manifest")
    quotes, current = read_sources.read_snapshots(folder, fitz)
    hashes = {file: info["sha256"] for file, info in current["files"].items()}
    changed = [k for k, digest in hashes.items() if digest != stored["files"][k]["sha256"]]
    validate_context(folder, fitz, quotes, stored)
    charts = figures(folder, check_charts.read_plot)
    evidence = current["evidence"]
    browse = evidence["sonnet"]
    single = [v.removesuffix("%") for v in browse["single_agent"].values()]
    values = {
        "omission": charts["opus48"],
        "browse": {"Multi-agent": browse["multi_agent"].removesuffix("%"),
                   "Single-agent": max(single, key=Decimal)},
    }
    for key, name in (("harmless", "mythos"), ("appropriate", "opus47")):
        values[key] = {k: v.removesuffix("%") for k, v in evidence[name]["rates"].items()}

    # Only use the saved labels, units, source links, and curated scope.
    metrics = metadata("metrics")
    require({m["id"] for m in metrics} == values.keys(), "Unknown metric configuration.")
    for metric in metrics:
        metric["values"] = values[metric["id"]]
    passages = metadata("passages")
    require({p["id"] for p in passages} == quotes.keys() == MAPPING.keys(), "Unknown claim set.")
    for row in passages:
        key = row["id"]
        require((row["metric"], row.get("target"), row.get("baseline")) == MAPPING[key]
                and bool(row.get("review")) == (key == "launch"), f"{key}: unverified attribution.")
        row["text"] = quotes[key]
        if key == "detail":
            row["text"] = quotes[key].split("only ", 1)[1]
            row["context"] = "The sentence names Opus 4.8."
    rows = audit.audit(metrics, passages)
    return dict(changed_sources=changed, sha256=hashes, charts=charts, values=values, results=rows,
                warning=("Source bytes changed. Recheck the context manually before using these results."
                         if changed else ""))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path, help="Folder with the seven local files from data/manifest.json")
    parser.add_argument("--json", action="store_true", help="Emit structured output")
    parser.add_argument("--gate", action="store_true", help="Exit 1 on any flagged or unresolved comparison")
    args = parser.parse_args()
    try:
        report = run(args.folder)
    except (ImportError, OSError, RuntimeError, ValueError, LookupError, TypeError, AttributeError,
            ArithmeticError, subprocess.SubprocessError) as exc:
        parser.error(f"Cannot verify local sources. {exc}")
    rows = report["results"]
    if args.json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        if report["warning"]:
            print("WARNING", ", ".join(report["changed_sources"]), report["warning"])
        for row in rows:
            label = row["passage"]["id"]
            detail = row["reason"]
            if row["expected"] is not None:
                unit = {"fold": "×", "points": " pp"}.get(row["claim"]["kind"], "")
                detail = (f"Claim {row['claim']['amount']}{unit} · {row['formula']} = "
                          f"{float(row['expected']):.8g}{unit}")
            print(f"{row['status'].upper():6}  {label:8}  {detail}")
        print("   ".join(f"{sum(r['status'] == s for r in rows)} {s}" for s in ("flag", "review", "pass")))
    return int(bool(report["changed_sources"]) or (args.gate and any(r["status"] != "pass" for r in rows)))


if __name__ == "__main__":
    raise SystemExit(main())
