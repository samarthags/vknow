import { useEffect, useMemo, useRef, useState } from "react";
import { formatNumber, KCET_MAX, kcetNeeded, MAX_RANK, PUC_MAX } from "../lib/rank";
import { reducedMotion, useCountUp } from "../lib/motion";
import { Empty, NumberField, PageHead, SubmitButton } from "../components/ui";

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
      <p className="mono-label">KCET marks needed</p>
      <p className="big">
        {out ? "180+" : Math.ceil(needed)}
        <span className="unit"> / 180</span>
      </p>

      <div className="stats">
        <div className="stat">
          <span className="mono-label">Safe target</span>
          <span className="stat-val">{out ? "—" : result.safe > KCET_MAX ? "180" : Math.ceil(safe)}</span>
        </div>
        <div className="stat">
          <span className="mono-label">Target rank</span>
          <span className="stat-val">{formatNumber(result.rank)}</span>
        </div>
      </div>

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
            Safe target
          </span>
        )}
      </div>

      <div className="facts">
        <span className="fact">PUC {result.puc} / 600</span>
      </div>
      <p className="muted">
        {out
          ? "This rank is out of reach with this PUC score. Try a higher rank number."
          : easy
            ? "Your PUC marks alone already cover this rank. Every KCET mark is a bonus."
            : "The safe target adds a buffer, since real cutoffs shift a little every year."}
      </p>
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
        index="02"
        eyebrow="Predict marks"
        title="How much do I need?"
        sub="Pick the rank you are aiming for and see the KCET marks it takes."
      />

      <div className="split">
        <form className="panel rise" style={{ "--d": "200ms" }} onSubmit={onSubmit} noValidate>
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
          <SubmitButton disabled={!result}>Predict my marks</SubmitButton>
        </form>

        <div ref={resultRef} className="panel panel-soft rise" style={{ "--d": "300ms" }} aria-live="polite">
          {shown > 0 && result ? (
            <MarksResult key={shown} result={result} />
          ) : (
            <Empty title="Your target shows up here" sub="Enter a rank and your PUC marks." />
          )}
        </div>
      </div>
    </div>
  );
}
