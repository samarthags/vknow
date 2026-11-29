import { useEffect, useMemo, useRef, useState } from "react";
import { FaArrowRight, FaChartLine } from "react-icons/fa";
import { compositeScore, estimateRank, formatNumber, KCET_MAX, MAX_RANK, PUC_MAX } from "../lib/rank";
import { reducedMotion, useCountUp } from "../lib/motion";
import { Empty, NumberField, PageHead } from "../components/ui";

function RankResult({ result }) {
  const score = useCountUp(result.score, 1300);
  const low = useCountUp(result.low, 1500, 150);
  const high = useCountUp(result.high, 1500, 150);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const C = 2 * Math.PI * 52;
  const top = Math.max(0.01, ((result.low + result.high) / 2 / MAX_RANK) * 100);

  return (
    <div className="result">
      <div className="gauge">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="g-track" cx="60" cy="60" r="52" />
          <circle
            className="g-fill"
            cx="60"
            cy="60"
            r="52"
            style={{ strokeDasharray: C, strokeDashoffset: on ? C * (1 - result.score / 200) : C }}
          />
        </svg>
        <div className="gauge-c">
          <span className="gauge-num">{score.toFixed(1)}</span>
          <span className="gauge-of">of 200</span>
        </div>
      </div>

      <div className="result-body">
        <p className="label">Estimated rank</p>
        <p className="big">
          {formatNumber(low)}
          <span className="dash">–</span>
          {formatNumber(high)}
        </p>
        <div className="facts">
          <span className="fact">KCET {result.kcet} / 180</span>
          <span className="fact">PUC {result.puc} / 600</span>
          <span className="fact fact-dark">Roughly top {top < 1 ? top.toFixed(2) : top.toFixed(1)}%</span>
        </div>
        <p className="muted">A rough estimate for planning only. Not an official KEA rank.</p>
      </div>
    </div>
  );
}

export default function PredictRank() {
  const [kcet, setKcet] = useState("");
  const [puc, setPuc] = useState("");
  const [shown, setShown] = useState(0);
  const resultRef = useRef(null);

  const kcetNum = Number(kcet);
  const pucNum = Number(puc);
  const kcetValid = kcet !== "" && kcetNum >= 0 && kcetNum <= KCET_MAX;
  const pucValid = puc !== "" && pucNum >= 0 && pucNum <= PUC_MAX;

  const result = useMemo(() => {
    if (!kcetValid || !pucValid) return null;
    const score = compositeScore(kcetNum, pucNum);
    const rank = estimateRank(score);
    return {
      kcet: kcetNum,
      puc: pucNum,
      score,
      low: Math.max(1, Math.round(rank * 0.85)),
      high: Math.min(MAX_RANK, Math.round(rank * 1.15)),
    };
  }, [kcetValid, pucValid, kcetNum, pucNum]);

  const onSubmit = (e) => {
    e.preventDefault();
    if (!result) return;
    setShown((n) => n + 1);
    if (window.innerWidth < 960 && resultRef.current) {
      requestAnimationFrame(() =>
        resultRef.current.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" })
      );
    }
  };

  return (
    <div className="container page">
      <PageHead eyebrow="Predict rank" title="What rank can I get?" sub="Your KCET and PUC marks count 50/50 toward your rank." />

      <div className="split">
        <form className="card rise" style={{ "--d": "200ms" }} onSubmit={onSubmit} noValidate>
          <NumberField
            label="KCET marks"
            suffix="/ 180"
            min="0"
            max="180"
            step="0.25"
            value={kcet}
            onChange={setKcet}
            error={kcet !== "" && !kcetValid ? "Enter a value from 0 to 180" : ""}
          />
          <NumberField
            label="PUC marks (PCM)"
            suffix="/ 600"
            min="0"
            max="600"
            value={puc}
            onChange={setPuc}
            error={puc !== "" && !pucValid ? "Enter a value from 0 to 600" : ""}
          />
          <button type="submit" className="btn btn-dark btn-block" disabled={!result}>
            <span>Predict my rank</span>
            <FaArrowRight className="nudge" aria-hidden="true" />
          </button>
        </form>

        <div ref={resultRef} className="card card-soft rise" style={{ "--d": "300ms" }} aria-live="polite">
          {shown > 0 && result ? (
            <RankResult key={shown} result={result} />
          ) : (
            <Empty icon={FaChartLine} title="Your estimate shows up here" sub="Fill in both marks and tap Predict." />
          )}
        </div>
      </div>
    </div>
  );
}
