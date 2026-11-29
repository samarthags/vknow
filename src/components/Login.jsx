import { FaGoogle, FaArrowRight } from "react-icons/fa";
import { isConfigured, configFailed } from "../supabase";
import { formatNumber } from "../lib/rank";
import { Magnetic, trackPointer, useCountUp, Words } from "../lib/motion";

const FEATURES = [
  "Rank prediction",
  "Marks prediction",
  "College predictor · soon",
  "Option entry · soon",
  "Counselling guide · soon",
  "Free for every student",
];

function Preview() {
  const low = useCountUp(1255, 1800, 700);
  const high = useCountUp(1697, 1800, 700);
  const score = useCountUp(170.2, 1800, 700);
  const marks = useCountUp(122, 1800, 1100);
  const C = 2 * Math.PI * 34;

  return (
    <div className="preview" aria-hidden="true">
      <div className="pv-card pv-rank">
        <div className="pv-head">
          <span className="pv-pulse" />
          Predict rank
        </div>
        <div className="pv-main">
          <div className="pv-ring">
            <svg viewBox="0 0 80 80">
              <circle className="pv-track" cx="40" cy="40" r="34" />
              <circle
                className="pv-fill"
                cx="40"
                cy="40"
                r="34"
                style={{ strokeDasharray: C, "--c": C, "--off": C * (1 - 170.2 / 200) }}
              />
            </svg>
            <span className="pv-score">{score.toFixed(1)}</span>
          </div>
          <div className="pv-text">
            <p className="pv-label">Estimated rank</p>
            <p className="pv-num">
              {formatNumber(low)}
              <span>–</span>
              {formatNumber(high)}
            </p>
          </div>
        </div>
        <div className="pv-meta">
          <span>KCET 142 / 180</span>
          <span>PUC 548 / 600</span>
        </div>
      </div>

      <div className="pv-card pv-marks">
        <div className="pv-head">Predict marks</div>
        <div className="pv-marks-row">
          <div>
            <p className="pv-label">KCET needed</p>
            <p className="pv-num">
              {Math.round(marks)}
              <small> / 180</small>
            </p>
          </div>
          <span className="pv-target">Rank 5,000</span>
        </div>
        <div className="pv-bar">
          <span />
        </div>
      </div>
    </div>
  );
}

export default function Login({ onSignIn, busy, error }) {
  return (
    <main className="login" onPointerMove={trackPointer}>
      <div className="login-bg" aria-hidden="true">
        <div className="login-grid" />
        <span className="orb orb-a" />
        <span className="orb orb-b" />
        <span className="spot" />
      </div>

      <header className="login-top container">
        <span className="wordmark">
          vknow<span className="wordmark-dot" />
        </span>
      </header>

      <div className="login-body container">
        <section className="hero">
          <p className="eyebrow fade" style={{ "--d": "80ms" }}>
            VKnow Mentorsis
          </p>
          <h1 className="hero-title">
            <span className="line">
              <Words text="Know your rank." start={160} />
            </span>
            <span className="line line-soft">
              <Words text="Plan your college." start={420} />
            </span>
          </h1>
          <p className="hero-sub fade" style={{ "--d": "780ms" }}>
            Turn your KCET and PUC marks into a rank estimate, or work out the marks you need for the rank you want.
          </p>

          <div className="cta fade" style={{ "--d": "940ms" }}>
            <Magnetic className="login-btn" onClick={onSignIn} disabled={busy}>
              <span className="login-btn-g">
                {busy ? <span className="spinner spinner-sm" /> : <FaGoogle aria-hidden="true" />}
              </span>
              <span className="login-btn-text">{busy ? "Redirecting…" : "Continue with Google"}</span>
              <FaArrowRight className="nudge" aria-hidden="true" />
            </Magnetic>
            <p className="fine">Free to use · Takes 5 seconds</p>
          </div>

          {!isConfigured && (
            <p className="notice fade" style={{ "--d": "1000ms" }} role="status">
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
        </section>

        <Preview />
      </div>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[...FEATURES, ...FEATURES].map((f, i) => (
            <span className="marquee-item" key={i}>
              {f}
              <i />
            </span>
          ))}
        </div>
      </div>

      <footer className="login-foot container">
        <p className="credit">
          Developed by <strong>Jayanth Dn</strong> and <strong>Samartha Gs</strong>
        </p>
      </footer>
    </main>
  );
}
