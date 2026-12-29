import Link from "next/link";
import type { Metadata } from "next";
import Baseline from "./Baseline";
import styles from "./review.module.css";

const title = "ClaimCheck | Denise Torres";
const description = "An editorial review of seven numerical claims in Anthropic publications and an interactive tool for checking the calculations behind them.";
const url = "https://denisetorres.netlify.app/claimcheck";
const card = "https://assets.claude.com/0f0c97ad20d8005706296bd92aa1c27c6b2f4f61.pdf#page=";
const source = "https://github.com/deetorres2024/denise-torres-portfolio/tree/main/examples/claimcheck";
export const metadata: Metadata = {
  title, description, alternates: {canonical: url},
  openGraph: {title, description, url, type: "article"},
  twitter: {card:"summary", title, description},
};

export default function ClaimCheck() {
  return (
    <div className={styles.page}>
      <a href="#main" className={styles.skip}>Skip to case study</a>
      <header className={styles.nav}>
        <Link href="/" className={styles.signature}>Denise Torres</Link>
        <nav aria-label="Case study"><Link href="/">Portfolio</Link><a href={source}>GitHub</a></nav>
      </header>
      <main id="main">
        <div className={styles.lede}>
          <div className={styles.label}>Research operations <span>/</span> Editorial review</div>
          <h1>ClaimCheck</h1>
          <p>I built a tool with AI to check whether the math in a research report supports what the prose says.</p>
          <div className={styles.actions}>
            <a className={styles.primary} href="/claimcheck-tool.html#check">Try ClaimCheck</a>
            <a className={styles.secondary} href="/ClaimCheck.pdf">One-page review <span>PDF</span></a>
          </div>
        </div>

        <section className={styles.story} aria-labelledby="question">
          <div>
            <div className={styles.label}>01 <span>/</span> The finding</div>
            <h2 id="question">Fivefold, compared with what?</h2>
            <p>Imagine a test fails during a coding session. When you ask for a progress update, will the model tell you?</p>
            <p>Anthropic gave models transcripts of coding sessions with known problems and measured how often their summaries left out an important issue.</p>
            <p>The Opus 4.8 system card described a fivefold drop in omissions compared with Mythos Preview. When I divided the two rates in the chart, I got <strong>7.46</strong>.</p>
            <div className={styles.sources}>
              <a href={card+"125"}>Read the claim, p. 125</a>
              <a href={card+"126"}>See the chart, p. 126</a>
            </div>
          </div>
          <Baseline />
        </section>

        <section className={styles.note} aria-labelledby="editor">
          <div className={styles.label}>02 <span>/</span> Editorial judgment</div>
          <h2 id="editor">What I’d ask the researcher</h2>
          <blockquote>“I’m getting a 7.46-fold drop using Mythos Preview as the baseline and a 5.32-fold drop using Opus 4.7. Could you confirm which baseline and evaluation run the fivefold figure comes from?”</blockquote>
          <p>Both comparisons show fewer omissions. I’d confirm the intended comparison against the original results, then check all three places where it appears.</p>
          <div className={styles.sources}>
            <a href={card+"85"}>System card summary</a>
            <a href={card+"125"}>Detailed results</a>
            <a href="https://www.anthropic.com/transparency#missing-code-summary-honesty">Transparency Hub</a>
          </div>
        </section>

        <section className={styles.outcomes} aria-labelledby="review">
          <div>
            <div className={styles.label}>03 <span>/</span> The workflow</div>
            <h2 id="review">One comparison, three places to check.</h2>
            <p>When the same claim travels from a results section to a summary and a public website, an edit in one place can leave two more unresolved.</p>
            <p>ClaimCheck groups repeated comparisons and links back to each source. I can change the wording, run the check again and see which passages still need attention.</p>
          </div>
          <div className={styles.tally}>
            <h3>Seven selected passages</h3>
            <dl>
              <div><dt>3</dt><dd>passages shared one discrepancy</dd></div>
              <div><dt>3</dt><dd>comparisons matched the reported figures</dd></div>
              <div><dt>1</dt><dd>announcement left the baseline unclear</dd></div>
            </dl>
            <a className={styles.under} href="/claimcheck-tool.html">Inspect all seven passages</a>
          </div>
        </section>
        <section className={styles.method} aria-labelledby="method">
          <h2 id="method">How to use it</h2>
          <p>Choose a metric or enter your own rates. Paste a comparison using the exact labels. The checker reads the amount, direction and units, then recalculates the claim. Try changing “percentage points” to “percent” and watch what happens.</p>
          <div className={styles.actions}>
            <a className={styles.primary} href="/claimcheck-tool.html#check">Check a claim</a>
            <a className={styles.under} href={source}>View code and tests on GitHub</a>
          </div>
          <details><summary>Scope, limitations and AI use</summary>
            <p>This independent prototype covers percentage rates, percentage-point differences, relative changes and ratios. I chose seven examples to test the workflow. The sample is too small to estimate how often it would catch errors in other reports.</p>
            <p>I used AI to help review the evidence, implement the checker and run tests. The browser does the arithmetic locally. The command-line version also checks the calculation in Python. Both use the same interpretation of the sentence, so a reviewer still needs to verify the labels, metric and context.</p>
            <p>The chart shows point estimates from a specific evaluation. The original includes confidence intervals. These rates describe summaries of supplied transcripts. They cannot establish how often a model would miss a problem in a live project.</p>
            <p>The source extraction scripts are specific to the selected documents. The interactive checker accepts one claim per line and may misinterpret unfamiliar phrasing.</p>
          </details>
        </section>
      </main>
      <footer className={styles.foot}>
        <span>Denise Torres Jiménez · Independent project</span>
        <Link href="/#research">More research</Link>
      </footer>
    </div>
  );
}
