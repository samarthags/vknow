import { useState } from "react";
import { isConfigured, configFailed } from "../supabase";
import { compositeScore, estimateRank, formatNumber, KCET_MAX, MAX_RANK, PUC_MAX } from "../lib/rank";
import { Magnetic, Reveal, Scramble, trackPointer, useTween, Words } from "../lib/motion";

const STEPS = [
  ["01", "Enter your marks", "KCET out of 180 and PUC PCM out of 600. Nothing else."],
  ["02", "Get your rank range", "Both marks become one score, and the score becomes a rank range."],
  ["03", "Work backwards", "Pick the rank you want and see the KCET marks it takes."],
];

const TICKER = ["Predict rank", "Predict marks", "College predictor", "Option entry", "Counselling guide", "Free for every student"];

function Slider({ label, value, max, step = 1, onChange }) {
  return (
    <label className="slider">
      <span className="slider-top">
        <span className="mono-label">{label}</span>
        <span className="slider-val">
          {value}
          <small> / {max}</small>
        </span>
      </span>
      <input
        type="range"
        min="0"
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--p": `${(value / max) * 100}%` }}
        aria-label={`${label} marks`}
      />
    </label>
  );
}

function Demo() {
  const [kcet, setKcet] = useState(132);
  const [puc, setPuc] = useState(520);
  const score = compositeScore(kcet, puc);
  const rank = estimateRank(score);
  const low = useTween(Math.max(1, Math.round(rank * 0.85)), 700, 0);
  const high = useTween(Math.min(MAX_RANK, Math.round(rank * 1.15)), 700, 0);
  const shownScore = useTween(score, 700, 0);

  return (
    <div className="demo rise" style={{ "--d": "650ms" }}>
      <div className="demo-head">
        <span className="mono-label">Live preview</span>
        <span className="live">
          <i />
          Drag to try
        </span>
      </div>

      <div className="demo-out">
        <p className="mono-label">Estimated rank</p>
        <p className="demo-num" aria-live="polite">
          {formatNumber(low)}
          <span>–</span>
          {formatNumber(high)}
        </p>
        <div className="scale">
          <span className="scale-fill" style={{ transform: `scaleX(${shownScore / 200})` }} />
        </div>
        <div className="scale-meta">
          <span>Score {shownScore.toFixed(1)}</span>
          <span>200</span>
        </div>
      </div>

      <div className="demo-inputs">
        <Slider label="KCET" value={kcet} max={KCET_MAX} onChange={setKcet} />
        <Slider label="PUC PCM" value={puc} max={PUC_MAX} onChange={setPuc} />
      </div>
    </div>
  );
}

export default function Login({ onSignIn, busy, error }) {
  return (
    <div className="land" onPointerMove={trackPointer}>
      <div className="land-bg" aria-hidden="true">
        <div className="land-grid" />
        <span className="spot" />
      </div>

      <header className="land-top container">
        <span className="wordmark">
          vknow<span className="wordmark-dot" />
        </span>
        <button type="button" className="text-btn" onClick={onSignIn} disabled={busy}>
          Sign in
        </button>
      </header>

      <main className="land-main container">
        <section className="hero">
          <p className="kicker">
            <Scramble text="VKnow Mentorsis" delay={100} />
          </p>
          <h1 className="display">
            <span className="line">
              <Words text="Know your rank." start={150} />
            </span>
            <span className="line line-soft">
              <Words text="Plan your college." start={420} />
            </span>
          </h1>

          <div className="hero-grid">
            <div className="hero-copy">
              <p className="lead fade" style={{ "--d": "800ms" }}>
                Turn your KCET and PUC marks into a rank estimate, or find the marks you need for the rank you want.
                Clear numbers, no clutter.
              </p>

              <div className="cta fade" style={{ "--d": "950ms" }}>
                <Magnetic className="btn-primary btn-hero" onClick={onSignIn} disabled={busy}>
                  <span className="btn-g" aria-hidden="true">
                    {busy ? <span className="spinner" /> : "G"}
                  </span>
                  <span className="btn-label">{busy ? "Redirecting" : "Continue with Google"}</span>
                  <span className="btn-arrow" aria-hidden="true">
                    →
                  </span>
                </Magnetic>
                <p className="fine">Free · No password · Five seconds</p>
              </div>

              {!isConfigured && (
                <p className="notice" role="status">
                  {configFailed
                    ? "Supabase keys look invalid. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
                    : "Supabase is not connected. Add the environment keys to enable sign in."}
                </p>
              )}
              {error && (
                <p className="notice notice-error" role="alert">
                  {error}
                </p>
              )}
            </div>

            <Demo />
          </div>
        </section>

        <section className="steps" aria-label="How it works">
          {STEPS.map(([num, title, text], i) => (
            <Reveal key={num} className="step" delay={i * 120}>
              <span className="step-num">{num}</span>
              <h2 className="step-title">{title}</h2>
              <p className="step-text">{text}</p>
            </Reveal>
          ))}
        </section>
      </main>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span className="ticker-item" key={i}>
              {t}
              <i />
            </span>
          ))}
        </div>
      </div>

      <footer className="land-foot container">
        <p className="credit">
          Developed by <strong>Jayanth Dn</strong> and <strong>Samartha Gs</strong>
        </p>
      </footer>
    </div>
  );
}
