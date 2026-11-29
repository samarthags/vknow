import { useEffect, useRef, useState } from "react";
import "../welcome.css";
import { isConfigured, configFailed } from "../supabase";

/* Next.js (App Router): add "use client" as the very first line of this file. */

/* ============ helpers ============ */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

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

/* progress through a tall pinned element (0..1) */
function usePinnedProgress(ref, onProgress) {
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

/* progress of a normal-flow block as it travels up the screen (0..1) */
function useReadProgress(ref, onProgress) {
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
      cb.current(clamp((vh * 0.65 - r.top) / (r.height + vh * 0.1), 0, 1));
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
  const [ref, inView] = useInView(0.12);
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

function CountUp({ to, prefix = "", suffix = "", duration = 1900 }) {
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

/* letters scramble, then lock into place left to right */
const POOL = "KCETRANKMARKS0123456789#%&";
function Scramble({ text, play, duration = 1700, className = "" }) {
  const [p, setP] = useState(0);
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!play) return undefined;
    if (reduced()) {
      setP(1);
      return undefined;
    }
    let raf = 0;
    let start = 0;
    const loop = (now) => {
      if (!start) start = now;
      const t = Math.min(1, (now - start) / duration);
      setP(1 - Math.pow(1 - t, 2));
      setTick((v) => v + 1);
      if (t < 1) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [play, duration, text]);

  const words = text.split(" ");
  const total = text.replace(/ /g, "").length;
  let idx = 0;
  return (
    <span className={className} aria-hidden="true">
      {words.map((w, wi) => (
        <span key={wi}>
          <span className="vk-sc-word">
            {w.split("").map((ch, ci) => {
              const i = idx;
              idx += 1;
              const done = p >= 1 || i < p * total;
              return (
                <span key={ci} className={`vk-sc${done ? " ok" : ""}`}>
                  {ch}
                  {!done && <b>{POOL[Math.floor(Math.random() * POOL.length)]}</b>}
                </span>
              );
            })}
          </span>{" "}
        </span>
      ))}
    </span>
  );
}

function Magnetic({ children, className = "", ...rest }) {
  const ref = useRef(null);
  const onMove = (e) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--tx", `${(e.clientX - r.left - r.width / 2) * 0.12}px`);
    ref.current.style.setProperty("--ty", `${(e.clientY - r.top - r.height / 2) * 0.22}px`);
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

/* ============ intro + cursor ============ */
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
    const dur = reduced() ? 1 : 1500;
    const tick = (now) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / dur);
      setCount(Math.round((1 - Math.pow(1 - p, 2.2)) * 100));
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        t1 = window.setTimeout(() => {
          setLeaving(true);
          t2 = window.setTimeout(() => doneRef.current(), reduced() ? 0 : 800);
        }, 150);
      }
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
      const hot = e.target && e.target.closest && e.target.closest("button, a, input, [data-cursor]");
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
    <div className="vk-cursor" ref={ref} aria-hidden="true">
      <i />
    </div>
  );
}

/* ============ content ============ */
const NAV = [
  ["About", "about"],
  ["Platform", "features"],
  ["Mentor", "mentor"],
  ["Pricing", "pricing"],
  ["Journey", "journey"],
  ["FAQ", "faq"],
  ["Team", "team"],
];

const TICKER = [
  "Real student data",
  "Official KEA answer key",
  "Human guidance",
  "No ads",
  "No hidden charges",
  "By Karnataka students, for Karnataka students",
];

const TOOLS = [
  {
    id: "rank",
    name: "KCET Rank Prediction",
    tag: "Predictions backed by real student data.",
    paras: [
      "Our prediction system is built using a large collection of historical student data.",
      "Our dataset is collected using official KEA-published information and cross-checked against more than 100 real data samples to improve consistency.",
      "The model analyses historical trends and student information to estimate possible KCET ranks. Our goal is to provide students with a realistic prediction rather than an unsupported guess.",
    ],
    counts: [
      [75000, "student records from 2026"],
      [45000, "student records from 2025"],
      [15000, "student records from 2024"],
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
  ["Useful historical data", "A large collection of student records and historical cutoff information."],
  ["Transparent predictions", "Estimates based on historical data, with their limits stated openly."],
  ["Genuine human guidance", "Real student experience from a mentor who secured approximately 6,000 rank."],
];

const JOURNEY = [
  ["Building the platform", "Months of development, one feature at a time."],
  ["Collecting and organising data", "Official KEA-published information, cross-checked against real samples."],
  ["Developing prediction systems", "Models for ranks, marks and option entry."],
  ["Creating a reliable user experience", "Something a stressed student can actually use."],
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
    "Where does your data come from?",
    "Our dataset is collected using official KEA-published information and cross-checked against more than 100 real data samples: 75,000+ student records from 2026, 45,000+ from 2025 and 15,000+ from 2024.",
  ],
  [
    "How is my marks estimate calculated?",
    "Upload images of your question papers or enter your answers manually. Once KEA releases the official answer key, we match your selected options and calculate your subject-wise and total marks. Final marks are subject to the official KEA evaluation and applicable rules.",
  ],
  [
    "Why isn’t it free?",
    "We don’t show ads. Maintaining servers, cloud infrastructure, data management and AI services involves ongoing costs, so we charge a small one-time fee. No unnecessary subscriptions or hidden charges.",
  ],
  [
    "Who is behind VKnow Mentors?",
    "Two students from Bengaluru, G S Samartha and Jayanth D.N., who experienced the KCET difficulties themselves. Jayanth also guides students on option entry.",
  ],
];

/* ============ pieces ============ */
function GoogleG() {
  return (
    <span className="vk-gbadge" aria-hidden="true">
      <svg viewBox="0 0 48 48">
        <path fill="#FFC107" d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z" />
        <path fill="#FF3D00" d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z" />
        <path fill="#4CAF50" d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z" />
        <path fill="#1976D2" d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z" />
      </svg>
    </span>
  );
}

function SignInButton({ onSignIn, busy, tone = "ink", big = false }) {
  return (
    <Magnetic
      className={`vk-btn vk-btn--${tone}${big ? " vk-btn--big" : ""}`}
      onClick={onSignIn}
      disabled={busy}
      aria-label="Continue with Google"
    >
      {busy ? (
        <>
          <span className="vk-spin" aria-hidden="true" />
          <span className="vk-btn-label">Redirecting…</span>
        </>
      ) : (
        <>
          <span className="vk-btn-label">Continue with</span>
          <GoogleG />
        </>
      )}
    </Magnetic>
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
        <span className="vk-build-info">
          <span className="vk-build-name">KCET Prediction</span>
          <span className="vk-build-desc">
            A one-time charge for accessing the prediction service, including the relevant rank and marks analysis features.
          </span>
        </span>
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
          <span className="vk-build-desc">
            An additional charge for personalised, human-assisted option-entry guidance and communication with our mentor.
          </span>
        </span>
        <span className="vk-build-price">+₹100</span>
      </button>

      <div className="vk-build-total">
        <span>Total</span>
        <Roll value={total} prefix="₹" className="vk-big" />
      </div>

      <SignInButton onSignIn={onSignIn} busy={busy} tone="light" />
      <p className="vk-build-fine">No unnecessary subscriptions or hidden charges.</p>
    </div>
  );
}

function Panel({ tool, index }) {
  const dark = index % 2 === 1;
  return (
    <article className={`vk-panel${dark ? " vk-panel--dark" : ""}`} id={`vk-t-${tool.id}`} style={{ "--i": index }} data-cursor>
      <div className="vk-panel-head">
        <h3>{tool.name}</h3>
        <p className="vk-panel-tag">{tool.tag}</p>
      </div>

      <div className="vk-panel-body">
        {tool.paras.map((t) => (
          <p key={t}>{t}</p>
        ))}

        {tool.counts && (
          <ul className="vk-counts">
            {tool.counts.map(([n, l]) => (
              <li key={l}>
                <b>
                  <CountUp to={n} suffix="+" />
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
                <li key={s}>{s}</li>
              ))}
            </ul>
          </>
        )}

        {tool.after && <p>{tool.after}</p>}
        {tool.fine && <p className="vk-panel-fine">{tool.fine}</p>}
      </div>
    </article>
  );
}

/* ============ page ============ */
export default function Login({ onSignIn, busy, error }) {
  const [intro, setIntro] = useState(true);
  const [menu, setMenu] = useState(false);
  const [navHidden, setNavHidden] = useState(false);
  const [activeId, setActiveId] = useState("");

  const heroRef = useRef(null);
  const barRef = useRef(null);
  const lastY = useRef(0);

  const letterRef = useRef(null);
  const letterWordRefs = useRef([]);

  const journeyRef = useRef(null);
  const railRef = useRef(null);
  const [jActive, setJActive] = useState(-1);

  const ready = !intro;

  /* lock page scroll while the intro or mobile menu is up */
  useEffect(() => {
    const lock = intro || menu;
    const prev = document.body.style.overflow;
    if (lock) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [intro, menu]);

  /* progress bar + nav hide on scroll down */
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      if (barRef.current) barRef.current.style.transform = `scaleX(${clamp(max > 0 ? y / max : 0, 0, 1)})`;
      if (y > 240 && y > lastY.current + 4) setNavHidden(true);
      else if (y < lastY.current - 4 || y <= 240) setNavHidden(false);
      lastY.current = y;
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

  /* highlight the nav link of the section in view */
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActiveId(e.target.id);
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    NAV.forEach(([, id]) => {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    });
    return () => io.disconnect();
  }, []);

  /* hero: dotted grid lights up around the pointer */
  const onHeroMove = (e) => {
    if (e.pointerType !== "mouse" || !heroRef.current) return;
    const r = heroRef.current.getBoundingClientRect();
    heroRef.current.style.setProperty("--gx", `${e.clientX - r.left}px`);
    heroRef.current.style.setProperty("--gy", `${e.clientY - r.top}px`);
  };

  /* letter: words go dark as you scroll */
  const letterTotal = LETTER.join(" ").split(" ").length;
  usePinnedProgress(letterRef, (p) => {
    const lit = Math.round(clamp(p * 1.12, 0, 1) * letterTotal);
    letterWordRefs.current.forEach((el, i) => {
      if (el) el.classList.toggle("lit", i < lit);
    });
    if (letterRef.current) letterRef.current.classList.toggle("done", p > 0.9);
  });

  /* journey: the line draws itself, items switch on in turn */
  useReadProgress(journeyRef, (p) => {
    if (railRef.current) railRef.current.style.transform = `scaleY(${p.toFixed(3)})`;
    setJActive(Math.min(JOURNEY.length, Math.floor(p * (JOURNEY.length + 1.2))));
  });

  const go = (id) => {
    setMenu(false);
    window.setTimeout(() => goTo(id), menu ? 320 : 0);
  };

  let wi = 0;

  return (
    <div className={`vk${intro ? " vk--intro" : ""}`}>
      {intro && <Intro onDone={() => setIntro(false)} />}
      <Cursor />

      <div className="vk-progress" aria-hidden="true">
        <span ref={barRef} />
      </div>

      {/* ---------- NAV ---------- */}
      <nav className={`vk-nav${navHidden && !menu ? " hidden" : ""}`}>
        <div className="vk-wrap vk-nav-in">
          <a
            href="#top"
            className="vk-mark"
            onClick={(e) => {
              e.preventDefault();
              setMenu(false);
              window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" });
            }}
          >
            vknow<span className="vk-dot" />
          </a>

          <div className="vk-nav-links">
            {NAV.map(([label, id]) => (
              <button key={id} type="button" className={activeId === id ? "on" : ""} onClick={() => go(id)}>
                {label}
              </button>
            ))}
          </div>

          <div className="vk-nav-actions">
            <button type="button" className="vk-btn vk-btn--ink vk-btn--sm" onClick={onSignIn} disabled={busy}>
              <span className="vk-btn-label">Sign in</span>
            </button>
            <button
              type="button"
              className={`vk-burger${menu ? " active" : ""}`}
              aria-label="Menu"
              aria-expanded={menu}
              onClick={() => setMenu((v) => !v)}
            >
              <span />
              <span />
            </button>
          </div>
        </div>
      </nav>

      {/* ---------- MOBILE MENU ---------- */}
      <div className={`vk-menu${menu ? " open" : ""}`} aria-hidden={!menu}>
        <div className="vk-menu-links">
          {NAV.map(([label, id], i) => (
            <button key={id} type="button" tabIndex={menu ? 0 : -1} style={{ "--i": i }} onClick={() => go(id)}>
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="vk-btn vk-btn--light vk-btn--big vk-btn--full"
          tabIndex={menu ? 0 : -1}
          disabled={busy}
          aria-label="Continue with Google"
          onClick={() => {
            setMenu(false);
            onSignIn();
          }}
        >
          <span className="vk-btn-label">Continue with</span>
          <GoogleG />
        </button>
        <p className="vk-menu-kn" lang="kn">
          ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.
        </p>
      </div>

      {/* ---------- HERO ---------- */}
      <header className="vk-hero" id="top" ref={heroRef} onPointerMove={onHeroMove}>
        <div className="vk-grid" aria-hidden="true" />
        <div className="vk-wrap vk-hero-in">
          <p className="vk-hello vk-fade" style={{ "--d": "0ms" }} data-play={ready}>
            <span lang="kn">ನಮಸ್ಕಾರ</span> By Karnataka students, for Karnataka students
          </p>

          <h1 className="vk-title" aria-label="Turning KCET Confusion into Campus Confidence.">
            <Scramble text="Turning KCET Confusion into Campus Confidence." play={ready} />
          </h1>

          <p className="vk-sub vk-fade" style={{ "--d": "0ms" }} data-play={ready}>
            VKnow Mentors is a complete KCET guidance platform with rank prediction, marks analysis, option entry and
            scholarships, built by two students who lived through the same confusion.
          </p>

          <div className="vk-cta-row vk-fade" style={{ "--d": "120ms" }} data-play={ready}>
            <SignInButton onSignIn={onSignIn} busy={busy} big />
          </div>
          <p className="vk-fine vk-fade" style={{ "--d": "200ms" }} data-play={ready}>
            Sign in with Google. No password needed.
          </p>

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

          <ul className="vk-hero-stats vk-fade" style={{ "--d": "300ms" }} data-play={ready}>
            <li>
              <b>
                <CountUp to={135000} suffix="+" duration={2400} />
              </b>
              <span>student records</span>
            </li>
            <li>
              <b>
                <CountUp to={100} suffix="+" />
              </b>
              <span>samples checked</span>
            </li>
            <li>
              <b>₹99</b>
              <span>one-time, no ads</span>
            </li>
          </ul>
        </div>
      </header>

      {/* ---------- TICKER ---------- */}
      <div className="vk-ticker" aria-hidden="true">
        <div className="vk-ticker-track">
          {[...TICKER, ...TICKER].map((t, i) => (
            <span key={i}>
              {t}
              <i />
            </span>
          ))}
        </div>
      </div>

      {/* ---------- ABOUT ---------- */}
      <section id="about" className="vk-sec vk-wrap">
        <div className="vk-about">
          <Reveal className="vk-about-l">
            <p className="vk-label">About VKnow Mentors</p>
            <Split text="A student-led startup, built from real KCET confusion." className="vk-h2" />
          </Reveal>
          <div className="vk-about-r">
            <Reveal>
              <p>
                VKnow Mentors is a student-led startup founded by two PU students who personally experienced the
                difficulties, confusion and uncertainty surrounding KCET admissions.
              </p>
            </Reveal>
            <Reveal delay={80}>
              <p>
                We understand how stressful choosing colleges, predicting ranks, understanding cutoffs and completing option
                entry can be. That’s why we decided to build something that could make this entire process easier, clearer
                and more reliable for Karnataka students.
              </p>
            </Reveal>
            <Reveal delay={160}>
              <p className="vk-about-big">
                A complete KCET guidance platform, designed to help students make informed decisions about their future.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- PLATFORM (stacking panels) ---------- */}
      <section id="features" className="vk-feat">
        <div className="vk-wrap">
          <Reveal className="vk-feat-head">
            <p className="vk-label vk-label--light">The platform</p>
            <Split text="Four tools. One honest place to start." className="vk-h2 vk-h2--light" />
          </Reveal>
          <div className="vk-stack">
            {TOOLS.map((t, i) => (
              <Panel key={t.id} tool={t} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* ---------- MENTOR ---------- */}
      <section id="mentor" className="vk-mentor">
        <span className="vk-mentor-wm" lang="kn" aria-hidden="true">
          ಮಾರ್ಗದರ್ಶಕ
        </span>
        <div className="vk-wrap vk-mentor-in">
          <Reveal className="vk-mentor-copy">
            <p className="vk-label">Personal guidance from a real mentor</p>
            <Split text="Beyond predictions, a human who has been through it." className="vk-h2" />
            <p>
              Beyond automated predictions, we also provide human-assisted option-entry guidance. Your guidance is supported
              by Jayanth D.N., a KCET student who secured approximately 6,000 rank and understands the admission process
              through personal experience.
            </p>
            <p>
              The objective is simple: help you prepare your options with clarity, confidence and a better understanding of
              the available choices.
            </p>
          </Reveal>
          <Reveal className="vk-mentor-stat" delay={150}>
            <span className="vk-mentor-num">
              ~<CountUp to={6000} duration={2200} />
            </span>
            <span className="vk-mentor-lbl">KCET rank secured by our mentor</span>
          </Reveal>
        </div>
      </section>

      {/* ---------- WHY ---------- */}
      <section id="why" className="vk-sec vk-wrap">
        <Reveal className="vk-why-head">
          <p className="vk-label">Why VKnow Mentors?</p>
          <Split text="We’ve used the other KCET sites. We wanted to build something different." className="vk-h2" />
        </Reveal>
        <div className="vk-why-grid">
          {WHY.map(([t, d], i) => (
            <Reveal key={t} className="vk-why" delay={i * 100}>
              <h3>{t}</h3>
              <p>{d}</p>
            </Reveal>
          ))}
        </div>
        <Reveal>
          <p className="vk-why-note">
            We don’t promise admission or guaranteed results. Instead, we want to give students better information to make
            their own decisions.
          </p>
        </Reveal>
      </section>

      {/* ---------- NO ADS ---------- */}
      <section className="vk-promise">
        <h2 className="vk-promise-big" aria-label="No ads. Just student support.">
          <span aria-hidden="true">No ads.</span>
          <span aria-hidden="true">Just student support.</span>
        </h2>
        <div className="vk-wrap vk-promise-in">
          <div className="vk-promise-text">
            <Reveal>
              <p>
                We don’t want this platform to become another website filled with advertisements. Our focus is on providing
                useful information, practical tools and genuine student support.
              </p>
            </Reveal>
            <Reveal delay={100}>
              <p>
                We understand that maintaining a platform like this requires continuous work. It uses Node.js, APIs, cloud
                infrastructure and AI-powered services, and maintaining servers, cloud infrastructure, data management and AI
                services involves ongoing costs.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- PRICING ---------- */}
      <section id="pricing" className="vk-sec vk-wrap">
        <div className="vk-cols">
          <Reveal className="vk-cols-head">
            <p className="vk-label">Simple and transparent pricing</p>
            <Split text="Build your plan. See exactly what you pay." className="vk-h2" />
            <p className="vk-lead">
              We want to keep our services affordable and accessible. Our aim is to keep the platform running while making
              its services affordable for students.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <PricingBuilder onSignIn={onSignIn} busy={busy} />
          </Reveal>
        </div>
      </section>

      {/* ---------- JOURNEY ---------- */}
      <section id="journey" className="vk-journey" ref={journeyRef}>
        <div className="vk-wrap vk-journey-in">
          <Reveal className="vk-journey-head">
            <p className="vk-label vk-label--light">Our journey</p>
            <Split text="Six months. Real challenges. One purpose." className="vk-h2 vk-h2--light" />
            <p className="vk-journey-text">
              There have been challenges with development, data collection, infrastructure and implementation. But we
              continued because we know how confusing this journey can be for a student.
            </p>
          </Reveal>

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
            <div className={`vk-jn-item vk-jn-end${jActive >= JOURNEY.length ? " on" : ""}`}>
              <span className="vk-jn-dot" aria-hidden="true" />
              <h3>One purpose</h3>
              <p>Make the KCET admission journey easier for the next generation of students.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- LETTER ---------- */}
      <section className="vk-letter" ref={letterRef}>
        <div className="vk-letter-sticky vk-wrap">
          <p className="vk-label">A message to every student</p>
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
          <p className="vk-letter-sign">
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
        <Reveal className="vk-team-head">
          <p className="vk-label">Built by students, for students</p>
          <Split text="VKnow Mentors isn’t a large corporate project." className="vk-h2" />
          <p className="vk-lead">
            It’s a student-led initiative built by people who have experienced the same KCET difficulties as the students
            we want to help.
          </p>
        </Reveal>

        <div className="vk-people">
          <Reveal className="vk-person" data-cursor>
            <span className="vk-person-l" aria-hidden="true">
              S
            </span>
            <h3>G S Samartha</h3>
            <p className="vk-person-role">Full Stack Developer</p>
            <p>Computer Science student, Bengaluru.</p>
          </Reveal>

          <Reveal className="vk-person" delay={140} data-cursor>
            <span className="vk-person-l" aria-hidden="true">
              J
            </span>
            <h3>Jayanth D.N.</h3>
            <p className="vk-person-role">Developer &amp; KCET Mentor</p>
            <p>Computer Science student, Bengaluru. Secured approximately 6,000 rank in KCET.</p>
          </Reveal>
        </div>

        <Reveal>
          <p className="vk-team-note">
            VKnow Mentors is built by G S Samartha, handling full-stack development, and Jayanth D.N., contributing to
            development and sharing his KCET experience through student mentorship.
          </p>
        </Reveal>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="vk-sec vk-sec--alt">
        <div className="vk-wrap vk-cols">
          <Reveal className="vk-cols-head">
            <p className="vk-label">Straight answers</p>
            <Split text="What we promise, and what we don’t." className="vk-h2" />
            <p className="vk-lead">
              We cannot promise a perfect result, but our goal is to make the process easier to understand.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <Faq />
          </Reveal>
        </div>
      </section>

      {/* ---------- FINAL CTA ---------- */}
      <section className="vk-final-sec">
        <div className="vk-wrap">
          <div className="vk-final">
            <Split text="Ready to plan your college?" className="vk-final-title" />
            <p className="vk-final-kn" lang="kn">
              ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.
            </p>
            <Reveal delay={120}>
              <SignInButton onSignIn={onSignIn} busy={busy} tone="light" big />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- FOOTER ---------- */}
      <footer className="vk-foot">
        <div className="vk-wrap">
          <div className="vk-foot-grid">
            <div>
              <div className="vk-mark vk-mark--lg">
                vknow<span className="vk-dot" />
              </div>
              <p>Turning KCET Confusion into Campus Confidence.</p>
              <p className="vk-foot-kn" lang="kn">
                ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.
              </p>
            </div>
            <div className="vk-foot-col">
              <h4>Explore</h4>
              <button type="button" onClick={() => goTo("about")}>
                About
              </button>
              <button type="button" onClick={() => goTo("features")}>
                Platform
              </button>
              <button type="button" onClick={() => goTo("mentor")}>
                Mentor
              </button>
              <button type="button" onClick={() => goTo("why")}>
                Why VKnow
              </button>
            </div>
            <div className="vk-foot-col">
              <h4>More</h4>
              <button type="button" onClick={() => goTo("pricing")}>
                Pricing
              </button>
              <button type="button" onClick={() => goTo("journey")}>
                Our journey
              </button>
              <button type="button" onClick={() => goTo("faq")}>
                Straight answers
              </button>
              <button type="button" onClick={() => goTo("team")}>
                The team
              </button>
            </div>
            <div className="vk-foot-col">
              <h4>Our promise</h4>
              <p>No ads. Just student support.</p>
              <p>No unnecessary subscriptions or hidden charges.</p>
              <p>No promise of admission, just better information.</p>
            </div>
          </div>
        </div>

        <div className="vk-giant" aria-hidden="true">
          <span>VKNOW</span>
        </div>

        <div className="vk-wrap vk-foot-bar">
          <p>© {new Date().getFullYear()} VKnow Mentors. By Karnataka students, for Karnataka students.</p>
          <p>
            Designed and Developed by <strong>Jayanth Dn</strong> and <strong>Samartha Gs</strong>
          </p>
          <p>
            Heartfully developed in Bengaluru <span className="vk-heart" aria-hidden="true">♥</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
