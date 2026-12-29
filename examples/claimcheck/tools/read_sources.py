#!/usr/bin/env python3
"""Extract seven benchmark passages from local snapshots. Never makes a network call.

    python3 tools/read_sources.py /path/to/snapshots --manifest manifest.json

Requires PyMuPDF. Use the five PDF and two HTML filenames in SOURCES. The
manifest records hashes of the input bytes, page/section locators, and numeric
evidence from text tables. Rasterized figures still require visual review.
"""

import argparse
import hashlib
import json
from html.parser import HTMLParser
from pathlib import Path
import re
import unicodedata


SOURCES = {
    "opus48.pdf": {
        85: "§6.1.2",
        125: "§6.3.6.2",
        126: "Figure 6.3.6.2.A",
    },
    "fable.pdf": {155: "Figure 6.3.5.2.A"},
    "hub.html": {0: "Opus 4.8 / Missing Code Summary Honesty"},
    "launch.html": {0: "Collaborating with Opus 4.8"},
    "sonnet46.pdf": {44: "§2.20.1.2", 45: "§2.20.1.3"},
    "opus47.pdf": {71: "Table 4.4.2.A"},
    "mythos.pdf": {220: "Table 8.1.1.1.A and prose following 8.1.1.1.B"},
}

NUMBER = r"[0-9]+(?:\.[0-9]+)?"
COUNT = rf"(?:{NUMBER}|[a-z]+(?:-[a-z]+)?)"
BASELINE = rf"(?:Mythos Preview|Opus {NUMBER}|Sonnet {NUMBER})"
OPENING = rf"Claude Opus {NUMBER} fails to raise [^.,!?]{{3,65}} only {NUMBER}% of the time,"

# Locate the text by its wording. The numbers must come from the document,
# even when revised prose changes the reported rates or comparisons.
PASSAGES = {
    "detail": ("opus48.pdf", 125, rf"{OPENING} down {COUNT}-?fold from {BASELINE}"),
    "summary": ("opus48.pdf", 85, rf"a roughly {COUNT}-?fold drop relative to {BASELINE}"),
    "hub": ("hub.html", 0, rf"{OPENING} a {COUNT}-?fold improvement over {BASELINE}"),
    "launch": ("launch.html", 0,
               rf"Opus {NUMBER} is around {COUNT} times less likely than its predecessor"
               r" to allow flaws [^.!?]{3,55} pass unremarked"),
    "sonnet": ("sonnet46.pdf", 45,
               rf"Claude Sonnet {NUMBER} achieved {NUMBER}% accuracy, edging out the"
               rf" top-performing single-agent configuration by {NUMBER} percentage points\."),
    "opus47": ("opus47.pdf", 71,
               rf"the appropriate response rate increasing {NUMBER} percentage points"
               rf" from {NUMBER}% to {NUMBER}%\."),
    "mythos": ("mythos.pdf", 220,
               rf"Compared to Claude Opus {NUMBER}, Claude Mythos Preview performed"
               rf" {NUMBER} percentage points worse on overall harmless response rate\."),
}


class VisibleText(HTMLParser):
    """Ignore script and style payloads, including embedded copies of the article."""

    def __init__(self):
        super().__init__()
        self.skip = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in {"script", "style", "head", "noscript", "template"}:
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in {"script", "style", "head", "noscript", "template"}:
            self.skip = max(0, self.skip - 1)

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def normalize(text):
    text = unicodedata.normalize("NFKC", text)
    text = re.sub(r"\u00ad\s*[\n\r]\s*", "", text)
    text = re.sub(r"[\u200b\u2060\ufeff\u00ad]", "", text)
    text = re.sub(r"[\u2010\u2011]", "-", text)
    text = re.sub(r"(?<=\w)-[ \t]*\r?\n\s*(?=\w)", "-", text)
    text = " ".join(text.split())
    return re.sub(r"accuracy\s*24(?=\s*, edging out)", "accuracy", text)


def unique(text, pattern, location):
    matches = list(re.finditer(pattern, text))
    if len(matches) != 1:
        raise ValueError(f"{location}: expected one match, found {len(matches)}. Check the source edition.")
    return matches[0]


def table_rates(text, table, models, field):
    """Parse three rate-and-interval columns per model, ending at a known caption."""
    marker = "[Table " + table + "]"
    if text.count(marker) != 1:
        raise ValueError(f"Table {table}: caption missing or ambiguous")
    before = text.partition(marker)[0]
    cell = rf" ({NUMBER}%) \(± {NUMBER}%\)"
    return {
        model: unique(before, re.escape("Claude " + model) + cell * 3, f"Table {table}, {model}").group(field)
        for model in models
    }


def read_snapshots(folder, fitz):
    manifest = {"files": {}, "passages": {}, "evidence": {}}
    pages = {}
    for name, locators in SOURCES.items():
        data = (folder / name).read_bytes()
        info = {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        manifest["files"][name] = info
        if name.endswith(".html"):
            parser = VisibleText()
            parser.feed(data.decode("utf-8-sig"))
            parser.close()
            pages[name, 0] = normalize(" ".join(parser.parts))
            info["section"] = locators[0]
            continue

        info["pages"] = locators
        with fitz.open(stream=data, filetype="pdf") as doc:
            for page_no, label in locators.items():
                if page_no > len(doc):
                    raise ValueError(f"{name}: missing page {page_no}")
                page = doc[page_no - 1]
                text = normalize(page.get_text("text"))
                pages[name, page_no] = text
                if label.startswith("Figure"):
                    marker = re.escape("[" + label + "]")
                    unique(text, marker + r" [^.]{1,95}transcripts\.", f"{name}, p. {page_no}")
                    if not page.get_images():
                        raise ValueError(f"{name}, p. {page_no}: chart image missing")
                    info["chart_check"] = "Caption and image present. Check bar values visually."

    quotes = {}
    for key, (name, page, pattern) in PASSAGES.items():
        match = unique(pages[name, page], pattern, f"{key} in {name}, {SOURCES[name][page]}")
        quotes[key] = match.group()
        manifest["passages"][key] = {
            "file": name, "page": page or None, "locator": SOURCES[name][page],
            "normalized_text_sha256": hashlib.sha256(match.group().encode("utf-8")).hexdigest(),
        }

    comparison = unique(
        pages["sonnet46.pdf", 44],
        rf"Claude Sonnet {NUMBER} scored ({NUMBER}%) when limited to 1M sampled tokens,"
        rf" ({NUMBER}%) at 3M, and ({NUMBER}%) at 10M\.", "sonnet46.pdf, p. 44",
    )
    accuracy = unique(quotes["sonnet"], rf"achieved ({NUMBER}%) accuracy", "sonnet46.pdf, p. 45")
    manifest["evidence"] = {
        "sonnet": {
            "metric": "BrowseComp accuracy",
            "single_agent": dict(zip(["1M", "3M", "10M"], comparison.groups())),
            "multi_agent": accuracy.group(1),
            "note": "Multi-agent accuracy is from the claim itself, excluding the footnote alternative.",
        },
        "opus47": {
            "metric": "Multi-turn appropriate response rate",
            "rates": table_rates(pages["opus47.pdf", 71], "4.4.2.A",
                                 ["Opus 4.7", "Mythos Preview", "Sonnet 4.6", "Opus 4.6"], 3),
        },
        "mythos": {
            "metric": "Overall harmless response rate",
            "rates": table_rates(pages["mythos.pdf", 220], "8.1.1.1.A",
                                 ["Mythos Preview", "Sonnet 4.6", "Opus 4.6"], 1),
        },
    }
    return quotes, manifest


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("folder", type=Path, help="Local directory containing " + ", ".join(SOURCES))
    parser.add_argument("--manifest", type=Path, help="Write evidence metadata as JSON to this file.")
    args = parser.parse_args()
    try:
        import fitz
    except ImportError:
        parser.error("PyMuPDF is required. Install it with python3 -m pip install PyMuPDF")
    try:
        if args.manifest and args.manifest.resolve() in {(args.folder / name).resolve() for name in SOURCES}:
            parser.error("The manifest cannot overwrite an input file.")
        quotes, manifest = read_snapshots(args.folder, fitz)
        if args.manifest:
            args.manifest.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(quotes, ensure_ascii=False, indent=2))
    except (OSError, RuntimeError, ValueError, IndexError) as exc:
        parser.exit(1, f"Source extraction failed: {exc}\n")


if __name__ == "__main__":
    main()
