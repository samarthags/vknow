import { useEffect, useRef, useState } from "react";
import "../welcome.css";
import { isConfigured, configFailed } from "../supabase";

/* ---------- helpers ---------- */
const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function useInView(threshold = 0.2, once = true) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (reduced() || !("IntersectionObserver" in window)) {
      setInView(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, once]);
  return [ref, inView];
}

function Reveal({ as: Tag = "div", className = "", delay = 0, children, ...rest }) {
  const [ref, inView] = useInView(0.15);
  return (
    <Tag
      ref={ref}
      className={`reveal${inView ? " in" : ""} ${className}`}
      style={{ "--d": `${delay}ms` }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

function CountUp({ to, prefix = "", suffix = "", duration = 1600 }) {
  const [ref, inView] = useInView(0.5);
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!inView) return undefined;
    if (reduced()) {
      setVal(to);
      return undefined;
    }
    let raf = 0;
    let start = 0;
    const tick = (now) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / duration);
      setVal(Math.round(to * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, duration]);
  return (
    <span ref={ref}>
      {prefix}
      {val.toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

function Headline({ parts, start = 150, step = 80 }) {
  let i = 0;
  return parts.map((part, pi) =>
    part.text.split(" ").map((word) => {
      const d = start + i++ * step;
      return (
        <span key={`${pi}-${word}-${i}`}>
          <span className="wl-w">
            <span className={part.accent ? "wl-w-in wl-accent" : "wl-w-in"} style={{ "--d": `${d}ms` }}>
              {word}
            </span>
          </span>{" "}
        </span>
      );
    })
  );
}

function Magnetic({ children, className = "", ...rest }) {
  const ref = useRef(null);
  const onMove = (e) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--tx", `${(e.clientX - r.left - r.width / 2) * 0.1}px`);
    ref.current.style.setProperty("--ty", `${(e.clientY - r.top - r.height / 2) * 0.2}px`);
  };
  const onLeave = () => {
    if (!ref.current) return;
    ref.current.style.setProperty("--tx", "0px");
    ref.current.style.setProperty("--ty", "0px");
  };
  return (
    <button ref={ref} type="button" className={className} onPointerMove={onMove} onPointerLeave={onLeave} {...rest}>
      {children}
    </button>
  );
}

const glow = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
};

const goTo = (id) => {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
};

/* ---------- content ---------- */
const MARQUEE = ["Rank prediction", "Marks prediction", "Option entry", "Scholarships", "Real student data", "No ads"];

const STATS = [
  [75000, "2026", "student records"],
  [45000, "2025", "student records"],
  [15000, "2024", "student records"],
];

const FEATURES = [
  {
    id: "rank",
    num: "01",
    title: "KCET Rank Prediction",
    text: "Built on historical student data from official KEA-published information, cross-checked against more than 100 real samples. A realistic range, not an unsupported guess.",
    cls: "wl-c-a",
  },
  {
    id: "marks",
    num: "02",
    title: "KCET Marks Prediction",
    text: "Upload your Physics, Chemistry and Maths papers, or enter answers manually. Once KEA releases the official key, we match your options and calculate subject-wise and total marks.",
    cls: "wl-c-b",
  },
  {
    id: "option",
    num: "03",
    title: "KCET Option Entry",
    text: "Enter your KCET number, marks or rank, category and quota. We analyse KEA cutoffs from 2025 and 2026 to show suitable colleges and branches across counselling rounds.",
    cls: "wl-c-c",
  },
  {
    id: "scholar",
    num: "04",
    title: "Scholarships",
    text: "A dedicated section to help you discover scholarships that can support your education.",
    cls: "wl-c-d",
  },
];

const STEPS = [
  ["Sign in", "Continue with Google. No password, no long forms."],
  ["Share your details", "Marks or rank, category and quota. Upload your papers or type answers in manually."],
  ["Get clarity", "A rank estimate, marks from the official key and college options across counselling rounds."],
];

const PRICING = [
  {
    name: "KCET Prediction",
    price: "₹99",
    tag: "One-time",
    text: "Access to the prediction service, including rank and marks analysis.",
  },
  {
    name: "Human-Assisted Option Entry",
    price: "₹100",
    tag: "Add-on",
    text: "Personalised option-entry guidance and direct communication with our mentor.",
  },
];

const FOOT_COLS = [
  [
    "Explore",
    [
      ["Rank prediction", "features"],
      ["Marks prediction", "features"],
      ["Option entry", "features"],
      ["Scholarships", "features"],
    ],
  ],
  [
    "Platform",
    [
      ["How it works", "how"],
      ["Mentor", "mentor"],
      ["Pricing", "pricing"],
      ["The developers", "team"],
    ],
  ],
];

/* ---------- pieces ---------- */
function SignInButton({ onSignIn, busy, light = false }) {
  return (
    <Magnetic className={`btn-primary${light ? " btn-light" : ""}`} onClick={onSignIn} disabled={busy}>
      <span className="btn-g" aria-hidden="true">
        {busy ? <span className="spinner" /> : "G"}
      </span>
      <span className="btn-label">{busy ? "Redirecting" : "Continue with Google"}</span>
      <span className="btn-arrow" aria-hidden="true">
        →
      </span>
    </Magnetic>
  );
}

/* ---------- page ---------- */
export default function Login({ onSignIn, busy, error }) {
  const barRef = useRef(null);
  const stepsRef = useRef(null);
  const [activeStep, setActiveStep] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [finalRef, finalVisible] = useInView(0.3, false);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
      setScrolled(window.scrollY > 520);

      const el = stepsRef.current;
      if (el) {
        const r = el.getBoundingClientRect();
        const sp = Math.min(1, Math.max(0, (window.innerHeight * 0.65 - r.top) / r.height));
        el.style.setProperty("--p", sp.toFixed(3));
        setActiveStep(sp <= 0 ? 0 : Math.min(STEPS.length, Math.floor(sp * STEPS.length) + 1));
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const showFloat = scrolled && !finalVisible;

  return (
    <div className="wl">
      <div className="wl-progress" aria-hidden="true">
        <span ref={barRef} />
      </div>

      <header className="wl-top container">
        <span className="wordmark">
          vknow<span className="wordmark-dot" />
        </span>
      </header>

      <main>
        {/* HERO */}
        <section className="wl-hero container">
          <p className="kicker wl-fade" style={{ "--d": "60ms" }}>
            By Karnataka students, for Karnataka students
          </p>

          <h1 className="wl-title" aria-label="Turning KCET confusion into campus confidence.">
            <span aria-hidden="true">
              <Headline
                parts={[
                  { text: "Turning KCET confusion into" },
                  { text: "campus confidence.", accent: true },
                ]}
              />
            </span>
          </h1>

          <p className="wl-lead wl-fade" style={{ "--d": "750ms" }}>
            VKnow Mentors is a complete KCET guidance platform: rank prediction, marks analysis, option entry and
            scholarships, built by two students who went through the same process.
          </p>

          <div className="wl-cta wl-fade" style={{ "--d": "900ms" }}>
            <SignInButton onSignIn={onSignIn} busy={busy} />
            <p className="fine">Sign in with Google · No password needed</p>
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
        </section>

        {/* MARQUEE */}
        <div className="wl-marquee" aria-hidden="true">
          <div className="wl-marquee-track">
            {[...MARQUEE, ...MARQUEE].map((t, i) => (
              <span className="wl-marquee-item" key={i}>
                {t}
                <i />
              </span>
            ))}
          </div>
        </div>

        {/* STATS */}
        <section className="wl-band">
          <div className="container">
            <Reveal>
              <p className="mono-label">Predictions backed by real student data</p>
            </Reveal>
            <div className="wl-stats">
              {STATS.map(([n, year, label], i) => (
                <Reveal key={year} className="wl-stat" delay={i * 120}>
                  <span className="wl-stat-num">
                    <CountUp to={n} suffix="+" />
                  </span>
                  <span className="wl-stat-label">
                    {label} from <b>{year}</b>
                  </span>
                </Reveal>
              ))}
            </div>
            <Reveal>
              <p className="wl-note">Predictions are estimates based on historical data. Actual ranks may vary.</p>
            </Reveal>
          </div>
        </section>

        {/* FEATURES */}
        <section id="features" className="wl-section container">
          <Reveal className="wl-head">
            <p className="kicker">What you get</p>
            <h2 className="wl-h2">Everything for your KCET journey, in one place.</h2>
          </Reveal>

          <div className="wl-bento">
            {FEATURES.map((f, i) => (
              <Reveal key={f.id} className={`wl-card ${f.cls}`} delay={i * 90} onPointerMove={glow}>
                <span className="wl-card-bignum" aria-hidden="true">
                  {f.num}
                </span>
                <span className="wl-card-num">{f.num}</span>
                <h3 className="wl-card-title">{f.title}</h3>
                <p className="wl-card-text">{f.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how" className="wl-section container">
          <div className="wl-how">
            <Reveal className="wl-how-head">
              <p className="kicker">How it works</p>
              <h2 className="wl-h2">Three steps. That's all.</h2>
              <p className="wl-sub">
                We want the process to feel simple, so you can spend your energy on decisions, not on spreadsheets.
              </p>
            </Reveal>

            <ol className="wl-steps" ref={stepsRef}>
              <span className="wl-steps-line" aria-hidden="true" />
              {STEPS.map(([title, text], i) => (
                <li key={title} className={`wl-step${activeStep > i ? " on" : ""}`}>
                  <span className="wl-step-dot" aria-hidden="true">
                    {i + 1}
                  </span>
                  <h3 className="wl-step-title">{title}</h3>
                  <p className="wl-step-text">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* MENTOR */}
        <section id="mentor" className="wl-section container">
          <Reveal className="wl-mentor">
            <div className="wl-mentor-copy">
              <p className="kicker">Personal guidance</p>
              <h2 className="wl-h2">Guidance from someone who has been through it.</h2>
              <p className="wl-mentor-text">
                Beyond automated predictions, our human-assisted option entry is supported by Jayanth D.N., a KCET
                student who understands the admission process first-hand.
              </p>
            </div>
            <div className="wl-mentor-stat">
              <span className="wl-mentor-num">
                ~<CountUp to={6000} />
              </span>
              <span className="wl-mentor-label">KCET rank secured by our mentor</span>
            </div>
          </Reveal>
        </section>

        {/* PRICING */}
        <section id="pricing" className="wl-section container">
          <Reveal className="wl-head">
            <p className="kicker">Simple pricing</p>
            <h2 className="wl-h2">No subscriptions. No hidden charges.</h2>
            <p className="wl-sub">
              We don't run ads. The charge only covers servers, cloud infrastructure, data and AI services.
            </p>
          </Reveal>
          <div className="wl-price-grid">
            {PRICING.map((p, i) => (
              <Reveal key={p.name} className="wl-price" delay={i * 100} onPointerMove={glow}>
                <div className="wl-price-top">
                  <span className="mono-label">{p.name}</span>
                  <span className="wl-pill">{p.tag}</span>
                </div>
                <span className="wl-price-num">{p.price}</span>
                <p className="wl-price-text">{p.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* TEAM */}
        <section id="team" className="wl-section container">
          <Reveal className="wl-head">
            <p className="kicker">Built by students, for students</p>
            <h2 className="wl-h2">Two students. Six months. One goal.</h2>
            <p className="wl-sub">
              We can't promise a perfect result or guaranteed admission. We can promise to make the process easier to
              understand, so you can make more informed decisions.
            </p>
          </Reveal>
          <div className="wl-people">
            <Reveal className="wl-person" onPointerMove={glow}>
              <span className="wl-avatar">S</span>
              <h3>G S Samartha</h3>
              <p>Developer</p>
              <small>Computer Science student, Bengaluru</small>
            </Reveal>
            <Reveal className="wl-person" delay={100} onPointerMove={glow}>
              <span className="wl-avatar">J</span>
              <h3>Jayanth D.N.</h3>
              <p>Developer · KCET Mentor</p>
              <small>Computer Science student, Bengaluru</small>
            </Reveal>
          </div>
        </section>

        {/* FINAL CTA */}
        <section className="wl-final container" ref={finalRef}>
          <Reveal as="h2" className="wl-final-title">
            Ready to plan your college?
          </Reveal>
          <Reveal className="wl-cta wl-cta-center" delay={120}>
            <SignInButton onSignIn={onSignIn} busy={busy} />
          </Reveal>
        </section>
      </main>

      {/* FLOATING CTA */}
      <div className={`wl-float${showFloat ? " show" : ""}`} aria-hidden={!showFloat}>
        <button type="button" className="wl-float-btn" onClick={onSignIn} disabled={busy} tabIndex={showFloat ? 0 : -1}>
          <span className="btn-g" aria-hidden="true">
            {busy ? <span className="spinner" /> : "G"}
          </span>
          <span>{busy ? "Redirecting" : "Continue with Google"}</span>
        </button>
      </div>

      {/* FOOTER */}
      <footer className="wl-foot">
        <div className="container wl-foot-main">
          <div className="wl-foot-brand">
            <span className="wordmark wordmark-lg">
              vknow<span className="wordmark-dot" />
            </span>
            <p className="wl-foot-tag">Turning KCET confusion into campus confidence.</p>
            <div className="wl-foot-cta">
              <SignInButton onSignIn={onSignIn} busy={busy} light />
            </div>
          </div>

          {FOOT_COLS.map(([title, links]) => (
            <nav key={title} className="wl-foot-col" aria-label={title}>
              <h4>{title}</h4>
              {links.map(([label, target]) => (
                <button key={label} type="button" onClick={() => goTo(target)}>
                  {label}
                </button>
              ))}
            </nav>
          ))}

          <div className="wl-foot-col">
            <h4>Our promise</h4>
            <p>No ads. Just student support.</p>
            <p>No subscriptions or hidden charges.</p>
            <p>No promise of admission, just better information.</p>
          </div>
        </div>

        <div className="container wl-foot-bar">
          <p>
            © {new Date().getFullYear()} VKnow Mentors · Developed by <strong>G S Samartha</strong> and{" "}
            <strong>Jayanth D.N.</strong>
          </p>
          <p>Heartfully developed in Bengaluru · ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.</p>
        </div>

        <Reveal className="wl-giant" aria-hidden="true">
          <span>vknow</span>
        </Reveal>
      </footer>
    </div>
  );
}
