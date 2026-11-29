import { useEffect, useRef, useState } from "react";
import "../welcome.css";
import { isConfigured, configFailed } from "../supabase";

/* ============ helpers ============ */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const goTo = (id) => {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
};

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

/* progress (0..1) through a tall element while it is pinned */
function useScrollProgress(ref, onProgress) {
  const cb = useRef(onProgress);
  cb.current = onProgress;
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const run = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      cb.current(total > 0 ? clamp(-r.top / total, 0, 1) : 1);
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(run);
    };
    run();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref]);
}

function Reveal({ as: Tag = "div", className = "", delay = 0, children, ...rest }) {
  const [ref, inView] = useInView(0.15);
  return (
    <Tag ref={ref} className={`vk-rv${inView ? " in" : ""} ${className}`} style={{ "--d": `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

/* headings whose words rise into place when scrolled into view */
function Split({ as: Tag = "h2", text, className = "", delay = 0 }) {
  const [ref, inView] = useInView(0.3);
  return (
    <Tag ref={ref} className={`vk-words${inView ? " in" : ""} ${className}`} aria-label={text}>
      <span aria-hidden="true">
        {text.split(" ").map((w, i) => (
          <span key={i}>
            <span className="vk-sw">
              <span style={{ "--i": i, "--dl": `${delay}ms` }}>{w}</span>
            </span>{" "}
          </span>
        ))}
      </span>
    </Tag>
  );
}

function CountUp({ to, prefix = "", suffix = "", duration = 1800 }) {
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

/* odometer: every digit is a column that rolls to its new value */
function Roll({ value, prefix = "", className = "" }) {
  const text = Math.round(value).toLocaleString("en-IN");
  const chars = text.split("");
  const n = chars.length;
  return (
    <span className={`vk-roll ${className}`} role="text" aria-label={`${prefix}${text}`}>
      <span aria-hidden="true">
        {prefix && <span className="vk-roll-p">{prefix}</span>}
        {chars.map((ch, i) =>
          /\d/.test(ch) ? (
            <span className="vk-dig" key={n - i}>
              <span style={{ transform: `translateY(${-Number(ch) * 10}%)` }}>
                {"0123456789".split("").map((d) => (
                  <span key={d}>{d}</span>
                ))}
              </span>
            </span>
          ) : (
            <span className="vk-sep" key={n - i}>
              {ch}
            </span>
          )
        )}
      </span>
    </span>
  );
}

function Headline({ text, start = 250, step = 85 }) {
  return text.split(" ").map((word, i) => (
    <span key={i}>
      <span className="vk-w">
        <span style={{ "--d": `${start + i * step}ms` }}>{word}</span>
      </span>{" "}
    </span>
  ));
}

function Magnetic({ children, className = "", ...rest }) {
  const ref = useRef(null);
  const onMove = (e) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--tx", `${(e.clientX - r.left - r.width / 2) * 0.12}px`);
    ref.current.style.setProperty("--ty", `${(e.clientY - r.top - r.height / 2) * 0.25}px`);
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

/* ============ rank demo model (illustration only) ============ */
const TOTAL_TAKERS = 300000;
const ANCHORS = [
  [0, 300000],
  [30, 250000],
  [60, 160000],
  [90, 80000],
  [120, 25000],
  [140, 6000],
  [150, 1800],
  [160, 600],
  [170, 150],
  [180, 1],
];

function estimate(marks) {
  let rank = 1;
  for (let i = 0; i < ANCHORS.length - 1; i += 1) {
    const [m0, r0] = ANCHORS[i];
    const [m1, r1] = ANCHORS[i + 1];
    if (marks >= m0 && marks <= m1) {
      const t = (marks - m0) / (m1 - m0);
      rank = Math.pow(10, lerp(Math.log10(r0), Math.log10(r1), t));
      break;
    }
  }
  const step = rank < 100 ? 1 : rank < 1000 ? 10 : rank < 10000 ? 50 : 100;
  const snap = (v) => Math.max(1, Math.round(v / step) * step);
  const lo = snap(rank * 0.88);
  const hi = Math.min(TOTAL_TAKERS, snap(rank * 1.14));
  return { lo, hi: Math.max(hi, lo + 1), mid: rank };
}

const rankPos = (r) => clamp(Math.log10(Math.max(1, r)) / Math.log10(TOTAL_TAKERS), 0, 1);

/* ============ content ============ */
const CITIES = [
  ["ಬೆಂಗಳೂರು", "Bengaluru"],
  ["ಮೈಸೂರು", "Mysuru"],
  ["ಹುಬ್ಬಳ್ಳಿ", "Hubballi"],
  ["ಮಂಗಳೂರು", "Mangaluru"],
  ["ಬೆಳಗಾವಿ", "Belagavi"],
  ["ಕಲಬುರಗಿ", "Kalaburagi"],
  ["ಶಿವಮೊಗ್ಗ", "Shivamogga"],
  ["ತುಮಕೂರು", "Tumakuru"],
  ["ದಾವಣಗೆರೆ", "Davanagere"],
  ["ಉಡುಪಿ", "Udupi"],
  ["ಹಾಸನ", "Hassan"],
  ["ಬಳ್ಳಾರಿ", "Ballari"],
  ["ವಿಜಯಪುರ", "Vijayapura"],
];

const MANIFESTO =
  "We know the uncertainty that comes with KCET. The marks, the ranks, the cutoffs, the counselling rounds and the endless questions about which college to choose. We've been through this journey too.";
const MAN_WORDS = MANIFESTO.split(" ");

const LEDGER = [
  { year: "2026", n: 75000, pct: 100, hot: true },
  { year: "2025", n: 45000, pct: 60 },
  { year: "2024", n: 15000, pct: 20 },
];

const FEATURES = [
  {
    key: "Rank prediction",
    title: "KCET Rank Prediction",
    text: "Built on historical student data from official KEA-published information, cross-checked against more than 100 real samples. You get a realistic range, not an unsupported guess.",
    tags: ["2024, 2025 and 2026 data", "100+ real samples", "A realistic range"],
  },
  {
    key: "Marks prediction",
    title: "KCET Marks Prediction",
    text: "Upload your Physics, Chemistry and Maths papers, or enter your answers by hand. When KEA releases the official key, we match your options and calculate your marks.",
    tags: ["Upload images", "Manual entry", "Official KEA key"],
  },
  {
    key: "Option entry",
    title: "KCET Option Entry",
    text: "Enter your KCET number, marks or rank, category and quota. We read the KEA cutoffs and show suitable colleges and branches across every counselling round.",
    tags: ["2025 and 2026 cutoffs", "All rounds", "Mentor assisted"],
  },
  {
    key: "Scholarships",
    title: "Scholarships",
    text: "A dedicated section that helps you find scholarships to support your education. An independent initiative by VKnow Mentors.",
    tags: ["Easy to browse", "Built for students"],
  },
];

const FAQ = [
  [
    "Do you guarantee a rank or admission?",
    "No. We don't promise admission or guaranteed results. Predictions are estimates based on historical data, and actual ranks may vary. Our goal is to give you better information to make your own decisions.",
  ],
  [
    "Where does your data come from?",
    "Our dataset is collected from official KEA-published information and cross-checked against more than 100 real data samples: 75,000+ student records from 2026, 45,000+ from 2025 and 15,000+ from 2024.",
  ],
  [
    "How is my marks estimate calculated?",
    "Upload images of your Physics, Chemistry and Maths papers or enter your answers manually. Once KEA releases the official answer key, we match your selected options and calculate subject-wise and total marks. Final marks are subject to the official KEA evaluation and applicable rules.",
  ],
  [
    "Why isn't it free?",
    "We don't show ads. Servers, cloud infrastructure, data management and AI services have ongoing costs, so we charge a small one-time fee. No subscriptions, no hidden charges.",
  ],
  [
    "Who is behind VKnow Mentors?",
    "Two Computer Science students from Bengaluru, G S Samartha and Jayanth D.N., who went through the KCET process themselves. Jayanth also mentors students on option entry.",
  ],
];

const FOOT_COLS = [
  [
    "Explore",
    [
      ["Try the rank demo", "demo"],
      ["What you get", "features"],
      ["Our data", "data"],
    ],
  ],
  [
    "Platform",
    [
      ["Mentor", "mentor"],
      ["Pricing", "pricing"],
      ["Straight answers", "faq"],
      ["The developers", "team"],
    ],
  ],
];

/* ============ pieces ============ */
function SignInButton({ onSignIn, busy, tone = "ink" }) {
  return (
    <Magnetic className={`vk-btn vk-btn--${tone}`} onClick={onSignIn} disabled={busy}>
      {busy && <span className="vk-spin" aria-hidden="true" />}
      <span className="vk-btn-label">{busy ? "Redirecting to Google" : "Continue with Google"}</span>
    </Magnetic>
  );
}

function Demo({ onSignIn, busy }) {
  const [marks, setMarks] = useState(72);
  const touched = useRef(false);
  const [ref, inView] = useInView(0.35);

  /* the first time it scrolls in, it plays itself so people see what it does */
  useEffect(() => {
    if (!inView || reduced()) {
      if (inView) setMarks(138);
      return undefined;
    }
    let raf = 0;
    let start = 0;
    const from = 72;
    const to = 138;
    const dur = 3200;
    const tick = (now) => {
      if (touched.current) return;
      if (!start) start = now;
      const p = Math.min(1, (now - start) / dur);
      setMarks(Math.round(lerp(from, to, 1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView]);

  const { lo, hi, mid } = estimate(marks);
  const ahead = clamp(100 - (mid / TOTAL_TAKERS) * 100, 0, 99.9);
  const left = rankPos(lo) * 100;
  const width = Math.max(2.2, (rankPos(hi) - rankPos(lo)) * 100);

  return (
    <div className="vk-demo" id="demo" ref={ref}>
      <p className="vk-demo-ask">Try it. Drag to set your KCET marks.</p>

      <div className="vk-demo-marks">
        <Roll value={marks} className="vk-big" />
        <span className="vk-of">out of 180</span>
      </div>

      <input
        className="vk-range"
        type="range"
        min="0"
        max="180"
        step="1"
        value={marks}
        aria-label="Your KCET marks out of 180"
        style={{ "--pct": `${(marks / 180) * 100}%` }}
        onChange={(e) => {
          touched.current = true;
          setMarks(Number(e.target.value));
        }}
      />

      <p className="vk-demo-lead">Your rank could land between</p>
      <div className="vk-demo-rank">
        <Roll value={lo} className="vk-big vk-big--rank" />
        <span className="vk-demo-to">and</span>
        <Roll value={hi} className="vk-big vk-big--rank" />
      </div>

      <div className="vk-line" aria-hidden="true">
        <span className="vk-line-band" style={{ left: `${left}%`, width: `${width}%` }} />
      </div>
      <div className="vk-line-lab" aria-hidden="true">
        <span>Rank 1</span>
        <span>{TOTAL_TAKERS.toLocaleString("en-IN")}</span>
      </div>

      <p className="vk-demo-ahead">
        That is ahead of roughly <strong>{ahead.toFixed(ahead > 99 ? 1 : 0)}%</strong> of test takers.
      </p>
      <p className="fine">A simple illustration, not a prediction. Sign in for your real range from 135,000+ records.</p>

      <div className="vk-cta">
        <SignInButton onSignIn={onSignIn} busy={busy} />
        <p className="fine">Sign in with Google. No password needed.</p>
      </div>
    </div>
  );
}

function LedgerRow({ year, n, pct, hot, delay }) {
  const [ref, inView] = useInView(0.5);
  return (
    <div className="vk-led-row" ref={ref}>
      <span className="vk-led-year">{year}</span>
      <span className="vk-led-track">
        <span
          className={`vk-led-fill${hot ? " hot" : ""}`}
          style={{ transform: `scaleX(${inView ? pct / 100 : 0})`, transitionDelay: `${delay}ms` }}
        />
      </span>
      <span className="vk-led-n">
        <CountUp to={n} suffix="+" />
      </span>
    </div>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="vk-faq">
      {FAQ.map(([q, a], i) => {
        const isOpen = open === i;
        return (
          <div key={q} className={`vk-faq-item${isOpen ? " open" : ""}`}>
            <button type="button" className="vk-faq-q" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
              <span>{q}</span>
              <span className="vk-plus" aria-hidden="true" />
            </button>
            <div className="vk-faq-a">
              <div>
                <p>{a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PricingBuilder({ onSignIn, busy }) {
  const [addon, setAddon] = useState(false);
  const total = 99 + (addon ? 100 : 0);
  return (
    <div className="vk-build">
      <div className="vk-build-row">
        <div className="vk-build-info">
          <span className="vk-build-name">KCET Prediction</span>
          <span className="vk-build-desc">One-time. Rank and marks analysis included.</span>
        </div>
        <span className="vk-build-price">₹99</span>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={addon}
        className={`vk-build-row vk-build-toggle${addon ? " on" : ""}`}
        onClick={() => setAddon((v) => !v)}
      >
        <span className="vk-switch" aria-hidden="true">
          <i />
        </span>
        <span className="vk-build-info">
          <span className="vk-build-name">Human-assisted option entry</span>
          <span className="vk-build-desc">Personal guidance and direct communication with our mentor.</span>
        </span>
        <span className="vk-build-price">+₹100</span>
      </button>

      <div className="vk-build-total">
        <span>Total</span>
        <Roll value={total} prefix="₹" className="vk-big vk-big--total" />
      </div>

      <div className="vk-build-cta">
        <SignInButton onSignIn={onSignIn} busy={busy} />
        <p className="fine">No subscriptions. No hidden charges.</p>
      </div>
    </div>
  );
}

/* giant footer word: rolls between English and Kannada */
function GiantWord() {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduced()) return undefined;
    const t = window.setInterval(() => setI((v) => (v + 1) % 2), 3400);
    return () => window.clearInterval(t);
  }, []);
  return (
    <Reveal className="vk-giant" aria-hidden="true">
      <div className="vk-giant-col" style={{ transform: `translateY(${-i * 50}%)` }}>
        <span>vknow</span>
        <span className="vk-giant-kn">ವಿನೋ</span>
      </div>
    </Reveal>
  );
}

/* ============ page ============ */
export default function Login({ onSignIn, busy, error }) {
  const heroRef = useRef(null);
  const barRef = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  const [finalRef, finalVisible] = useInView(0.3, false);

  const manRef = useRef(null);
  const manWordRefs = useRef([]);

  const itemRefs = useRef([]);
  const [active, setActive] = useState(0);

  /* top progress bar + floating CTA trigger */
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${clamp(p, 0, 1)})`;
      setScrolled(window.scrollY > window.innerHeight * 1.2);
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

  /* soft yellow glow that follows the pointer in the hero (mouse only) */
  const onHeroMove = (e) => {
    if (e.pointerType !== "mouse" || !heroRef.current) return;
    const r = heroRef.current.getBoundingClientRect();
    heroRef.current.style.setProperty("--gx", `${e.clientX - r.left}px`);
    heroRef.current.style.setProperty("--gy", `${e.clientY - r.top}px`);
  };

  /* manifesto: words darken as you scroll */
  useScrollProgress(manRef, (p) => {
    const n = MAN_WORDS.length;
    const lit = Math.round(clamp(p * 1.15, 0, 1) * n);
    manWordRefs.current.forEach((el, i) => {
      if (el) el.classList.toggle("lit", i < lit);
    });
    if (manRef.current) manRef.current.classList.toggle("done", p > 0.88);
  });

  /* features: whichever item crosses the middle of the screen becomes active */
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(Number(e.target.getAttribute("data-i")));
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    itemRefs.current.forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  const showFloat = scrolled && !finalVisible;

  return (
    <div className="vk">
      <div className="vk-progress" aria-hidden="true">
        <span ref={barRef} />
      </div>

      {/* ---------- HERO ---------- */}
      <section className="vk-hero" ref={heroRef} onPointerMove={onHeroMove}>
        <div className="vk-glow" aria-hidden="true" />

        <header className="vk-nav vk-wrap">
          <span className="vk-mark">
            vknow<span className="vk-dot" />
          </span>
          <button type="button" className="vk-nav-btn" onClick={onSignIn} disabled={busy}>
            Sign in
          </button>
        </header>

        <div className="vk-wrap vk-hero-in">
          <p className="vk-hello vk-fade" style={{ "--d": "100ms" }}>
            <span lang="kn">ನಮಸ್ಕಾರ</span>, welcome to VKnow Mentors
          </p>

          <h1 className="vk-title" aria-label="Turning KCET confusion into campus confidence.">
            <span aria-hidden="true">
              <Headline text="Turning KCET confusion into campus confidence." />
            </span>
          </h1>

          <p className="vk-lead vk-fade" style={{ "--d": "900ms" }}>
            Marks, ranks, cutoffs, quotas. We know how loud it all gets. VKnow is a complete KCET guidance platform with
            rank prediction, marks analysis, option entry and scholarships, built by two students from Karnataka who went
            through the same process and made it simpler for you.
          </p>

          <div className="vk-cta vk-fade" style={{ "--d": "1100ms" }}>
            <SignInButton onSignIn={onSignIn} busy={busy} />
            <button type="button" className="vk-link" onClick={() => goTo("demo")}>
              See how it works
            </button>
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

        <div className="vk-wrap">
          <Demo onSignIn={onSignIn} busy={busy} />
        </div>
      </section>

      {/* ---------- CITIES ---------- */}
      <div className="vk-cities" aria-hidden="true">
        <div className="vk-cities-track">
          {[...CITIES, ...CITIES].map(([kn, en], i) => (
            <span className="vk-city" key={i}>
              <b lang="kn">{kn}</b>
              <em>{en}</em>
              <i />
            </span>
          ))}
        </div>
      </div>

      {/* ---------- MANIFESTO ---------- */}
      <section className="vk-man" ref={manRef}>
        <div className="vk-man-sticky vk-wrap">
          <p className="vk-man-text" aria-label={MANIFESTO}>
            <span aria-hidden="true">
              {MAN_WORDS.map((w, i) => (
                <span key={i}>
                  <span
                    className="vk-man-w"
                    ref={(el) => {
                      manWordRefs.current[i] = el;
                    }}
                  >
                    {w}
                  </span>{" "}
                </span>
              ))}
            </span>
          </p>
          <p className="vk-man-kn" lang="kn" aria-hidden="true">
            ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.
          </p>
        </div>
      </section>

      {/* ---------- DATA ---------- */}
      <section id="data" className="vk-sec vk-wrap">
        <Reveal className="vk-head">
          <Split text="135,000+ student records behind every estimate." className="vk-h2" />
          <p className="vk-sub">
            Collected from official KEA-published information and cross-checked against more than 100 real data samples.
          </p>
        </Reveal>

        <div className="vk-ledger">
          {LEDGER.map((row, i) => (
            <LedgerRow key={row.year} {...row} delay={i * 150} />
          ))}
        </div>
        <p className="fine vk-left">Predictions are estimates based on historical data. Actual ranks may vary.</p>
      </section>

      {/* ---------- FEATURES ---------- */}
      <section id="features" className="vk-sec vk-wrap">
        <div className="vk-jr">
          <aside className="vk-jr-side">
            <div className="vk-jr-stick">
              <Split text="Everything for your KCET journey." className="vk-h2 vk-h2--sm" />
              <ol className="vk-rail">
                <span
                  className="vk-rail-fill"
                  aria-hidden="true"
                  style={{ transform: `scaleY(${FEATURES.length > 1 ? active / (FEATURES.length - 1) : 0})` }}
                />
                {FEATURES.map((f, i) => (
                  <li key={f.key} className={i === active ? "on" : i < active ? "past" : ""}>
                    <button type="button" onClick={() => goTo(`vk-f-${i}`)}>
                      {f.key}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          </aside>

          <div className="vk-jr-list">
            {FEATURES.map((f, i) => (
              <article
                key={f.key}
                id={`vk-f-${i}`}
                data-i={i}
                ref={(el) => {
                  itemRefs.current[i] = el;
                }}
                className={`vk-feat${i === active ? " on" : ""}`}
              >
                <h3>{f.title}</h3>
                <p>{f.text}</p>
                <ul className="vk-tags">
                  {f.tags.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- MENTOR ---------- */}
      <section id="mentor" className="vk-band">
        <span className="vk-band-wm" lang="kn" aria-hidden="true">
          ಮಾರ್ಗದರ್ಶಕ
        </span>
        <div className="vk-wrap vk-band-in">
          <Reveal className="vk-band-copy">
            <Split text="Guidance from someone who has been through it." className="vk-h2" />
            <p className="vk-band-text">
              Beyond automated predictions, our human-assisted option entry is supported by Jayanth D.N., a KCET student
              who understands the admission process first-hand.
            </p>
          </Reveal>
          <Reveal className="vk-band-stat" delay={150}>
            <span className="vk-band-num">
              ~<CountUp to={6000} duration={2200} />
            </span>
            <span className="vk-band-label">KCET rank secured by our mentor</span>
          </Reveal>
        </div>
      </section>

      {/* ---------- PRICING ---------- */}
      <section id="pricing" className="vk-sec vk-wrap">
        <div className="vk-cols">
          <Reveal className="vk-head">
            <Split text="Build your plan. See exactly what you pay." className="vk-h2" />
            <p className="vk-sub">
              We don't run ads. The charge only covers servers, cloud infrastructure, data and AI services.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <PricingBuilder onSignIn={onSignIn} busy={busy} />
          </Reveal>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="vk-sec vk-wrap">
        <div className="vk-cols">
          <Reveal className="vk-head">
            <Split text="What we promise, and what we don't." className="vk-h2" />
            <p className="vk-sub">
              We can't promise a perfect result. We can promise to make the process easier to understand.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <Faq />
          </Reveal>
        </div>
      </section>

      {/* ---------- TEAM ---------- */}
      <section id="team" className="vk-sec vk-wrap">
        <Reveal className="vk-head">
          <Split text="Two students. Six months. One goal." className="vk-h2" />
        </Reveal>
        <div className="vk-people">
          <Reveal className="vk-person">
            <span className="vk-person-l" aria-hidden="true">
              S
            </span>
            <h3>G S Samartha</h3>
            <p>Developer</p>
            <small>Computer Science student, Bengaluru</small>
          </Reveal>
          <Reveal className="vk-person" delay={140}>
            <span className="vk-person-l" aria-hidden="true">
              J
            </span>
            <h3>Jayanth D.N.</h3>
            <p>Developer and KCET Mentor</p>
            <small>Computer Science student, Bengaluru</small>
          </Reveal>
        </div>
      </section>

      {/* ---------- FINAL CTA ---------- */}
      <section className="vk-final vk-wrap" ref={finalRef}>
        <Split text="Ready to plan your college?" className="vk-final-title" />
        <Reveal className="vk-cta" delay={120}>
          <SignInButton onSignIn={onSignIn} busy={busy} tone="sun" />
        </Reveal>
      </section>

      {/* ---------- FLOATING CTA ---------- */}
      <div className={`vk-float${showFloat ? " show" : ""}`} aria-hidden={!showFloat}>
        <button type="button" className="vk-float-btn" onClick={onSignIn} disabled={busy} tabIndex={showFloat ? 0 : -1}>
          {busy ? "Redirecting to Google" : "Continue with Google"}
        </button>
      </div>

      {/* ---------- FOOTER ---------- */}
      <footer className="vk-foot">
        <div className="vk-wrap vk-foot-hero">
          <p className="vk-foot-kn" lang="kn">
            ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.
          </p>
          <p className="vk-foot-en">A small help from us, for your future.</p>
        </div>

        <div className="vk-wrap vk-foot-main">
          <div className="vk-foot-brand">
            <span className="vk-mark vk-mark--lg">
              vknow<span className="vk-dot" />
            </span>
            <p>Turning KCET confusion into campus confidence.</p>
            <span className="vk-loc">Bengaluru, Karnataka</span>
          </div>

          {FOOT_COLS.map(([title, links]) => (
            <nav key={title} className="vk-foot-col" aria-label={title}>
              <h4>{title}</h4>
              {links.map(([label, target]) => (
                <button key={label} type="button" onClick={() => goTo(target)}>
                  {label}
                </button>
              ))}
            </nav>
          ))}

          <div className="vk-foot-col">
            <h4>Our promise</h4>
            <p>No ads. Just student support.</p>
            <p>No subscriptions or hidden charges.</p>
            <p>No promise of admission, just better information.</p>
          </div>
        </div>

        <GiantWord />

        <div className="vk-wrap vk-foot-bar">
          <p>
            © {new Date().getFullYear()} VKnow Mentors. Designed and Developed by <strong>Jayanth Dn</strong> and{" "}
            <strong>Samartha Gs</strong>
          </p>
          <p>
            Made with <span className="vk-heart" aria-label="love">♥</span> in Bengaluru,{" "}
            <span lang="kn">ಬೆಂಗಳೂರಿನಲ್ಲಿ ಪ್ರೀತಿಯಿಂದ ಅಭಿವೃದ್ಧಿಪಡಿಸಲಾಗಿದೆ</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
