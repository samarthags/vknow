import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "../welcome.css";
import { isConfigured, configFailed } from "../supabase";

/* Next.js (App Router): add "use client" as the very first line of this file. */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const reduced = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const goTo = (id) =>
  document.getElementById(id)?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth", block: "start" });

function useInView(threshold = 0.3) {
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
          io.disconnect();
        }
      },
      { threshold }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold]);
  return [ref, inView];
}

/* progress of a section while scrolling: pinned = sticky section (0..1), otherwise reading progress */
function useProgress(ref, pinned, onProgress) {
  const cb = useRef(onProgress);
  cb.current = onProgress;
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const run = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      cb.current(
        pinned
          ? clamp(-r.top / Math.max(1, r.height - vh), 0, 1)
          : clamp((vh * 0.7 - r.top) / (r.height + vh * 0.1), 0, 1)
      );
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
  }, [ref, pinned]);
}

/* headings whose words rise into place */
function Split({ as: Tag = "h2", text, className = "" }) {
  const [ref, inView] = useInView(0.3);
  return (
    <Tag ref={ref} className={`vk-words${inView ? " in" : ""} ${className}`} aria-label={text}>
      <span aria-hidden="true">
        {text.split(" ").map((w, i) => (
          <span key={i}>
            <span className="vk-sw">
              <span style={{ "--i": i }}>{w}</span>
            </span>{" "}
          </span>
        ))}
      </span>
    </Tag>
  );
}

function CountUp({ to, suffix = "", duration = 1800, play = true }) {
  const [v, setV] = useState(reduced() ? to : 0);
  useEffect(() => {
    if (!play || reduced()) return undefined;
    let raf = 0;
    let start = 0;
    const tick = (now) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / duration);
      setV(Math.round(to * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play, to, duration]);
  return (
    <>
      {v.toLocaleString("en-IN")}
      {suffix}
    </>
  );
}

/* counts up when it scrolls into view */
function Num({ to, suffix = "", duration = 1800 }) {
  const [ref, inView] = useInView(0.5);
  return (
    <span ref={ref}>
      <CountUp to={to} suffix={suffix} duration={duration} play={inView} />
    </span>
  );
}

/* short intro: wordmark rises, counter fills, curtain lifts */
function Intro({ onDone }) {
  const [count, setCount] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;
  useEffect(() => {
    let raf = 0;
    let start = 0;
    let t1 = 0;
    let t2 = 0;
    const dur = reduced() ? 1 : 1300;
    const tick = (now) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / dur);
      setCount(Math.round((1 - Math.pow(1 - p, 2.2)) * 100));
      if (p < 1) raf = requestAnimationFrame(tick);
      else
        t1 = window.setTimeout(() => {
          setLeaving(true);
          t2 = window.setTimeout(() => doneRef.current(), reduced() ? 0 : 800);
        }, 150);
    };
    raf = requestAnimationFrame(tick);
    const failsafe = window.setTimeout(() => doneRef.current(), 4000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(failsafe);
    };
  }, []);
  return (
    <div className={`vk-intro${leaving ? " leaving" : ""}`} role="status" aria-label="Loading">
      <div className="vk-intro-word" aria-hidden="true">
        {"vknow".split("").map((ch, i) => (
          <span key={i} className="vk-intro-l">
            <span style={{ "--i": i }}>{ch}</span>
          </span>
        ))}
      </div>
      <div className="vk-intro-foot">
        <span lang="kn">ನಮಸ್ಕಾರ</span>
        <span className="vk-intro-count">{count}</span>
      </div>
      <span className="vk-intro-line" style={{ transform: `scaleX(${count / 100})` }} />
    </div>
  );
}

const NAV = [
  ["About", "about", "fa-circle-info"],
  ["Platform", "features", "fa-layer-group"],
  ["Mentor", "mentor", "fa-user-graduate"],
  ["Pricing", "pricing", "fa-tag"],
  ["Journey", "journey", "fa-route"],
  ["FAQ", "faq", "fa-circle-question"],
  ["Team", "team", "fa-users"],
];

const TABS = [
  ["marks", "Marks", "fa-file-circle-check"],
  ["rank", "Rank", "fa-chart-line"],
  ["option", "Option", "fa-list-check"],
  ["scholar", "Scholarship", "fa-graduation-cap"],
];
const ICON = Object.fromEntries(TABS.map(([id, , ic]) => [id, ic]));
const ORDER = TABS.map(([id]) => id);

const HERO = {
  marks: { h: ["Know your marks.", "Before the result."], p: "Upload your papers, match the official KEA answer key and see your subject-wise marks." },
  rank: { h: ["Know your rank.", "Plan smarter."], p: "A realistic rank estimate built on 1,35,000+ student records. Free." },
  option: { h: ["Choose colleges.", "Not blindly."], p: "Cutoff-based college and branch analysis, with guidance from a mentor who secured ~6,000 rank." },
  scholar: { h: ["Find the help.", "Keep going."], p: "Discover scholarships that can support your education." },
};

const TICKER = [
  "Real student data",
  "Free rank prediction",
  "Official KEA answer key",
  "Human guidance",
  "No ads",
  "No hidden charges",
  "By Karnataka students, for Karnataka students",
];

/* ============ content ============ */
const TOOLS = [
  {
    id: "rank",
    name: "KCET Rank Prediction",
    free: true,
    tag: "Predictions backed by real student data.",
    paras: [
      "Our prediction system is built using a large collection of historical student data.",
      "Our dataset is collected using official KEA-published information and cross-checked against more than 100 real data samples to improve consistency.",
      "The model analyses historical trends and student information to estimate possible KCET ranks. Our goal is to provide students with a realistic prediction rather than an unsupported guess.",
    ],
    counts: [
      ["75,000+", "student records from 2026"],
      ["45,000+", "student records from 2025"],
      ["15,000+", "student records from 2024"],
    ],
    fine: "Predictions are estimates based on historical data. Actual ranks may vary.",
  },
  {
    id: "marks",
    name: "KCET Marks Prediction",
    tag: "Your answers. Analysed intelligently.",
    paras: ["We have developed our own marks-analysis system to make the evaluation process easier. Here’s how it works:"],
    steps: [
      "Upload images of your Physics, Chemistry and Mathematics question papers or answer sheets.",
      "Our system analyses the images using the Sarvam AI model.",
      "You can also enter your answers manually.",
      "Once KEA releases the official answer key, our system matches your selected options with the official answers.",
      "Your estimated subject-wise and total marks are calculated.",
    ],
    after:
      "The system is designed to minimise manual checking and calculation errors. Our objective is to provide a reliable marks estimate using the official answer key.",
    fine: "Final marks are subject to the official KEA evaluation and applicable rules.",
  },
  {
    id: "option",
    name: "KCET Option Entry",
    tag: "Don’t choose colleges blindly. Choose with data.",
    paras: [
      "KCET option entry can make a huge difference to your admission outcome. Cutoffs and closing ranks can change significantly across colleges, branches and counselling rounds. That’s why we built a dedicated option-entry analysis system.",
    ],
    listTitle: "Simply provide",
    list: [
      "Your KCET number",
      "Your estimated marks or rank",
      "Your category and caste details, where applicable",
      "Your applicable reservation quota",
    ],
    after:
      "Our system analyses historical KEA cutoff data from 2025 and 2026 to help identify suitable colleges and branches across available counselling rounds. You’ll receive structured information to understand your possible admission opportunities.",
  },
  {
    id: "scholar",
    name: "Scholarship Information",
    tag: "Helping students move forward.",
    paras: [
      "Education should not become a barrier to someone’s future.",
      "We’ve created a dedicated scholarship section to help students discover opportunities that could support their education.",
      "This is an independently developed initiative by VKnow Mentors, designed to make scholarship information more accessible to students.",
    ],
  },
];

const WHY = [
  ["fa-database", "Useful historical data", "A large collection of student records and historical cutoff information."],
  ["fa-scale-balanced", "Transparent predictions", "Estimates based on historical data, with their limits stated openly."],
  ["fa-user-graduate", "Genuine human guidance", "Real student experience from a mentor who secured approximately 6,000 rank."],
];

const JOURNEY = [
  ["Building the platform", "Months of development, one feature at a time."],
  ["Collecting and organising data", "Official KEA-published information, cross-checked against real samples."],
  ["Developing prediction systems", "Models for ranks, marks and option entry."],
  ["Creating a reliable user experience", "Something a stressed student can actually use."],
  ["One purpose", "Make the KCET admission journey easier for the next generation of students."],
];

const LETTER = [
  "Dear students,",
  "We know the uncertainty that comes with KCET. The marks, the ranks, the cutoffs, the counselling rounds and the endless questions about which college to choose.",
  "We’ve been through this journey too.",
  "We cannot promise you a perfect result, but we can promise that our goal is to make the process easier to understand and help you make more informed decisions.",
  "Thank you for trusting a small student-led initiative. We wish you the very best for your future.",
];

const FAQ = [
  [
    "Do you guarantee a rank or admission?",
    "No. We don’t promise admission or guaranteed results. Instead, we want to give students better information to make their own decisions. Predictions are estimates based on historical data, and actual ranks may vary.",
  ],
  [
    "What is free and what costs money?",
    "Rank prediction is free. We don’t show ads, and maintaining servers, cloud infrastructure, data management and AI services involves ongoing costs, so marks analysis carries a small one-time fee and human-assisted option entry is an optional add-on. No subscriptions or hidden charges.",
  ],
  [
    "Where does your data come from?",
    "Our dataset is collected using official KEA-published information and cross-checked against more than 100 real data samples: 75,000+ student records from 2026, 45,000+ from 2025 and 15,000+ from 2024.",
  ],
  [
    "How is my marks estimate calculated?",
    "Upload images of your question papers or enter your answers manually. Once KEA releases the official answer key, we match your selected options and calculate your subject-wise and total marks. Final marks are subject to the official KEA evaluation and applicable rules.",
  ],
  [
    "Who is behind VKnow Mentors?",
    "Two students from Bengaluru, G S Samartha and Jayanth D.N., who experienced the KCET difficulties themselves. Jayanth also guides students on option entry.",
  ],
];

/* ============ pieces ============ */
function Cta({ onSignIn, busy, label = "Log in", tone = "ink" }) {
  return (
    <button type="button" className={`vk-btn vk-btn--${tone}`} onClick={onSignIn} disabled={busy}>
      <span>{label}</span>
      <span className="vk-g">
        <i className="fa-regular fa-user" aria-hidden="true" />
      </span>
    </button>
  );
}

/* four-way switch: Marks / Rank / Option / Scholarship (arrow keys work too) */
function Switch({ value, onChange, grid = false }) {
  const i = Math.max(0, ORDER.indexOf(value));
  const onKey = (e) => {
    const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = ORDER[(i + d + ORDER.length) % ORDER.length];
    onChange(next);
    e.currentTarget.querySelector(`[data-id="${next}"]`)?.focus();
  };
  return (
    <div className={`vk-switch${grid ? " vk-switch--grid" : ""}`} role="tablist" style={{ "--i": i }} onKeyDown={onKey}>
      {!grid && <span className="vk-switch-thumb" aria-hidden="true" />}
      {TABS.map(([id, label, ic]) => (
        <button
          key={id}
          data-id={id}
          type="button"
          role="tab"
          tabIndex={id === value ? 0 : -1}
          aria-selected={id === value}
          className={id === value ? "on" : ""}
          onClick={() => onChange(id)}
        >
          <i className={`fa-solid ${ic}`} aria-hidden="true" />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
      <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
      <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
      <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
    </svg>
  );
}

/* every login click opens this bottom sheet */
function LoginSheet({ open, onClose, onSignIn, busy, error }) {
  const [dy, setDy] = useState(0);
  const startY = useRef(null);
  const closeRef = useRef(null);
  const goRef = useRef(null);
  const prevFocus = useRef(null);

  useEffect(() => {
    if (open) {
      prevFocus.current = document.activeElement;
      const t = window.setTimeout(() => goRef.current?.focus(), 350);
      return () => window.clearTimeout(t);
    }
    setDy(0);
    prevFocus.current?.focus?.();
    return undefined;
  }, [open]);

  const trap = (e) => {
    if (e.key !== "Tab") return;
    const first = closeRef.current;
    const last = goRef.current;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };
  const down = (e) => {
    startY.current = e.touches[0].clientY;
  };
  const move = (e) => {
    if (startY.current !== null) setDy(Math.max(0, e.touches[0].clientY - startY.current));
  };
  const up = () => {
    if (dy > 90) onClose();
    else setDy(0);
    startY.current = null;
  };

  return (
    <div
      className={`vk-sheet${open ? " open" : ""}${dy ? " drag" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label="Log in"
      aria-hidden={!open}
      style={{ "--dy": `${dy}px` }}
      onKeyDown={trap}
    >
      <div className="vk-sheet-grab" onTouchStart={down} onTouchMove={move} onTouchEnd={up}>
        <span />
      </div>
      <button ref={closeRef} type="button" className="vk-sheet-x" aria-label="Close" onClick={onClose} tabIndex={open ? 0 : -1}>
        <i className="fa-solid fa-xmark" aria-hidden="true" />
      </button>
      <span className="vk-sheet-ic">
        <i className="fa-solid fa-graduation-cap" aria-hidden="true" />
      </span>
      <h3>Welcome to VKnow</h3>
      <p>One tap and you’re in — no forms, no fuss.</p>
      <button ref={goRef} type="button" className="vk-gbtn" onClick={onSignIn} disabled={busy} tabIndex={open ? 0 : -1}>
        <GoogleG />
        <span>Continue with Google</span>
      </button>
      {error && (
        <p className="vk-sheet-err" role="alert">
          {error}
        </p>
      )}
      <small>Rank prediction is free. Designed &amp; Developed in Bengaluru</small>
    </div>
  );
}

/* vknow <-> ವಿನೋ: one element at a time, so the two can never overlap */
function Wordmark() {
  const [kn, setKn] = useState(false);
  useEffect(() => {
    if (reduced()) return undefined;
    const t = window.setInterval(() => setKn((v) => !v), 3000);
    return () => window.clearInterval(t);
  }, []);
  return (
    <h1 className="vk-word" aria-label="vknow">
      <span key={kn ? "kn" : "en"} className={`vk-word-in${kn ? " vk-word-kn" : ""}`} lang={kn ? "kn" : "en"} aria-hidden="true">
        {kn ? "ವಿನೋ" : "vknow"}
      </span>
    </h1>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="vk-faq">
      {FAQ.map(([q, a], i) => {
        const isOpen = open === i;
        return (
          <div key={q} className="vk-faq-item">
            <button type="button" className="vk-faq-q" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? -1 : i)}>
              <span>{q}</span>
              <i className={`fa-solid ${isOpen ? "fa-minus" : "fa-plus"}`} aria-hidden="true" />
            </button>
            <div className={`vk-faq-a${isOpen ? " open" : ""}`}>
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

function Option({ on, set, name, desc, price }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="vk-row" onClick={() => set((v) => !v)}>
      <i className={on ? "fa-solid fa-square-check" : "fa-regular fa-square"} aria-hidden="true" />
      <span className="vk-row-t">
        <b>{name}</b>
        <small>{desc}</small>
      </span>
      <span className="vk-row-p">{price}</span>
    </button>
  );
}

function Pricing({ onSignIn, busy }) {
  const [marks, setMarks] = useState(true);
  const [human, setHuman] = useState(false);
  const total = (marks ? 99 : 0) + (human ? 100 : 0);
  return (
    <div className="vk-price">
      <div className="vk-row">
        <i className="fa-solid fa-square-check" aria-hidden="true" />
        <span className="vk-row-t">
          <b>Rank prediction</b>
          <small>Estimate your possible KCET rank from historical data.</small>
        </span>
        <span className="vk-row-p">Free</span>
      </div>
      <Option on={marks} set={setMarks} name="Marks prediction" desc="A one-time charge for subject-wise and total marks analysis." price="₹99" />
      <Option on={human} set={setHuman} name="Human-assisted option entry" desc="Personalised option-entry guidance and communication with our mentor." price="+₹100" />
      <div className="vk-total">
        <span>Total</span>
        <strong>{total ? `₹${total.toLocaleString("en-IN")}` : "Free"}</strong>
      </div>
      <Cta onSignIn={onSignIn} busy={busy} label="Log in to continue" />
      <p className="vk-fine">No subscriptions or hidden charges.</p>
    </div>
  );
}

function Tool({ tool, index }) {
  return (
    <article className="vk-tool" id={`vk-t-${tool.id}`}>
      <header>
        <span className="vk-tool-n">
          <i className={`fa-solid ${ICON[tool.id]}`} aria-hidden="true" />
          0{index + 1}
        </span>
        <h3>
          {tool.name}
          {tool.free && <em className="vk-free">Free</em>}
        </h3>
        <p className="vk-tag">{tool.tag}</p>
      </header>
      <div className="vk-tool-b">
        {tool.paras.map((t) => (
          <p key={t}>{t}</p>
        ))}
        {tool.counts && (
          <ul className="vk-counts">
            {tool.counts.map(([n, l]) => (
              <li key={l}>
                <b>
                  <Num to={parseInt(n.replace(/\D/g, ""), 10)} suffix="+" />
                </b>
                <span>{l}</span>
              </li>
            ))}
          </ul>
        )}
        {tool.steps && (
          <ol className="vk-steps">
            {tool.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        )}
        {tool.list && (
          <>
            <p className="vk-list-title">{tool.listTitle}</p>
            <ul className="vk-checks">
              {tool.list.map((s) => (
                <li key={s}>
                  <i className="fa-solid fa-check" aria-hidden="true" />
                  {s}
                </li>
              ))}
            </ul>
          </>
        )}
        {tool.after && <p>{tool.after}</p>}
        {tool.fine && <p className="vk-note">{tool.fine}</p>}
      </div>
    </article>
  );
}

/* ============ page ============ */
export default function Login({ onSignIn, busy, error }) {
  const [intro, setIntro] = useState(true);
  const [menu, setMenu] = useState(false);
  const [tab, setTab] = useState("marks");
  const [loginOpen, setLoginOpen] = useState(false);
  const [backTop, setBackTop] = useState(false);
  const [activeId, setActiveId] = useState("");
  const swipe = useRef(null);
  const [jActive, setJActive] = useState(-1);
  const ready = !intro;

  const barRef = useRef(null);
  const letterRef = useRef(null);
  const letterWordRefs = useRef([]);
  const journeyRef = useRef(null);
  const railRef = useRef(null);

  /* lock scroll while the intro or menu is up */
  useEffect(() => {
    const prev = document.body.style.overflow;
    if (intro || menu || loginOpen) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [intro, menu, loginOpen]);

  /* thin reading-progress bar */
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (barRef.current) barRef.current.style.transform = `scaleX(${clamp(max > 0 ? window.scrollY / max : 0, 0, 1)})`;
      setBackTop(window.scrollY > 700);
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

  /* a failed sign-in reopens the sheet so the message is seen */
  useEffect(() => {
    if (error) setLoginOpen(true);
  }, [error]);

  /* which section is on screen (highlighted in the menu) */
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActiveId(e.target.id)),
      { rootMargin: "-40% 0px -55% 0px" }
    );
    NAV.forEach(([, id]) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  /* Esc closes the drawer and the login sheet */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") {
        setMenu(false);
        setLoginOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /* scroll reveal: blocks fade up as they enter the screen */
  useLayoutEffect(() => {
    if (reduced() || !("IntersectionObserver" in window)) return undefined;
    const sel =
      ".vk-sec .vk-eyebrow, .vk-sec .vk-lead, .vk-prose > *, .vk-tool, .vk-why > div, .vk-row, .vk-total, .vk-people > div, .vk-faq-item, .vk-final > :not(.vk-btn):not(.vk-h2), .vk-noads p, .vk-note, .vk-foot-top > *, .vk-foot-grid > *";
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" }
    );
    document.querySelectorAll(sel).forEach((el) => {
      el.classList.add("vk-rv");
      el.style.transitionDelay = `${Math.min([...el.parentNode.children].indexOf(el), 4) * 80}ms`;
      io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  /* letter: words go dark as you scroll */
  const letterTotal = LETTER.join(" ").split(" ").length;
  useProgress(letterRef, true, (pp) => {
    const p = reduced() ? 1 : pp;
    const lit = Math.round(clamp(p * 1.12, 0, 1) * letterTotal);
    letterWordRefs.current.forEach((el, i) => el && el.classList.toggle("lit", i < lit));
    letterRef.current?.classList.toggle("done", p > 0.9);
  });

  /* journey: the line draws itself, steps switch on in turn */
  useProgress(journeyRef, false, (p) => {
    if (railRef.current) railRef.current.style.transform = `scaleY(${p.toFixed(3)})`;
    setJActive(Math.min(JOURNEY.length - 1, Math.floor(p * (JOURNEY.length + 0.6))));
  });

  const go = (id) => {
    setMenu(false);
    window.setTimeout(() => goTo(id), menu ? 300 : 0);
  };

  const openLogin = () => {
    setMenu(false);
    setLoginOpen(true);
  };
  const closeAll = () => {
    setMenu(false);
    setLoginOpen(false);
  };
  const scrollTop = () => window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });

  let wi = 0;

  return (
    <div className={`vk${ready ? " vk--ready" : ""}`}>
      {intro && <Intro onDone={() => setIntro(false)} />}

      <div className="vk-progress" aria-hidden="true">
        <span ref={barRef} />
      </div>

      <div className={`vk-scrim${menu || loginOpen ? " open" : ""}`} onClick={closeAll} aria-hidden="true" />

      {/* ---------- HEADER ---------- */}
      <header className="vk-top">
        <div className="vk-top-in">
          <a
            href="#top"
            className="vk-logo"
            onClick={(e) => {
              e.preventDefault();
              scrollTop();
            }}
          >
            VKnow
          </a>
          <div className="vk-top-actions">
            <button type="button" className="vk-hbtn vk-hbtn--dark" aria-label="Log in" onClick={openLogin}>
              <i className="fa-regular fa-user" aria-hidden="true" />
            </button>
            <button type="button" className="vk-hbtn" aria-label="Menu" onClick={() => setMenu(true)}>
              <span className="vk-bars" />
            </button>
          </div>
        </div>
      </header>

      {/* ---------- DRAWER ---------- */}
      <aside className={`vk-drawer${menu ? " open" : ""}`} aria-hidden={!menu}>
        <button type="button" className="vk-drawer-x" aria-label="Close menu" onClick={() => setMenu(false)} tabIndex={menu ? 0 : -1}>
          <i className="fa-solid fa-xmark" aria-hidden="true" />
        </button>
        <Switch
          grid
          value={tab}
          onChange={(t) => {
            setTab(t);
            go("features");
          }}
        />
        <nav>
          {NAV.map(([label, id, ic]) => (
            <button key={id} type="button" className={activeId === id ? "on" : ""} tabIndex={menu ? 0 : -1} onClick={() => go(id)}>
              <i className={`fa-solid ${ic}`} aria-hidden="true" />
              {label}
            </button>
          ))}
        </nav>
        <button type="button" className="vk-drawer-login" onClick={openLogin} tabIndex={menu ? 0 : -1}>
          Log in
        </button>
      </aside>

      <LoginSheet open={loginOpen} onClose={() => setLoginOpen(false)} onSignIn={onSignIn} busy={busy} error={error} />

      <button type="button" className={`vk-top-btn${backTop ? " show" : ""}`} onClick={scrollTop} aria-label="Back to top">
        <i className="fa-solid fa-arrow-up" aria-hidden="true" />
      </button>

      {/* ---------- HERO ---------- */}
      <section
        className="vk-hero"
        id="top"
        onTouchStart={(e) => {
          swipe.current = [e.touches[0].clientX, e.touches[0].clientY];
        }}
        onTouchEnd={(e) => {
          if (!swipe.current) return;
          const dx = e.changedTouches[0].clientX - swipe.current[0];
          const dy = e.changedTouches[0].clientY - swipe.current[1];
          swipe.current = null;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 2) {
            setTab((t) => ORDER[(ORDER.indexOf(t) + (dx < 0 ? 1 : -1) + ORDER.length) % ORDER.length]);
          }
        }}
      >
        <div className="vk-wrap vk-hero-in">
          <Switch value={tab} onChange={setTab} />
          <Wordmark />
          <div className="vk-hero-copy">
            <h2 className="vk-hero-h" key={tab}>
              {HERO[tab].h.map((l) => (
                <span key={l}>{l}</span>
              ))}
            </h2>
            <p className="vk-sub" key={`${tab}-p`}>
              {HERO[tab].p}
            </p>
            <div className="vk-hero-cta">
              <Cta onSignIn={openLogin} busy={busy} />
            </div>
          </div>

          {!isConfigured && (
            <p className="vk-notice" role="status">
              {configFailed
                ? "Supabase keys look invalid. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
                : "Supabase is not connected. Add the environment keys to enable sign in."}
            </p>
          )}
          {error && (
            <p className="vk-notice vk-notice--error" role="alert">
              {error}
            </p>
          )}

          <ul className="vk-stats">
            <li>
              <i className="fa-solid fa-database" aria-hidden="true" />
              <b>
                <CountUp to={135000} suffix="+" duration={2000} play={ready} />
              </b>
              <span>student records</span>
            </li>
            <li>
              <i className="fa-solid fa-circle-check" aria-hidden="true" />
              <b>
                <CountUp to={100} suffix="+" play={ready} />
              </b>
              <span>samples checked</span>
            </li>
            <li>
              <i className="fa-solid fa-gift" aria-hidden="true" />
              <b>Free</b>
              <span>rank prediction</span>
            </li>
          </ul>
        </div>
        <button type="button" className="vk-scroll" aria-label="Scroll down" onClick={() => goTo("about")}>
          <i className="fa-solid fa-arrow-down" aria-hidden="true" />
        </button>
      </section>

      {/* ---------- TICKER ---------- */}
      <div className="vk-ticker" aria-hidden="true">
        <div className="vk-ticker-track">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i}>
              {t}
              <i className="fa-solid fa-asterisk" />
            </span>
          ))}
        </div>
      </div>

      {/* ---------- ABOUT ---------- */}
      <section id="about" className="vk-sec vk-wrap">
        <div className="vk-two">
          <div>
            <p className="vk-eyebrow">About</p>
            <Split text="A student-led startup, built from real KCET confusion." className="vk-h2" />
          </div>
          <div className="vk-prose">
            <p>
              VKnow Mentors is a student-led startup founded by two PU students who personally experienced the
              difficulties, confusion and uncertainty surrounding KCET admissions.
            </p>
            <p>
              We understand how stressful choosing colleges, predicting ranks, understanding cutoffs and completing option
              entry can be. That’s why we decided to build something that could make this entire process easier, clearer
              and more reliable for Karnataka students.
            </p>
            <p className="vk-pull">
              A complete KCET guidance platform, designed to help students make informed decisions about their future.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- PLATFORM ---------- */}
      <section id="features" className="vk-sec vk-wrap">
        <p className="vk-eyebrow">The platform</p>
        <Split text="Four tools. One honest place to start." className="vk-h2" />
        <div className="vk-feat-switch">
          <Switch value={tab} onChange={setTab} />
        </div>
        <div className="vk-tools" key={tab}>
          <Tool tool={TOOLS.find((t) => t.id === tab)} index={ORDER.indexOf(tab)} />
        </div>
      </section>

      {/* ---------- MENTOR ---------- */}
      <section id="mentor" className="vk-sec vk-wrap">
        <div className="vk-two">
          <div>
            <p className="vk-eyebrow">Personal guidance from a real mentor</p>
            <Split text="Beyond predictions, a human who has been through it." className="vk-h2" />
          </div>
          <div className="vk-prose">
            <p>
              Beyond automated predictions, we also provide human-assisted option-entry guidance. Your guidance is supported
              by Jayanth D.N., a KCET student who secured approximately 6,000 rank and understands the admission process
              through personal experience.
            </p>
            <p>
              The objective is simple: help you prepare your options with clarity, confidence and a better understanding of
              the available choices.
            </p>
            <p className="vk-stat">
              <b>
                ~<Num to={6000} duration={2200} />
              </b>
              <span>KCET rank secured by our mentor</span>
            </p>
          </div>
        </div>
      </section>

      {/* ---------- WHY ---------- */}
      <section id="why" className="vk-sec vk-wrap">
        <p className="vk-eyebrow">Why VKnow Mentors?</p>
        <Split text="We’ve used the other KCET sites. We wanted to build something different." className="vk-h2" />
        <div className="vk-why">
          {WHY.map(([ic, t, d]) => (
            <div key={t}>
              <i className={`fa-solid ${ic}`} aria-hidden="true" />
              <h3>{t}</h3>
              <p>{d}</p>
            </div>
          ))}
        </div>
        <p className="vk-note">
          We don’t promise admission or guaranteed results. Instead, we want to give students better information to make
          their own decisions.
        </p>
      </section>

      {/* ---------- NO ADS ---------- */}
      <section className="vk-noads">
        <div className="vk-wrap">
          <Split text="No ads. Just student support." className="vk-noads-h" />
          <div className="vk-two">
            <p>
              We don’t want this platform to become another website filled with advertisements. Our focus is on providing
              useful information, practical tools and genuine student support.
            </p>
            <p>
              We understand that maintaining a platform like this requires continuous work. It uses Node.js, APIs, cloud
              infrastructure and AI-powered services, and maintaining servers, cloud infrastructure, data management and AI
              services involves ongoing costs.
            </p>
          </div>
        </div>
      </section>

      {/* ---------- PRICING ---------- */}
      <section id="pricing" className="vk-sec vk-wrap">
        <div className="vk-two">
          <div>
            <p className="vk-eyebrow">Pricing</p>
            <Split text="Rank prediction is free. Pay only for what you use." className="vk-h2" />
            <p className="vk-lead">
              We want to keep our services affordable and accessible. Our aim is to keep the platform running while making
              its services affordable for students.
            </p>
          </div>
          <Pricing onSignIn={openLogin} busy={busy} />
        </div>
      </section>

      {/* ---------- JOURNEY ---------- */}
      <section id="journey" className="vk-sec vk-wrap" ref={journeyRef}>
        <div className="vk-two">
          <div className="vk-stick">
            <p className="vk-eyebrow">Our journey</p>
            <Split text="Six months. Real challenges. One purpose." className="vk-h2" />
            <p className="vk-lead">
              There have been challenges with development, data collection, infrastructure and implementation. But we
              continued because we know how confusing this journey can be for a student.
            </p>
          </div>
          <div className="vk-jn">
            <span className="vk-jn-rail" aria-hidden="true">
              <i ref={railRef} />
            </span>
            {JOURNEY.map(([t, d], i) => (
              <div key={t} className={`vk-jn-item${i <= jActive ? " on" : ""}`}>
                <span className="vk-jn-dot" aria-hidden="true" />
                <h3>{t}</h3>
                <p>{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- LETTER ---------- */}
      <section className="vk-letter" ref={letterRef}>
        <div className="vk-letter-sticky vk-wrap">
          <p className="vk-eyebrow">A message to every student</p>
          <div className="vk-letter-text">
            {LETTER.map((para, pi) => (
              <p key={pi} className={pi === 0 ? "vk-letter-hi" : ""}>
                {para.split(" ").map((w) => {
                  const i = wi;
                  wi += 1;
                  return (
                    <span key={i}>
                      <span
                        className="vk-lw"
                        ref={(el) => {
                          letterWordRefs.current[i] = el;
                        }}
                      >
                        {w}
                      </span>{" "}
                    </span>
                  );
                })}
              </p>
            ))}
          </div>
          <p className="vk-sign">
            With regards,
            <br />
            <strong>G S Samartha &amp; Jayanth D.N.</strong>
            <br />
            Founders, VKnow Mentors
          </p>
        </div>
      </section>

      {/* ---------- TEAM ---------- */}
      <section id="team" className="vk-sec vk-wrap">
        <p className="vk-eyebrow">Built by students, for students</p>
        <Split text="VKnow Mentors isn’t a large corporate project." className="vk-h2" />
        <p className="vk-lead">
          It’s a student-led initiative built by people who have experienced the same KCET difficulties as the students we
          want to help.
        </p>
        <div className="vk-people">
          <div>
            <i className="fa-solid fa-code vk-pi" aria-hidden="true" />
            <h3>G S Samartha</h3>
            <b>Full Stack Developer</b>
            <p>Computer Science student, Bengaluru.</p>
          </div>
          <div>
            <i className="fa-solid fa-user-graduate vk-pi" aria-hidden="true" />
            <h3>Jayanth D.N.</h3>
            <b>Developer &amp; KCET Mentor</b>
            <p>Computer Science student, Bengaluru. Secured approximately 6,000 rank in KCET.</p>
          </div>
        </div>
        <p className="vk-note">
          VKnow Mentors is built by G S Samartha, handling full-stack development, and Jayanth D.N., contributing to
          development and sharing his KCET experience through student mentorship.
        </p>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="vk-sec vk-wrap">
        <div className="vk-two">
          <div>
            <p className="vk-eyebrow">Straight answers</p>
            <Split text="What we promise, and what we don’t." className="vk-h2" />
            <p className="vk-lead">
              We cannot promise a perfect result, but our goal is to make the process easier to understand.
            </p>
          </div>
          <Faq />
        </div>
      </section>

      {/* ---------- FINAL CTA (no card) ---------- */}
      <section className="vk-sec vk-wrap vk-final">
        <Split text="Ready to plan your college?" className="vk-h2" />
        <p className="vk-final-kn" lang="kn">
          ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.
        </p>
        <Cta onSignIn={openLogin} busy={busy} />
      </section>

      {/* ---------- FOOTER ---------- */}
      <footer className="vk-foot">
        <div className="vk-wrap">
          <div className="vk-foot-top">
            <p className="vk-foot-tag">Turning KCET Confusion into Campus Confidence.</p>
            <p className="vk-foot-kn" lang="kn">
              ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.
            </p>
          </div>
          <div className="vk-foot-grid">
            <div className="vk-foot-col">
              <h4>Explore</h4>
              {[["About", "about"], ["Platform", "features"], ["Mentor", "mentor"], ["Why VKnow", "why"]].map(([l, id]) => (
                <button key={id} type="button" onClick={() => goTo(id)}>
                  {l}
                </button>
              ))}
            </div>
            <div className="vk-foot-col">
              <h4>More</h4>
              {[["Pricing", "pricing"], ["Our journey", "journey"], ["FAQ", "faq"], ["Team", "team"]].map(([l, id]) => (
                <button key={id} type="button" onClick={() => goTo(id)}>
                  {l}
                </button>
              ))}
            </div>
            <div className="vk-foot-col">
              <h4>Our promise</h4>
              <p>
                <i className="fa-solid fa-ban" aria-hidden="true" /> No ads. Just student support.
              </p>
              <p>
                <i className="fa-solid fa-gift" aria-hidden="true" /> Rank prediction is free.
              </p>
              <p>
                <i className="fa-solid fa-receipt" aria-hidden="true" /> No subscriptions or hidden charges.
              </p>
              <p>
                <i className="fa-solid fa-scale-balanced" aria-hidden="true" /> No promise of admission, just better information.
              </p>
            </div>
          </div>
        </div>

        <div className="vk-giant" aria-hidden="true">
          vknow
        </div>

        <div className="vk-wrap vk-foot-bar">
          <p>© {new Date().getFullYear()} VKnow Mentors. By Karnataka students, for Karnataka students.</p>
          <p>
            Designed and developed by <strong>Jayanth D.N.</strong> and <strong>G S Samartha</strong>, in Bengaluru.
          </p>
        </div>
      </footer>
    </div>
  );
}
