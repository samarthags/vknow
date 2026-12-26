import { useEffect, useRef, useState } from "react";

import {
  ArrowRight,
  ChevronDown,
  Check,
  LogOut,
  LockKeyhole,
  Info,
} from "lucide-react";

import {
  watchAuth,
  signInWithGoogle,
  signOutUser,
  isConfigured,
} from "./lib/supabase.js";

import {
  calculateRank,
  calculateMarks,
  formatNumber,
  KCET_MAX,
  PUC_MAX,
  MAX_RANK,
} from "./lib/rank.js";

const questions = [
  [
    "Is the predicted rank my official KCET rank?",
    "No. The calculator uses an illustrative score-to-rank model, not the official KEA ranking system. Use the estimate for planning and check the published KEA result.",
  ],
  [
    "Do I need an account?",
    "Yes. Sign in with Google to use the calculators. There is no guest mode.",
  ],
  [
    "Which features are available?",
    "Rank estimation and target marks are available now. College analysis, answer-key matching, scholarships and personalised option-entry guidance are planned.",
  ],
  [
    "Are the prices subscriptions?",
    "No. The proposed Standard (₹99) and Complete (₹199) plans are one-time prices. Payments and paid features are not enabled yet.",
  ],
  [
    "Who is behind VKnow?",
    "G S Samartha and Jayanth D.N., two Computer Science students from Bengaluru who have been through KCET.",
  ],
];

const roadmap = [
  [
    "Understand your score",
    "Estimate your rank and set a realistic marks target.",
    "Available now",
  ],
  [
    "Find your colleges",
    "Compare colleges and branches using KEA cutoff data.",
    "Planned",
  ],
  [
    "Plan option entry",
    "Build a preference list with data and mentor guidance.",
    "Planned",
  ],
  [
    "Explore scholarships",
    "Discover support for the next stage of your education.",
    "Planned",
  ],
];

function GoogleMark() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M43.61 24.45c0-1.36-.12-2.66-.34-3.92H24v7.42h11a9.4 9.4 0 0 1-4.08 6.17v5.13h6.61c3.87-3.57 6.08-8.83 6.08-14.8z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.52 0 10.15-1.83 13.53-4.75l-6.61-5.13c-1.83 1.23-4.17 1.96-6.92 1.96-5.33 0-9.85-3.6-11.47-8.43H5.71v5.29A20 20 0 0 0 24 44z"
      />
      <path
        fill="#FBBC05"
        d="M12.53 27.65a12 12 0 0 1 0-7.3v-5.29H5.71a20 20 0 0 0 0 17.88l6.82-5.29z"
      />
      <path
        fill="#EA4335"
        d="M24 11.92c3.01 0 5.7 1.04 7.83 3.07l5.87-5.87A19.2 19.2 0 0 0 24 4 20 20 0 0 0 5.71 15.06l6.82 5.29C14.15 15.52 18.67 11.92 24 11.92z"
      />
    </svg>
  );
}

function Brand() {
  return (
    <a
      href="#top"
      className="brand"
      aria-label="VKnow Mentors home"
    >
      vknow<span>.</span>
      <small>MENTORS</small>
    </a>
  );
}

function Field({
  id,
  label,
  value,
  onChange,
  max,
  min = 0,
  hint,
  integer = false,
  optional = false,
}) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {optional && <small>optional</small>}
      </label>

      <div className="input-wrap">
        <input
          id={id}
          type="number"
          inputMode={integer ? "numeric" : "decimal"}
          min={min}
          max={max}
          step={integer ? 1 : "any"}
          value={value}
          placeholder="0"
          onChange={(e) => onChange(e.target.value)}
        />

        {hint && <span>{hint}</span>}
      </div>
    </div>
  );
}

const valid = (value, min, max, integer = false) =>
  value !== "" &&
  Number.isFinite(Number(value)) &&
  Number(value) >= min &&
  Number(value) <= max &&
  (!integer || Number.isInteger(Number(value)));

const points = (n) => formatNumber(Math.ceil(n));

function EstimateWorkspace({ user }) {
  const [puc, setPuc] = useState("");
  const [kcet, setKcet] = useState("");
  const [target, setTarget] = useState("");
  const [shown, setShown] = useState(null);
  const [message, setMessage] = useState("");

  const resultRef = useRef(null);

  function update(setter) {
    return (value) => {
      setter(value);
      setShown(null);
      setMessage("");
    };
  }

  function submit(e) {
    e.preventDefault();

    const hasKcet = kcet !== "";
    const hasTarget = target !== "";

    if (!valid(puc, 0, PUC_MAX)) {
      return setMessage(
        "Enter PUC marks from 0 to " + PUC_MAX + "."
      );
    }

    if (!hasKcet && !hasTarget) {
      return setMessage(
        "Enter KCET marks, a target rank, or both."
      );
    }

    if (hasKcet && !valid(kcet, 0, KCET_MAX)) {
      return setMessage(
        "Enter KCET marks from 0 to " + KCET_MAX + "."
      );
    }

    if (
      hasTarget &&
      !valid(target, 1, MAX_RANK, true)
    ) {
      return setMessage(
        "Enter a whole target rank from 1 to " +
          formatNumber(MAX_RANK) +
          "."
      );
    }

    setMessage("");

    setShown({
      rank: hasKcet
        ? calculateRank(Number(kcet), Number(puc))
        : null,
      marks: hasTarget
        ? calculateMarks(Number(target), Number(puc))
        : null,
    });

    requestAnimationFrame(() => {
      if (window.innerWidth < 760) {
        resultRef.current?.scrollIntoView({
          block: "nearest",
          behavior: window.matchMedia(
            "(prefers-reduced-motion: reduce)"
          ).matches
            ? "auto"
            : "smooth",
        });
      }
    });
  }

  const name =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    "Student";

  return (
    <div className="estimate-panel panel-enter">
      <div className="panel-top">
        <div>
          <p className="eyebrow">YOUR ESTIMATE</p>
          <h2>Let's work it out.</h2>
        </div>

        <span className="status">
          <span />
          Signed in
        </span>
      </div>

      <p className="panel-copy">
        Hi {name.split(" ")[0]}. Enter your marks to
        estimate your rank, set a target, or do both
        at once.
      </p>

      <form onSubmit={submit} noValidate>
        <Field
          id="puc"
          label="PUC marks"
          value={puc}
          onChange={update(setPuc)}
          max={PUC_MAX}
          hint={"/ " + PUC_MAX}
        />

        <div className="field-grid">
          <Field
            id="kcet"
            label="KCET marks"
            value={kcet}
            onChange={update(setKcet)}
            max={KCET_MAX}
            hint={"/ " + KCET_MAX}
            optional
          />

          <Field
            id="target"
            label="Target rank"
            value={target}
            onChange={update(setTarget)}
            min={1}
            max={MAX_RANK}
            integer
            optional
          />
        </div>

        <p className="field-help">
          Enter either KCET marks or a target rank,
          or enter both.
        </p>

        {message && (
          <p className="error" role="alert">
            {message}
          </p>
        )}

        <button
          className="button primary full"
          type="submit"
        >
          Calculate my estimate
          <ArrowRight size={19} />
        </button>
      </form>

      <div
        ref={resultRef}
        className="results"
        aria-live="polite"
      >
        {shown ? (
          <>
            {shown.rank && (
              <div className="result-card">
                <p className="eyebrow">
                  ESTIMATED RANK RANGE
                </p>

                <p className="result-value">
                  {formatNumber(shown.rank.low)}–
                  {formatNumber(shown.rank.high)}
                </p>

                <div
                  className="meter"
                  aria-label={
                    "Combined score " +
                    shown.rank.score.toFixed(1) +
                    " of 200"
                  }
                >
                  <span
                    style={{
                      width:
                        (shown.rank.score / 200) *
                          100 +
                        "%",
                    }}
                  />
                </div>

                <p className="result-meta">
                  Combined score:{" "}
                  {shown.rank.score.toFixed(1)} / 200
                </p>
              </div>
            )}

            {shown.marks && (
              <div className="result-card">
                <p className="eyebrow">
                  KCET MARKS FOR YOUR TARGET
                </p>

                <p className="result-value">
                  {shown.marks.needed > KCET_MAX
                    ? "180+"
                    : points(
                        Math.max(0, shown.marks.needed)
                      )}

                  <small> / {KCET_MAX}</small>
                </p>

                <p className="result-meta">
                  {shown.marks.needed > KCET_MAX
                    ? "This target is outside the modelled score range."
                    : shown.marks.needed <= 0
                    ? "The model estimates a minimum of zero; official eligibility rules still apply."
                    : "Target rank: " +
                      formatNumber(shown.marks.rank) +
                      " · Buffer goal: " +
                      points(
                        Math.max(
                          0,
                          Math.min(
                            KCET_MAX,
                            shown.marks.safe
                          )
                        )
                      )}
                </p>
              </div>
            )}
          </>
        ) : (
          <div className="result-empty">
            <span className="result-dash">—</span>

            <div>
              <strong>
                Your estimate will appear here
              </strong>
              <p>Enter your marks to get started.</p>
            </div>
          </div>
        )}
      </div>

      <p className="fine">
        <Info size={15} />
        Estimates use an illustrative model, not
        official KEA results. The PUC input scale is
        the original app's model assumption.
      </p>
    </div>
  );
}

function LoginPanel({
  ready,
  busy,
  error,
  onSignIn,
}) {
  return (
    <div className="estimate-panel login-panel panel-enter">
      <div className="panel-top">
        <p className="eyebrow">
          YOUR KCET WORKSPACE
        </p>

        <span className="lock">
          <LockKeyhole size={17} />
        </span>
      </div>

      <h2>Start with a clearer picture.</h2>

      <p className="panel-copy">
        Get your estimated KCET rank and the marks
        you may need for your target rank, together
        in one place.
      </p>

      <div className="benefits">
        <div>
          <Check size={18} />
          <span>Free rank estimates</span>
        </div>

        <div>
          <Check size={18} />
          <span>Target-marks calculator</span>
        </div>

        <div>
          <Check size={18} />
          <span>
            Planning information for counselling
          </span>
        </div>
      </div>

      <button
        className="button google full"
        type="button"
        onClick={onSignIn}
        disabled={!ready || busy || !isConfigured}
      >
        <GoogleMark />

        {!ready
          ? "Checking session…"
          : busy
          ? "Opening Google…"
          : "Continue with Google"}

        <ArrowRight size={18} />
      </button>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {ready && !isConfigured && (
        <p className="error" role="status">
          Google sign-in is unavailable until
          Supabase is configured.
        </p>
      )}

      <p className="fine">
        <LockKeyhole size={14} />
        Google sign-in is required. No guest access.
      </p>
    </div>
  );
}

function useReveal() {
  useEffect(() => {
    if (
      !("IntersectionObserver" in window) ||
      window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches
    ) {
      return;
    }

    const elements =
      document.querySelectorAll("[data-reveal]");

    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.06 }
    );

    elements.forEach((el) => {
      el.classList.add("reveal-ready");
      observer.observe(el);
    });

    return () => {
      observer.disconnect();

      elements.forEach((el) =>
        el.classList.remove("reveal-ready")
      );
    };
  }, []);
}

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [openFaq, setOpenFaq] = useState(null);

  useReveal();

  useEffect(() => {
    const stop = watchAuth((next) => {
      setUser(next);
      setReady(true);
      setBusy(false);
    });

    return stop;
  }, []);

  async function login() {
    setBusy(true);
    setError("");

    try {
      await signInWithGoogle();
    } catch (e) {
      setError(
        e?.message === "not-configured"
          ? "Google sign-in is not configured."
          : "Couldn't open Google sign-in. Please try again."
      );

      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError("");

    try {
      await signOutUser();
      setUser(null);
    } catch {
      setError(
        "Couldn't sign out. Please try again."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="site" id="top">
      <a className="skip" href="#estimate">
        Skip to estimate
      </a>

      <header className="site-header">
        <div className="header-inner wrap">
          <Brand />

          <nav aria-label="Main navigation">
            <a href="#estimate">Estimate</a>
            <a href="#admission">Admission</a>
            <a href="#faq">FAQ</a>
          </nav>

          {user ? (
            <button
              className="header-action"
              type="button"
              onClick={logout}
              disabled={busy}
            >
              <LogOut size={17} />
              Sign out
            </button>
          ) : (
            <a
              href="#estimate"
              className="header-action"
            >
              Sign in
              <ArrowRight size={17} />
            </a>
          )}
        </div>
      </header>

      <main>
        <section
          className="hero wrap"
          id="estimate"
          aria-labelledby="hero-title"
        >
          <div className="hero-copy">
            <p className="eyebrow hero-label">
              <span />
              KCET · Karnataka admissions
            </p>

            <h1 id="hero-title">
              Your next
              <br className="desktop-br" /> chapter
              starts <em>here.</em>
            </h1>

            <p className="hero-description">
              Understand your marks. Find your
              direction. Make your college admission
              decisions with a little less uncertainty.
            </p>

            <p className="kannada" lang="kn">
              ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು
              ಚಿಕ್ಕ ಸಹಾಯ.
            </p>

            <a
              className="text-link"
              href="#admission"
            >
              Explore the admission journey
              <ArrowRight size={18} />
            </a>

            <div className="hero-credits">
              <span className="short-line" />
              Built by students in Bengaluru.
            </div>
          </div>

          <div className="hero-panel">
            {user && ready ? (
              <EstimateWorkspace
                key={user.id}
                user={user}
              />
            ) : (
              <LoginPanel
                ready={ready}
                busy={busy}
                error={error}
                onSignIn={login}
              />
            )}

            {user && error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
          </div>
        </section>

        <section
          id="admission"
          className="admission section-line"
          data-reveal
        >
          <div className="wrap">
            <div className="section-heading">
              <div>
                <p className="eyebrow">
                  ADMISSION JOURNEY
                </p>

                <h2>From results to your seat.</h2>
              </div>

              <p>
                All the steps in one place, from
                understanding your score to making a
                thoughtful choice.
              </p>
            </div>

            <div className="roadmap">
              {roadmap.map(
                ([title, description, status], i) => (
                  <article
                    className="step"
                    key={title}
                  >
                    <div className="step-top">
                      <span className="step-number">
                        {String(i + 1).padStart(
                          2,
                          "0"
                        )}
                      </span>

                      <span
                        className={
                          i === 0
                            ? "step-status available"
                            : "step-status"
                        }
                      >
                        {status}
                      </span>
                    </div>

                    <h3>{title}</h3>
                    <p>{description}</p>

                    {i === 0 && (
                      <a href="#estimate">
                        Get started
                        <ArrowRight size={16} />
                      </a>
                    )}
                  </article>
                )
              )}
            </div>

            <div className="mentor">
              <div>
                <p className="eyebrow">
                  STUDENT-LED GUIDANCE
                </p>

                <h3>
                  We've been where you are.
                </h3>
              </div>

              <p>
                VKnow is built by G S Samartha and
                Jayanth D.N. We want to make the KCET
                admission process a little easier
                for the next batch of students.
              </p>
            </div>
          </div>
        </section>

        <section
          className="wrap pricing"
          data-reveal
        >
          <div className="section-heading">
            <div>
              <p className="eyebrow">PRICING</p>
              <h2>Simple. No subscriptions.</h2>
            </div>

            <p>
              The two calculators are free.
              Additional services and payments are
              planned, not live.
            </p>
          </div>

          <div className="plan-table">
            {[
              [
                "Free",
                "₹0",
                "Rank estimates and target marks",
                true,
              ],
              [
                "Standard",
                "₹99",
                "Answer-key estimates and option-entry analysis",
                false,
              ],
              [
                "Complete",
                "₹199",
                "Standard plus human-assisted guidance",
                false,
              ],
            ].map(([name, price, desc, active]) => (
              <div
                className="plan-row"
                key={name}
              >
                <div className="plan-name">
                  {name}
                  <span>{desc}</span>
                </div>

                <strong>{price}</strong>

                {active ? (
                  <a
                    href="#estimate"
                    className="plan-action"
                  >
                    Start free
                    <ArrowRight size={16} />
                  </a>
                ) : (
                  <span className="plan-action planned">
                    Planned
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>

        <section
          className="faq section-line"
          id="faq"
          data-reveal
        >
          <div className="wrap faq-layout">
            <div>
              <p className="eyebrow">FAQ</p>

              <h2>
                Good questions.
                <br />
                Clear answers.
              </h2>
            </div>

            <div className="questions">
              {questions.map(([q, a], i) => (
                <div
                  className={
                    "question" +
                    (openFaq === i ? " expanded" : "")
                  }
                  key={q}
                >
                  <button
                    type="button"
                    aria-expanded={openFaq === i}
                    aria-controls={"answer-" + i}
                    onClick={() =>
                      setOpenFaq(
                        openFaq === i ? null : i
                      )
                    }
                  >
                    {q}
                    <ChevronDown size={19} />
                  </button>

                  <div
                    id={"answer-" + i}
                    className="answer"
                    aria-hidden={openFaq !== i}
                  >
                    <div>
                      <p>{a}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="site-footer wrap">
        <Brand />

        <p>
          Built by G S Samartha &amp; Jayanth D.N.
          <br />
          Bengaluru, Karnataka.
        </p>

        <a href="#top">Back to top ↑</a>
      </footer>
    </div>
  );
}
