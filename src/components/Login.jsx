import { useEffect, useRef, useState } from "react";
import "../welcome.css";
import { isConfigured, configFailed } from "../supabase";

/* ============ settings ============ */
const INTRO_ONCE = true; // true = intro plays once per browser tab session. false = every load.

/* ============ helpers ============ */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const reduced = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const shouldIntro = () => {
  if (typeof window === "undefined" || reduced()) return false;
  if (!INTRO_ONCE) return true;
  try {
    return !window.sessionStorage.getItem("wl-intro");
  } catch (e) {
    return true;
  }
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

/* scroll progress (0..1) through a tall "stage" element, eased, rAF driven */
function useStageProgress(ref, onFrame, { ease = 0.1, continuous = false } = {}) {
  const cb = useRef(onFrame);
  cb.current = onFrame;
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const rm = reduced();
    let target = 0;
    let cur = 0;
    let raf = 0;
    let visible = true;

    const measure = () => {
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      target = total > 0 ? clamp(-r.top / total, 0, 1) : 0;
    };
    const frame = (now) => {
      raf = 0;
      cur += (target - cur) * (rm ? 1 : ease);
      if (Math.abs(target - cur) < 0.0004) cur = target;
      cb.current(cur, now, rm);
      if (visible && (continuous || cur !== target)) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      measure();
      if (!raf && visible) raf = requestAnimationFrame(frame);
    };

    let io = null;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        ([e]) => {
          visible = e.isIntersecting;
          if (visible) kick();
        },
        { rootMargin: "120px" }
      );
      io.observe(el);
    }
    kick();
    window.addEventListener("scroll", kick, { passive: true });
    window.addEventListener("resize", kick);
    return () => {
      window.removeEventListener("scroll", kick);
      window.removeEventListener("resize", kick);
      if (io) io.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, [ref, ease, continuous]);
}

function useTweenNumber(target, duration = 700) {
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    if (reduced()) {
      cur.current = target;
      setV(target);
      return undefined;
    }
    const from = cur.current;
    let raf = 0;
    let start = 0;
    const tick = (now) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / duration);
      const val = from + (target - from) * (1 - Math.pow(1 - p, 3));
      cur.current = val;
      setV(val);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return v;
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

/* headings that slide up word by word when scrolled into view */
function Split({ as: Tag = "h2", text, className = "", delay = 0 }) {
  const [ref, inView] = useInView(0.3);
  return (
    <Tag ref={ref} className={`wl-words${inView ? " in" : ""} ${className}`} aria-label={text}>
      <span aria-hidden="true">
        {text.split(" ").map((w, i) => (
          <span key={i}>
            <span className="wl-sw">
              <span style={{ "--i": i, "--dl": `${delay}ms` }}>{w}</span>
            </span>{" "}
          </span>
        ))}
      </span>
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
    part.text.split(" ").map((word, wi) => {
      const d = start + i * step;
      i += 1;
      return (
        <span key={`${pi}-${wi}`}>
          <span className="wl-w">
            <span className={`wl-w-in${part.cls ? ` ${part.cls}` : ""}`} style={{ "--d": `${d}ms` }}>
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

const goTo = (id) => {
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });
};

/* ============ intro curtain ============ */
const GREETINGS = ["ನಮಸ್ಕಾರ", "ಸ್ವಾಗತ", "Let's begin"];

function Intro({ onDone }) {
  const [count, setCount] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    let raf = 0;
    let start = 0;
    let timer = 0;
    const dur = 2400;
    const tick = (now) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / dur);
      setCount(Math.round((1 - Math.pow(1 - p, 2.2)) * 100));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        timer = window.setTimeout(() => {
          setLeaving(true);
          timer = window.setTimeout(() => doneRef.current(), 1000);
        }, 250);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, []);

  const gi = count < 34 ? 0 : count < 67 ? 1 : 2;

  return (
    <div className={`wl-intro${leaving ? " leaving" : ""}`} role="status" aria-label="Loading">
      <div className="wl-intro-top">
        <span>VKnow Mentors</span>
        <span>ಬೆಂಗಳೂರು · Bengaluru</span>
      </div>

      <div className="wl-intro-mark" aria-hidden="true">
        {"vknow".split("").map((ch, i) => (
          <span className="wl-intro-l" key={i}>
            <span style={{ "--i": i }}>{ch}</span>
          </span>
        ))}
        <i className="wl-intro-dot" />
      </div>

      <div className="wl-intro-bot">
        <span className="wl-intro-greet" key={gi}>
          {GREETINGS[gi]}
        </span>
        <span className="wl-intro-count">
          {count}
          <small>%</small>
        </span>
      </div>

      <span className="wl-intro-line" style={{ transform: `scaleX(${count / 100})` }} />
    </div>
  );
}

/* ============ cursor ring (desktop only) ============ */
function Cursor() {
  const ref = useRef(null);
  useEffect(() => {
    if (reduced() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return undefined;
    const el = ref.current;
    if (!el) return undefined;
    let x = 0;
    let y = 0;
    let cx = 0;
    let cy = 0;
    let raf = 0;
    let seen = false;
    const move = (e) => {
      x = e.clientX;
      y = e.clientY;
      if (!seen) {
        seen = true;
        cx = x;
        cy = y;
        el.classList.add("on");
      }
      const hot = e.target && e.target.closest && e.target.closest("button, a, [data-cursor]");
      el.classList.toggle("hot", Boolean(hot));
    };
    const leave = () => el.classList.remove("on");
    const enter = () => seen && el.classList.add("on");
    const tick = () => {
      cx += (x - cx) * 0.2;
      cy += (y - cy) * 0.2;
      el.style.transform = `translate(${cx}px, ${cy}px)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    document.documentElement.addEventListener("pointerenter", enter);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.documentElement.removeEventListener("pointerenter", enter);
    };
  }, []);
  return (
    <div className="wl-cursor" ref={ref} aria-hidden="true">
      <i />
    </div>
  );
}

/* ============ content ============ */
const CHIPS = [
  { t: "Marks", sx: 6, sy: 24, sr: -12, d: 1.1 },
  { t: "Rank", sx: 62, sy: 12, sr: 9, d: 0.6 },
  { t: "Cutoffs", sx: 40, sy: 68, sr: -7, d: 1.3 },
  { t: "Quota", sx: 76, sy: 42, sr: 14, d: 0.8 },
  { t: "Category", sx: 14, sy: 64, sr: 8, d: 1.4 },
  { t: "Option entry", sx: 50, sy: 34, sr: -15, d: 0.5 },
  { t: "Round 2", sx: 28, sy: 10, sr: 6, d: 1.0 },
  { t: "Branches", sx: 80, sy: 78, sr: -9, d: 0.7 },
  { t: "Colleges", sx: 2, sy: 84, sr: 11, d: 1.2 },
];

const MARQUEE = ["Rank prediction", "Marks prediction", "Option entry", "Scholarships", "Real student data", "No ads"];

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
    num: "01",
    title: "KCET Rank Prediction",
    text: "Built on historical student data from official KEA-published information, cross-checked against more than 100 real samples. A realistic range, not an unsupported guess.",
    tags: ["2024 · 2025 · 2026 data", "100+ real samples", "Realistic range"],
    cls: "wl-p-a",
  },
  {
    num: "02",
    title: "KCET Marks Prediction",
    text: "Upload your Physics, Chemistry and Maths papers, or enter answers manually. Once KEA releases the official key, we match your options and calculate your marks.",
    tags: ["Upload images", "Manual entry", "Official KEA key"],
    cls: "wl-p-b",
  },
  {
    num: "03",
    title: "KCET Option Entry",
    text: "Enter your KCET number, marks or rank, category and quota. We analyse KEA cutoffs to show suitable colleges and branches across counselling rounds.",
    tags: ["2025 + 2026 cutoffs", "All rounds", "Mentor-assisted"],
    cls: "wl-p-c",
  },
  {
    num: "04",
    title: "Scholarships",
    text: "A dedicated section that helps you discover scholarships that can support your education. An independent initiative by VKnow Mentors.",
    tags: ["Easy to browse", "Built for students"],
    cls: "wl-p-d",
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
      ["Our data", "data"],
      ["Mentor", "mentor"],
      ["Pricing", "pricing"],
      ["Straight answers", "faq"],
      ["The developers", "team"],
    ],
  ],
];

/* ============ pieces ============ */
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

/* marquee that reacts to scroll speed + direction */
function Marquee({ items }) {
  const trackRef = useRef(null);
  useEffect(() => {
    const el = trackRef.current;
    if (!el || reduced()) return undefined;
    let x = 0;
    let dir = -1;
    let vel = 0;
    let lastY = window.scrollY;
    let raf = 0;
    const tick = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      vel += (dy - vel) * 0.12;
      if (Math.abs(dy) > 0.5) dir = dy > 0 ? -1 : 1;
      x += dir * (0.7 + Math.min(Math.abs(vel), 50) * 0.35);
      const half = el.scrollWidth / 2;
      if (half > 0) {
        if (x <= -half) x += half;
        if (x > 0) x -= half;
      }
      const skew = clamp(-vel * 0.25, -8, 8);
      el.style.transform = `translate3d(${x.toFixed(1)}px,0,0) skewX(${skew.toFixed(2)}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="wl-marq" aria-hidden="true">
      <div className="wl-marq-track" ref={trackRef}>
        {[...items, ...items].map((t, i) => (
          <span className="wl-marq-item" key={i}>
            {t}
            <i />
          </span>
        ))}
      </div>
    </div>
  );
}

function LedgerRow({ year, n, pct, hot, delay }) {
  const [ref, inView] = useInView(0.5);
  return (
    <div className="wl-led-row" ref={ref}>
      <span className="wl-led-year">{year}</span>
      <span className="wl-led-track">
        <span
          className={`wl-led-fill${hot ? " hot" : ""}`}
          style={{ transform: `scaleX(${inView ? pct / 100 : 0})`, transitionDelay: `${delay}ms` }}
        />
      </span>
      <span className="wl-led-n">
        <CountUp to={n} suffix="+" />
      </span>
    </div>
  );
}

function Tilt({ className = "", delay = 0, children }) {
  const ref = useRef(null);
  const move = (e) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${(-py * 8).toFixed(2)}deg) rotateY(${(px * 10).toFixed(2)}deg)`;
    ref.current.style.setProperty("--mx", `${e.clientX - r.left}px`);
    ref.current.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = "";
  };
  return (
    <Reveal className="wl-tilt-wrap" delay={delay}>
      <div ref={ref} className={`wl-tilt ${className}`} onPointerMove={move} onPointerLeave={leave} data-cursor>
        {children}
      </div>
    </Reveal>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="wl-faq">
      {FAQ.map(([q, a], i) => {
        const isOpen = open === i;
        return (
          <div key={q} className={`wl-faq-item${isOpen ? " open" : ""}`}>
            <button
              type="button"
              className="wl-faq-q"
              aria-expanded={isOpen}
              onClick={() => setOpen(isOpen ? -1 : i)}
            >
              <span className="wl-faq-num">{String(i + 1).padStart(2, "0")}</span>
              <span className="wl-faq-text">{q}</span>
              <span className="wl-faq-icon" aria-hidden="true" />
            </button>
            <div className="wl-faq-a">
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
  const shown = Math.round(useTweenNumber(total, 600));
  return (
    <div className="wl-build">
      <div className="wl-build-row on">
        <span className="wl-check" aria-hidden="true">
          ✓
        </span>
        <div className="wl-build-info">
          <span className="wl-build-name">KCET Prediction</span>
          <span className="wl-build-desc">One-time. Rank and marks analysis included.</span>
        </div>
        <span className="wl-build-price">₹99</span>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={addon}
        className={`wl-build-row wl-build-toggle${addon ? " on" : ""}`}
        onClick={() => setAddon((v) => !v)}
      >
        <span className="wl-switch" aria-hidden="true">
          <i />
        </span>
        <div className="wl-build-info">
          <span className="wl-build-name">Human-assisted option entry</span>
          <span className="wl-build-desc">Personal guidance and direct communication with our mentor.</span>
        </div>
        <span className="wl-build-price">+₹100</span>
      </button>

      <div className="wl-build-total">
        <span className="mono-label">Total</span>
        <span className="wl-build-num">₹{shown}</span>
      </div>

      <div className="wl-build-cta">
        <SignInButton onSignIn={onSignIn} busy={busy} />
        <p className="fine">No subscriptions · No hidden charges</p>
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
    <Reveal className="wl-giant" aria-hidden="true">
      <div className="wl-giant-col" style={{ transform: `translateY(${-i * 50}%)` }}>
        <span className="wl-giant-en">vknow</span>
        <span className="wl-giant-kn">ವಿನೋ</span>
      </div>
    </Reveal>
  );
}

/* ============ page ============ */
export default function Login({ onSignIn, busy, error }) {
  const [intro, setIntro] = useState(shouldIntro);

  const stageRef = useRef(null);
  const chipRefs = useRef([]);
  const pointer = useRef({ x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 });

  const manRef = useRef(null);
  const manWordRefs = useRef([]);

  const hsRef = useRef(null);
  const trackRef = useRef(null);
  const hsBar = useRef(null);
  const hsCount = useRef(null);

  const barRef = useRef(null);
  const [scrolled, setScrolled] = useState(false);
  const [finalRef, finalVisible] = useInView(0.3, false);

  const finishIntro = () => {
    if (INTRO_ONCE) {
      try {
        window.sessionStorage.setItem("wl-intro", "1");
      } catch (e) {
        /* ignore */
      }
    }
    setIntro(false);
  };

  /* lock scroll while the intro plays */
  useEffect(() => {
    if (!intro) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.scrollTo(0, 0);
    return () => {
      document.body.style.overflow = prev;
    };
  }, [intro]);

  /* page progress bar + floating CTA */
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${clamp(p, 0, 1)})`;
      setScrolled(window.scrollY > window.innerHeight * 1.9);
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

  /* pointer for chip parallax */
  useEffect(() => {
    const onMove = (e) => {
      pointer.current.tx = e.clientX / window.innerWidth;
      pointer.current.ty = e.clientY / window.innerHeight;
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  /* hero: chaos -> order */
  useStageProgress(
    stageRef,
    (p, now, rm) => {
      const st = stageRef.current;
      if (!st) return;
      st.style.setProperty("--p", p.toFixed(4));
      st.classList.toggle("sorted", p > 0.88);
      if (rm) return;
      const ptr = pointer.current;
      ptr.x += (ptr.tx - ptr.x) * 0.06;
      ptr.y += (ptr.ty - ptr.y) * 0.06;
      const t = now / 1000;
      const k = 1 - p;
      chipRefs.current.forEach((el, i) => {
        if (!el) return;
        const d = CHIPS[i].d;
        const dx = Math.sin(t * 0.7 + i * 1.7) * 10 * k + (ptr.x - 0.5) * 70 * d * k;
        const dy = Math.cos(t * 0.6 + i * 2.3) * 12 * k + (ptr.y - 0.5) * 70 * d * k;
        el.style.translate = `${dx.toFixed(1)}px ${dy.toFixed(1)}px`;
      });
    },
    { continuous: true }
  );

  /* manifesto: words light up with scroll */
  useStageProgress(
    manRef,
    (p) => {
      const n = MAN_WORDS.length;
      const lit = Math.round(clamp(p * 1.18, 0, 1) * n);
      manWordRefs.current.forEach((el, i) => {
        if (el) el.classList.toggle("lit", i < lit);
      });
      if (manRef.current) manRef.current.classList.toggle("done", p > 0.9);
    },
    { ease: 0.12 }
  );

  /* features: pinned horizontal scroll */
  useStageProgress(
    hsRef,
    (p) => {
      const tr = trackRef.current;
      if (!tr) return;
      const dist = Math.max(0, tr.offsetWidth - window.innerWidth);
      tr.style.transform = `translate3d(${(-dist * p).toFixed(1)}px,0,0)`;
      if (hsBar.current) hsBar.current.style.transform = `scaleX(${p.toFixed(3)})`;
      if (hsCount.current) {
        const n = Math.round(p * (FEATURES.length - 1)) + 1;
        hsCount.current.textContent = `0${n} / 0${FEATURES.length}`;
      }
    },
    { ease: 0.14 }
  );

  const showFloat = scrolled && !finalVisible && !intro;

  return (
    <div className={`wl${intro ? " wl--intro" : ""}`}>
      {intro && <Intro onDone={finishIntro} />}
      <Cursor />
      <div className="wl-progress" aria-hidden="true">
        <span ref={barRef} />
      </div>

      {/* ---------- HERO STAGE ---------- */}
      <section className="wl-stage" ref={stageRef}>
        <div className="wl-sticky">
          <div className="wl-top container">
            <span className="wordmark">
              vknow<span className="wordmark-dot" />
            </span>
          </div>

          <div className="wl-chips" aria-hidden="true">
            {CHIPS.map((c, i) => (
              <span
                key={c.t}
                className="wl-chip"
                ref={(el) => {
                  chipRefs.current[i] = el;
                }}
                style={{
                  "--i": i,
                  "--c": i % 3,
                  "--r": Math.floor(i / 3),
                  "--sx": `${c.sx}%`,
                  "--sy": `${c.sy}%`,
                  "--sr": c.sr,
                }}
              >
                {c.t}
              </span>
            ))}
          </div>

          <div className="wl-copy container">
            <p className="kicker wl-fade" style={{ "--d": "60ms" }}>
              By Karnataka students, for Karnataka students
            </p>

            <h1 className="wl-title" aria-label="Turning KCET confusion into campus confidence.">
              <span aria-hidden="true">
                <Headline
                  parts={[
                    { text: "Turning KCET" },
                    { text: "confusion", cls: "wl-confusion" },
                    { text: "into campus" },
                    { text: "confidence.", cls: "wl-confidence" },
                  ]}
                />
              </span>
            </h1>

            <p className="wl-status wl-fade" style={{ "--d": "700ms" }} aria-hidden="true">
              <span className="wl-status-a">Marks? Ranks? Cutoffs? Quotas?</span>
              <span className="wl-status-b">Sorted. Now choose with data.</span>
            </p>

            <p className="wl-lead wl-fade" style={{ "--d": "800ms" }}>
              A complete KCET guidance platform: rank prediction, marks analysis, option entry and scholarships, built
              by two students who went through the same process.
            </p>

            <div className="wl-cta wl-fade" style={{ "--d": "950ms" }}>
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
          </div>

          <p className="wl-hint wl-fade" style={{ "--d": "1300ms" }} aria-hidden="true">
            Scroll to sort it out <span>↓</span>
          </p>
        </div>
      </section>

      {/* ---------- MARQUEE ---------- */}
      <Marquee items={MARQUEE} />

      {/* ---------- MANIFESTO ---------- */}
      <section className="wl-man" ref={manRef}>
        <div className="wl-man-sticky container">
          <p className="kicker">Why we built this</p>
          <p className="wl-man-text" aria-label={MANIFESTO}>
            <span aria-hidden="true">
              {MAN_WORDS.map((w, i) => (
                <span key={i}>
                  <span
                    className="wl-man-w"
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
          <p className="wl-man-kn" aria-hidden="true">
            ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.
          </p>
        </div>
      </section>

      {/* ---------- DATA LEDGER ---------- */}
      <section id="data" className="wl-section container">
        <Reveal className="wl-head">
          <p className="kicker">Predictions backed by real student data</p>
          <Split text="135,000+ student records behind every estimate." className="wl-h2" />
        </Reveal>

        <div className="wl-ledger">
          {LEDGER.map((row, i) => (
            <LedgerRow key={row.year} {...row} delay={i * 150} />
          ))}
        </div>
        <Reveal>
          <p className="wl-note">
            Collected from official KEA-published information and cross-checked against more than 100 real data
            samples. Predictions are estimates based on historical data. Actual ranks may vary.
          </p>
        </Reveal>
      </section>

      {/* ---------- FEATURES (pinned horizontal) ---------- */}
      <section id="features" className="wl-hs" ref={hsRef} style={{ "--n": FEATURES.length }}>
        <div className="wl-hs-sticky">
          <div className="wl-hs-top container">
            <div className="wl-hs-title">
              <p className="kicker">What you get</p>
              <Split text="Everything for your KCET journey." className="wl-h2 wl-h2-sm" />
            </div>
            <span className="wl-hs-count" ref={hsCount}>
              01 / 0{FEATURES.length}
            </span>
          </div>

          <div className="wl-hs-viewport">
            <div className="wl-hs-track" ref={trackRef}>
              {FEATURES.map((f) => (
                <article key={f.num} className={`wl-panel ${f.cls}`} data-cursor>
                  <span className="wl-panel-num" aria-hidden="true">
                    {f.num}
                  </span>
                  <div className="wl-panel-body">
                    <h3 className="wl-panel-title">{f.title}</h3>
                    <p className="wl-panel-text">{f.text}</p>
                    <ul className="wl-tags">
                      {f.tags.map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="wl-hs-bar container" aria-hidden="true">
            <span>
              <i ref={hsBar} />
            </span>
          </div>
        </div>
      </section>

      {/* ---------- MENTOR ---------- */}
      <section id="mentor" className="wl-dark">
        <div className="container wl-dark-in">
          <Reveal className="wl-dark-copy">
            <p className="kicker">Personal guidance</p>
            <Split text="Guidance from someone who has been through it." className="wl-h2" />
            <p className="wl-dark-text">
              Beyond automated predictions, our human-assisted option entry is supported by Jayanth D.N., a KCET
              student who understands the admission process first-hand.
            </p>
          </Reveal>
          <Reveal className="wl-dark-stat" delay={150}>
            <span className="wl-dark-num">
              ~<CountUp to={6000} duration={2000} />
            </span>
            <span className="wl-dark-label">KCET rank secured by our mentor</span>
          </Reveal>
        </div>
      </section>

      {/* ---------- PRICING ---------- */}
      <section id="pricing" className="wl-section container">
        <div className="wl-cols">
          <Reveal className="wl-head wl-cols-head">
            <p className="kicker">Simple pricing</p>
            <Split text="Build your plan. See exactly what you pay." className="wl-h2" />
            <p className="wl-sub">
              We don't run ads. The charge only covers servers, cloud infrastructure, data and AI services.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <PricingBuilder onSignIn={onSignIn} busy={busy} />
          </Reveal>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="wl-section container">
        <div className="wl-cols">
          <Reveal className="wl-head wl-cols-head">
            <p className="kicker">Straight answers</p>
            <Split text="What we promise, and what we don't." className="wl-h2" />
            <p className="wl-sub">
              We can't promise a perfect result. We can promise to make the process easier to understand.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <Faq />
          </Reveal>
        </div>
      </section>

      {/* ---------- TEAM ---------- */}
      <section id="team" className="wl-section container">
        <Reveal className="wl-head">
          <p className="kicker">Built by students, for students</p>
          <Split text="Two students. Six months. One goal." className="wl-h2" />
        </Reveal>
        <div className="wl-people">
          <Tilt className="wl-person">
            <span className="wl-avatar">S</span>
            <h3>G S Samartha</h3>
            <p>Developer</p>
            <small>Computer Science student, Bengaluru</small>
          </Tilt>
          <Tilt className="wl-person" delay={120}>
            <span className="wl-avatar">J</span>
            <h3>Jayanth D.N.</h3>
            <p>Developer · KCET Mentor</p>
            <small>Computer Science student, Bengaluru</small>
          </Tilt>
        </div>
      </section>

      {/* ---------- FINAL CTA ---------- */}
      <section className="wl-final container" ref={finalRef}>
        <Split as="h2" text="Ready to plan your college?" className="wl-final-title" />
        <Reveal className="wl-cta wl-cta-center" delay={120}>
          <SignInButton onSignIn={onSignIn} busy={busy} />
        </Reveal>
      </section>

      {/* ---------- FLOATING CTA ---------- */}
      <div className={`wl-float${showFloat ? " show" : ""}`} aria-hidden={!showFloat}>
        <button type="button" className="wl-float-btn" onClick={onSignIn} disabled={busy} tabIndex={showFloat ? 0 : -1}>
          <span className="btn-g" aria-hidden="true">
            {busy ? <span className="spinner" /> : "G"}
          </span>
          <span>{busy ? "Redirecting" : "Continue with Google"}</span>
        </button>
      </div>

      {/* ---------- FOOTER ---------- */}
      <footer className="wl-foot">
        <div className="container wl-foot-hero">
          <Reveal>
            <p className="wl-foot-kn">ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.</p>
            <p className="wl-foot-kn-en">A small help from us, for your future.</p>
          </Reveal>
          <Reveal delay={120} className="wl-foot-cta">
            <SignInButton onSignIn={onSignIn} busy={busy} light />
          </Reveal>
        </div>

        <div className="wl-cities" aria-hidden="true">
          <div className="wl-cities-track">
            {[...CITIES, ...CITIES].map(([kn, en], i) => (
              <span className="wl-city" key={i}>
                <b>{kn}</b>
                <em>{en}</em>
                <i />
              </span>
            ))}
          </div>
        </div>

        <div className="container wl-foot-main">
          <div className="wl-foot-brand">
            <span className="wordmark wordmark-lg">
              vknow<span className="wordmark-dot" />
            </span>
            <p className="wl-foot-tag">Turning KCET confusion into campus confidence.</p>
            <span className="wl-loc">
              <i />
              Bengaluru, Karnataka
            </span>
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
          <p className="wl-made">
            Made with <span className="wl-heart" aria-label="love">♥</span> in Bengaluru · ಬೆಂಗಳೂರಿನಲ್ಲಿ
            ಪ್ರೀತಿಯಿಂದ ಅಭಿವೃದ್ಧಿಪಡಿಸಲಾಗಿದೆ
          </p>
        </div>

        <GiantWord />
      </footer>
    </div>
  );
}
