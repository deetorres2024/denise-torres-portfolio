"use client";
import {useState} from "react";
import charts from "../../examples/claimcheck/data/charts.json";
import styles from "./review.module.css";

const values: Record<string, string> = charts.opus48;
const target = "Opus 4.8";
const baselines = ["Mythos Preview", "Opus 4.7"];
const labels = [...baselines, target];
const largest = Math.max(...labels.map(label => Number(values[label])));

export default function Baseline() {
  const [base,setBase] = useState(baselines[0]);
  const factor = Number(values[base]) / Number(values[target]);
  return <figure className={styles.figure}>
    <figcaption>Summaries that omitted an important issue</figcaption>
    <div className={styles.bars}>
      {labels.map(label => <div key={label} data-included={label===base || label===target}>
        <span>{label}</span>
        <div className={styles.rail}><div style={{width: String(100*Number(values[label])/largest)+"%"}} /></div>
        <b>{values[label]}%</b>
      </div>)}
    </div>
    <div className={styles.label} id="baseline">Choose a baseline</div>
    <div role="group" aria-labelledby="baseline" className={styles.switch}>
      {baselines.map(label => <button type="button" aria-pressed={base===label} key={label} onClick={()=>setBase(label)}>{label}</button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <div className={styles.formula}><span>{values[base]} ÷ {values[target]} = </span><b>{factor.toFixed(2)}×</b></div>
      <p>{base===baselines[0] ? "The named baseline gives a larger reduction than the fivefold figure in the text." : "This comparison rounds to fivefold. The arithmetic alone can’t tell us which baseline the authors intended."}</p>
    </div>
    <small>Figure 6.3.6.2.A · Three of six models shown</small>
  </figure>;
}
