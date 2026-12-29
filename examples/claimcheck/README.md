# ClaimCheck

[Case study](https://denisetorres.netlify.app/claimcheck) · [Open the checker](https://denisetorres.netlify.app/claimcheck-tool.html#check) · [One-page review](https://denisetorres.netlify.app/ClaimCheck.pdf)

**Can the numbers in a chart support the sentence above it?**

Anthropic’s Opus 4.8 system card describes a fivefold drop in omissions compared with Mythos Preview. The chart shows 27.6% for Mythos Preview and 3.7% for Opus 4.8. Dividing those values gives **7.46×**. Even allowing for rounding to one decimal place, the factor is roughly 7.35× to 7.58×.

A different baseline, Opus 4.7 at 19.7%, gives 5.32×. That is a reason to ask the authors which comparison they intended. The published values alone cannot answer that question.

ClaimCheck gives an editor the original wording, the source, the arithmetic and a question to resolve before publication. It groups repeated claims so one correction can be tracked across documents.

## Try it in a minute

Open **Check a claim**, choose **Code summary omissions** and try these illustrative examples.

| Button | What to look for |
| --- | --- |
| Change baseline | The example applies 7.46× to Sonnet 4.6. Its omission rate is 65.2%. The checker recalculates 65.2 ÷ 3.7 and flags the discrepancy. |
| Recalculate | The same comparison now states 17.62×, which agrees with the displayed rates. |
| % vs. points | A drop from 27.6% to 3.7% equals 23.9 percentage points, or 86.6% relative to the original rate. |

To check another report, select **Use my own rates**, enter names and percentages, and choose whether a higher or lower rate is better. Use the same names in each sentence. All calculations run in your browser. Export a JSON record to save the results.

## Review results

The review covers seven selected passages across four system cards and two web pages. A fifth system card provides a cross-check of five shared chart values.

| Decision | Evidence |
| --- | --- |
| One discrepancy in three places | [Opus 4.8 summary, p. 85](https://assets.claude.com/0f0c97ad20d8005706296bd92aa1c27c6b2f4f61.pdf#page=85), [detail, p. 125](https://assets.claude.com/0f0c97ad20d8005706296bd92aa1c27c6b2f4f61.pdf#page=125) and [Transparency Hub](https://www.anthropic.com/transparency#missing-code-summary-honesty), compared with [Figure 6.3.6.2.A, p. 126](https://assets.claude.com/0f0c97ad20d8005706296bd92aa1c27c6b2f4f61.pdf#page=126). |
| One open question | The [launch announcement](https://www.anthropic.com/news/claude-opus-4-8#collaborating-with-opus-48) refers to a predecessor. Confirm which evaluation and model support the claim. |
| Three matches | The percentage-point comparisons for Mythos Preview, Opus 4.7 and Sonnet 4.6 match the reported figures at the stated precision. One Sonnet input comes from the sentence itself, so that check verifies the subtraction only. |

The omission evaluation used supplied coding transcripts with known problems. The results apply to those test conditions. They cannot establish how often a model will miss a problem in a live project.

## Run locally

The [standalone HTML](../../public/claimcheck-tool.html) works offline in a current browser. The source below uses Python 3.9+ and Node.js 18+. The core checks require no third-party packages or API keys.

From the repository root, run

```sh
cd examples/claimcheck
python3 -B audit.py
python3 -B audit.py examples/try.txt --metric omission --json
python3 -B verify.py data/metrics.json examples/claims.json
python3 -B -m unittest discover -s tests -v
python3 -B build.py ../../public/claimcheck-tool.html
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

The text parser supports a limited set of English comparisons. Source extraction targets the listed document layouts. The 60 automated tests cover the sample and specific edge cases. They do not estimate accuracy across arbitrary reports.

To test the interface, install Playwright for Python and Chromium, then run `python3 -B tools/browser_test.py ../../public/claimcheck-tool.html`. The test covers four screen widths, both exports, built-in examples, custom rates, direct links and local computation without network requests.

---

Independent project by Denise Torres Jiménez. Implementation assisted by AI. No affiliation with Anthropic.

