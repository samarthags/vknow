import { useEffect, useMemo, useRef, useState } from "react";
import { FaArrowRight, FaCalculator } from "react-icons/fa";
import { formatNumber, KCET_MAX, kcetNeeded, MAX_RANK, PUC_MAX } from "../lib/rank";
import { reducedMotion, useCountUp } from "../lib/motion";
import { Empty, NumberField, PageHead } from "../components/ui";

function MarksResult({ result }) {
  const needed = useCountUp(Math.max(0, Math.min(KCET_MAX, result.needed)), 1300);
  const safe = useCountUp(Math.max(0, Math.min(KCET_MAX, result.safe)), 1300, 150);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const pct = (v) => `${Math.max(0, Math.min(100, (v / KCET_MAX) * 100))}%`;
  const out = result.needed > KCET_MAX;
  const easy = result.needed <= 0;

  return (
    <div className="result">
      <div className="result-body">
        <p className="label">KCET marks needed</p>
        <p className="big">
          {out ? "180+" : Math.ceil(needed)}
          <span className="unit"> / 180</span>
        </p>

        <div className="meter" aria-hidden="true">
          <span className="meter-fill" style={{ width: on ? pct(result.needed) : 0 }} />
          {!out && <span className="meter-mark" style={{ left: on ? pct(result.safe) : 0 }} />}
        </div>
        <div className="meter-legend">
          <span>
            <i className="dot dot-dark" />
            Needed
          </span>
          {!out && (
            <span>
              <i className="dot dot-accent" />
              Safe target {result.safe > KCET_MAX ? "180" : Math.ceil(safe)}
            </span>
          )}
        </div>

        <div className="facts">
          <span className="fact">Target rank {formatNumber(result.rank)}</span>
          <span className="fact">PUC {result.puc} / 600</span>
        </div>

        <p className="muted">
          {out
            ? "This rank is out of reach with this PUC score. Try a higher target rank number."
            : easy
              ? "Your PUC marks alone already cover this rank. Every KCET mark is a bonus."
              : "Safe target adds a buffer, since real cutoffs move a little every year."}
        </p>
      </div>
    </div>
  );
}

export default function PredictMarks() {
  const [rank, setRank] = useState("");
  const [puc, setPuc] = useState("");
  const [shown, setShown] = useState(0);
  const resultRef = useRef(null);

  const rankNum = Number(rank);
  const pucNum = Number(puc);
  const rankValid = rank !== "" && Number.isInteger(rankNum) && rankNum >= 1 && rankNum <= MAX_RANK;
  const pucValid = puc !== "" && pucNum >= 0 && pucNum <= PUC_MAX;

  const result = useMemo(() => {
    if (!rankValid || !pucValid) return null;
    return {
      rank: rankNum,
      puc: pucNum,
      needed: kcetNeeded(rankNum, pucNum),
      safe: kcetNeeded(Math.max(1, Math.round(rankNum * 0.85)), pucNum),
    };
  }, [rankValid, pucValid, rankNum, pucNum]);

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
      <PageHead
        eyebrow="Predict marks"
        title="How much do I need?"
        sub="Pick the rank you are aiming for and see the KCET marks it takes."
      />

      <div className="split">
        <form className="card rise" style={{ "--d": "200ms" }} onSubmit={onSubmit} noValidate>
          <NumberField
            label="Target rank"
            min="1"
            max={MAX_RANK}
            value={rank}
            onChange={setRank}
            error={rank !== "" && !rankValid ? `Enter a whole number from 1 to ${formatNumber(MAX_RANK)}` : ""}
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
            <span>Predict my marks</span>
            <FaArrowRight className="nudge" aria-hidden="true" />
          </button>
        </form>

        <div ref={resultRef} className="card card-soft rise" style={{ "--d": "300ms" }} aria-live="polite">
          {shown > 0 && result ? (
            <MarksResult key={shown} result={result} />
          ) : (
            <Empty icon={FaCalculator} title="Your target shows up here" sub="Enter a rank and your PUC marks." />
          )}
        </div>
      </div>
    </div>
  );
}
