# ClaimCheck

[Case study](https://denisetorres.netlify.app/claimcheck) · [Open the checker](https://denisetorres.netlify.app/claimcheck-tool.html#check) · [One-page review](https://denisetorres.netlify.app/ClaimCheck.pdf)

**Can the numbers in a chart support the sentence above it?**

Anthropic’s Opus 4.8 system card describes a fivefold drop in omissions compared with Mythos Preview. The chart shows 27.6% for Mythos Preview and 3.7% for Opus 4.8. Dividing those values gives **7.46×**. Even allowing for rounding to one decimal place, the factor is roughly 7.35× to 7.58×.

A different baseline, Opus 4.7 at 19.7%, gives 5.32×. That is a reason to ask the authors which comparison they intended. The published values alone cannot answer that question.

ClaimCheck gives an editor the original wording, the source, the arithmetic and a question to resolve before publication. It groups repeated claims so one correction can be tracked across documents.

## Review a report

[Open the workspace](https://denisetorres.netlify.app/claimcheck-tool.html#check). The Opus 4.8 example uses three rows from the chart and a paraphrase of the published comparison. All imported files are processed in your browser. No account or model API is required.

1. **Review table.** Choose a page from a PDF, drop in a cropped screenshot or paste a spreadsheet column with labels. CSV, TSV and plain text also work. Use the PDF text layer for tables. Select **Read as image** for a chart with printed rates. Choose one rate column at a time and check the extracted labels and decimal places before continuing.
2. **Check summary.** Choose a focus and indicate whether lower or higher is better. Paste or import the related prose, using the labels in the table and one comparison per sentence. Supply a missing baseline only when supported by context. Add the source page, figure and any notes. Review the proposed calculations before adding the table.
3. **Reference sheet.** Each comparison has the source values, an improvement factor, a signed relative change, and a signed percentage-point difference. A factor above one means improvement. The signed differences run from baseline to focus. A wording discrepancy stays visible even after the reviewer accepts the values. Filter, search or open a row to revise its table.
4. **Find mentions.** Search a full PDF or text document for terms like “fivefold” and related expressions. The Opus 4.8 PDF yields three candidates, including one unrelated cost comparison. Filter by nearby text “Mythos Preview” to see pages 85 and 125. Mark individual passages to add them to the report. A related expression requires an editorial decision.
5. **Export Excel.** The workbook includes formulas, notes, and a Mentions sheet when passages have been marked. Spreadsheet formulas recalculate when you edit rates. The wording status reflects the moment of export. Recheck the prose in the workspace after changing an input.

**Project files.** Tables, summaries, notes and marked passages are saved in this browser. Use Project → Save project to take a JSON copy to another device. The original PDF and unsaved drafts are excluded. Use Project → Clear project on shared devices. Review files can contain sensitive excerpts.

**Limits.** This is a prototype for English percentage comparisons. Confirm printed figures and scope manually. OCR can miss or misread rows, and separate tables can be mixed on a single page. Unlabeled bars cannot establish exact values. Document search uses PDF text, so image-only pages and unusual equivalents can be missed. A result marked Match confirms the checked arithmetic at the printed precision.

[Inspect the seven selected passages](https://denisetorres.netlify.app/claimcheck-examples.html) for the original editorial review and a standalone batch checker.

## Review results

The review covers seven selected passages across four system cards and two web pages. A fifth system card provides a cross-check of five shared chart values.

| Decision | Evidence |
| --- | --- |
| One discrepancy in three places | [Opus 4.8 summary, p. 85](https://assets.claude.com/0f0c97ad20d8005706296bd92aa1c27c6b2f4f61.pdf#page=85), [detail, p. 125](https://assets.claude.com/0f0c97ad20d8005706296bd92aa1c27c6b2f4f61.pdf#page=125) and [Transparency Hub](https://www.anthropic.com/transparency#missing-code-summary-honesty), compared with [Figure 6.3.6.2.A, p. 126](https://assets.claude.com/0f0c97ad20d8005706296bd92aa1c27c6b2f4f61.pdf#page=126). |
| One open question | The [launch announcement](https://www.anthropic.com/news/claude-opus-4-8#collaborating-with-opus-48) refers to a predecessor. Confirm which evaluation and model support the claim. |
| Three matches | The percentage-point comparisons for Mythos Preview, Opus 4.7 and Sonnet 4.6 match the reported figures at the stated precision. One Sonnet input comes from the sentence itself, so that check verifies the subtraction only. |

The omission evaluation used supplied coding transcripts with known problems. The results apply to those test conditions. They cannot establish how often a model will miss a problem in a live project.

## Run locally

The [workspace](../../public/claimcheck-lab) uses locally served PDF.js and Tesseract.js assets. Their versions are locked under runtime. To run from the repository root with Node 22.13+ and Python 3.9+, use

```sh
npm run claimcheck:assets
node --test examples/claimcheck/tests/*.test.mjs
python3 -m http.server 8040 --bind 127.0.0.1 --directory public
```

Visit http://127.0.0.1:8040/claimcheck-tool.html in a current browser. The [seven-example viewer](../../public/claimcheck-examples.html) also works as a standalone HTML file. The separate command-line checker can audit lists of prepared claims without a browser.

From the repository root, run

```sh
cd examples/claimcheck
python3 -B audit.py
python3 -B audit.py examples/try.txt --metric omission --json
python3 -B verify.py data/metrics.json examples/claims.json
python3 -B -m unittest discover -s tests -v
python3 -B build.py ../../public/claimcheck-examples.html
```

For a review before release, place one comparison per line in a UTF-8 file and run `python3 -B audit.py draft.txt --metric omission --gate`. Use `--data rates.json --metric custom` for a new data source. Provide decimal strings to preserve the precision printed in the report. For example, a reference file for a miss rate could contain

```json
[{"id":"custom","label":"Miss rate","direction":"lower","values":{"Original":"20.0","Revised":"5.0"},"source":"Example table"}]
```

The gate returns 0 when all claims match, 1 when any claim needs attention, and 2 for invalid input. The published sample deliberately returns 1 with the gate enabled.

## Reproduce the source review

The [manifest](data/manifest.json) records the original URLs, filenames, page numbers and file hashes. The [excerpts](data/passages.json) identify where the surrounding text supplied a model name or other context. Save the seven documents locally under the listed filenames, with web pages saved as the server returned them. This step requires PyMuPDF and Tesseract OCR with English language data.

```sh
python3 -B tools/run_sources.py /path/to/snapshots --gate
python3 -B tools/recheck.py /path/to/snapshots
```

The first command extracts the comparison text, reads the tables, matches chart values and labels by position and recalculates each comparison. Changed documents trigger review even when the arithmetic matches. The second checks for exact agreement with the original files and evidence. Even unrelated HTML changes can affect the hashes.

## What a reviewer still decides

The browser uses exact integer fractions. The command line repeats the arithmetic with Python decimals and stops if the results disagree. Both use the same extracted labels. An editor should still confirm the population, settings, direction of change and intended meaning.

A discrepancy signals a reversed direction or a difference that display rounding cannot explain. The checker asks for review if the labels are unclear, a calculation is undefined, or the original unrounded figures could plausibly support the wording. Rounding bounds describe display precision only. They convey no statistical confidence.

The text parser supports a limited set of English comparisons. Source extraction targets the listed document layouts. The 60 Python tests and 32 Node tests cover the sample, import, comparison logic, workbook and search edge cases. They do not estimate accuracy across arbitrary reports.

To exercise the new workspace with Playwright and openpyxl, serve the site as shown above. From the repository root run `python3 examples/claimcheck/tools/workspace_test.py`. Add `--card /path/to/opus48.pdf` for extraction and search against the original 246-page card.

From the examples/claimcheck directory, to test the standalone viewer, install Playwright for Python and Chromium, then run `python3 -B tools/browser_test.py ../../public/claimcheck-examples.html`. The test covers four screen widths, both exports, built-in examples, custom rates, direct links and local computation without network requests.

---

Independent project by Denise Torres Jiménez. Implementation assisted by AI. No affiliation with Anthropic.

