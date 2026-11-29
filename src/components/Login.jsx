import { useEffect, useRef, useState } from "react";
import "../welcome.css";
import { isConfigured, configFailed } from "../supabase";

/* If you move this into Next.js (App Router), add "use client" as the very first line. */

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

/* progress (0..1) through a tall pinned element */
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

function Headline({ lines, start = 200, step = 80 }) {
  let i = 0;
  return lines.map((line, li) => (
    <span className="vk-line" key={li}>
      {line.split(" ").map((word) => {
        const d = start + i * step;
        i += 1;
        return (
          <span key={`${li}-${i}`}>
            <span className="vk-w">
              <span style={{ "--d": `${d}ms` }}>{word}</span>
            </span>{" "}
          </span>
        );
      })}
    </span>
  ));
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

/* card that tilts toward the pointer and carries a lime spotlight */
function Tilt({ className = "", delay = 0, children }) {
  const ref = useRef(null);
  const move = (e) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${(-py * 6).toFixed(2)}deg) rotateY(${(px * 8).toFixed(2)}deg) translateY(-4px)`;
    ref.current.style.setProperty("--mx", `${e.clientX - r.left}px`);
    ref.current.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  const leave = () => {
    if (ref.current) ref.current.style.transform = "";
  };
  return (
    <Reveal className="vk-tilt-wrap" delay={delay}>
      <div ref={ref} className={`vk-tilt ${className}`} onPointerMove={move} onPointerLeave={leave}>
        {children}
      </div>
    </Reveal>
  );
}

/* ============ content ============ */
const NAV = [
  ["Features", "features"],
  ["Data", "data"],
  ["Mentor", "mentor"],
  ["Pricing", "pricing"],
  ["FAQ", "faq"],
  ["Team", "team"],
];

const CHIPS = [
  { t: "Rank prediction", c: "a", k: 1.2 },
  { t: "Marks", c: "b", k: 0.7 },
  { t: "Cutoffs", c: "c", k: 1.5 },
  { t: "Option entry", c: "d", k: 0.9 },
  { t: "Scholarships", c: "e", k: 1.1 },
];

const MANIFESTO =
  "We know the uncertainty that comes with KCET. The marks, the ranks, the cutoffs, the counselling rounds and the endless questions about which college to choose. We've been through this journey too.";
const MAN_WORDS = MANIFESTO.split(" ");

const ICONS = {
  rank: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 20V11M10 20V4M16 20v-7M22 20H2" />
    </svg>
  ),
  marks: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6" />
      <path d="m9 15 2 2 4-4" />
    </svg>
  ),
  option: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
    </svg>
  ),
  scholar: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 9l10-5 10 5-10 5z" />
      <path d="M6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" />
    </svg>
  ),
};

const FEATURES = [
  {
    icon: "rank",
    tag: "Rank prediction",
    title: "KCET Rank Prediction",
    text: "Built on historical student data from official KEA-published information, cross-checked against more than 100 real samples. You get a realistic range, not an unsupported guess.",
  },
  {
    icon: "marks",
    tag: "Marks prediction",
    title: "KCET Marks Prediction",
    text: "Upload your Physics, Chemistry and Maths papers, or enter your answers by hand. When KEA releases the official key, we match your options and calculate your marks.",
  },
  {
    icon: "option",
    tag: "Option entry",
    title: "KCET Option Entry",
    text: "Enter your KCET number, marks or rank, category and quota. We read the KEA cutoffs and show suitable colleges and branches across every counselling round.",
  },
  {
    icon: "scholar",
    tag: "Scholarships",
    title: "Scholarships",
    text: "A dedicated section that helps you find scholarships to support your education. An independent initiative by VKnow Mentors.",
  },
];

const FAQ = [
  [
    "Do you guarantee a rank or admission?",
    "No. We don't promise admission or guaranteed results. Predictions are estimates based on historical data, and actual ranks may vary. Our goal is to give you better information to make your own decisions.",
  ],
  [
    "Where does your data come from?",
    "Our dataset is collected from official KEA-published information and cross-checked against more than 100 real data samples, with 135,000+ student records behind it.",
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

/* ============ pieces ============ */
function SignInButton({ onSignIn, busy, tone = "black", big = false }) {
  return (
    <Magnetic className={`vk-btn vk-btn--${tone}${big ? " vk-btn--big" : ""}`} onClick={onSignIn} disabled={busy}>
      {busy && <span className="vk-spin" aria-hidden="true" />}
      <span className="vk-btn-label">{busy ? "Redirecting to Google" : "Continue with Google"}</span>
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
          <span className="vk-build-desc">One-time. Rank and marks analysis included.</span>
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
          <span className="vk-build-desc">Personal guidance and direct communication with our mentor.</span>
        </span>
        <span className="vk-build-price">+₹100</span>
      </button>

      <div className="vk-build-total">
        <span>Total</span>
        <Roll value={total} prefix="₹" className="vk-big vk-big--total" />
      </div>

      <SignInButton onSignIn={onSignIn} busy={busy} tone="neon" />
      <p className="vk-fine vk-center">No subscriptions. No hidden charges.</p>
    </div>
  );
}

/* ============ page ============ */
export default function Login({ onSignIn, busy, error }) {
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showFloat, setShowFloat] = useState(false);
  const [activeId, setActiveId] = useState("");
  const [langIdx, setLangIdx] = useState(0);
  const [finalRef, finalVisible] = useInView(0.2, false);

  const heroRef = useRef(null);
  const barRef = useRef(null);
  const manRef = useRef(null);
  const manWordRefs = useRef([]);

  /* short branded loader, always clears itself */
  useEffect(() => {
    const t = window.setTimeout(() => setLoading(false), reduced() ? 0 : 1000);
    return () => window.clearTimeout(t);
  }, []);

  /* lock page scroll while loader or mobile menu is up */
  useEffect(() => {
    const lock = loading || menu;
    const prev = document.body.style.overflow;
    if (lock) document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [loading, menu]);

  /* progress bar, sticky nav shadow, floating CTA */
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? window.scrollY / max : 0;
      if (barRef.current) barRef.current.style.transform = `scaleX(${clamp(p, 0, 1)})`;
      setScrolled(window.scrollY > 8);
      setShowFloat(window.scrollY > window.innerHeight * 0.9);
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

  /* hero wordmark flips between English and Kannada */
  useEffect(() => {
    if (reduced()) return undefined;
    const t = window.setInterval(() => setLangIdx((v) => (v + 1) % 2), 3200);
    return () => window.clearInterval(t);
  }, []);

  /* hero parallax for the floating chips */
  const onHeroMove = (e) => {
    if (e.pointerType !== "mouse" || !heroRef.current) return;
    const r = heroRef.current.getBoundingClientRect();
    heroRef.current.style.setProperty("--px", (((e.clientX - r.left) / r.width - 0.5) * 2).toFixed(3));
    heroRef.current.style.setProperty("--py", (((e.clientY - r.top) / r.height - 0.5) * 2).toFixed(3));
  };

  /* manifesto words darken as you scroll */
  useScrollProgress(manRef, (p) => {
    const lit = Math.round(clamp(p * 1.15, 0, 1) * MAN_WORDS.length);
    manWordRefs.current.forEach((el, i) => {
      if (el) el.classList.toggle("lit", i < lit);
    });
  });

  const go = (id) => {
    setMenu(false);
    window.setTimeout(() => goTo(id), menu ? 260 : 0);
  };

  const floatVisible = showFloat && !finalVisible && !menu && !loading;

  return (
    <div className="vk">
      {/* ---------- LOADER ---------- */}
      <div className={`vk-loader${loading ? "" : " hide"}`} aria-hidden={!loading}>
        <div className="vk-loader-logo">vknow</div>
        <div className="vk-loader-bar">
          <div />
        </div>
      </div>

      <div className="vk-progress" aria-hidden="true">
        <span ref={barRef} />
      </div>

      {/* ---------- NAV ---------- */}
      <nav className={`vk-nav${scrolled ? " scrolled" : ""}`}>
        <div className="vk-wrap vk-nav-in">
          <a
            href="#top"
            className="vk-mark"
            onClick={(e) => {
              e.preventDefault();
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
            <button type="button" className="vk-btn vk-btn--black vk-btn--sm" onClick={onSignIn} disabled={busy}>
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
              <span />
            </button>
          </div>
        </div>
      </nav>

      <div className={`vk-scrim${menu ? " open" : ""}`} onClick={() => setMenu(false)} />
      <aside className={`vk-drawer${menu ? " open" : ""}`} aria-hidden={!menu}>
        {NAV.map(([label, id]) => (
          <button key={id} type="button" tabIndex={menu ? 0 : -1} onClick={() => go(id)}>
            {label}
          </button>
        ))}
        <button
          type="button"
          className="vk-btn vk-btn--neon vk-btn--full"
          tabIndex={menu ? 0 : -1}
          onClick={() => {
            setMenu(false);
            onSignIn();
          }}
          disabled={busy}
        >
          <span className="vk-btn-label">Continue with Google</span>
        </button>
      </aside>

      {/* ---------- HERO ---------- */}
      <header className="vk-hero" id="top" ref={heroRef} onPointerMove={onHeroMove}>
        <div className="vk-blob" aria-hidden="true" />
        <div className="vk-wrap vk-hero-grid">
          <div className="vk-hero-copy">
            <div className="vk-eyebrow vk-fade" style={{ "--d": "80ms" }}>
              <span lang="kn">ನಮಸ್ಕಾರ</span> By Karnataka students
            </div>

            <h1 className="vk-title" aria-label="Turning KCET confusion into campus confidence.">
              <span aria-hidden="true">
                <Headline lines={["Turning KCET", "confusion into", "campus confidence."]} />
              </span>
            </h1>

            <p className="vk-sub vk-fade" style={{ "--d": "800ms" }}>
              A complete KCET guidance platform with rank prediction, marks analysis, option entry and scholarships. Built by
              two students who went through the same process and made it simpler for you.
            </p>

            <div className="vk-cta-row vk-fade" style={{ "--d": "950ms" }}>
              <SignInButton onSignIn={onSignIn} busy={busy} big />
              <button type="button" className="vk-btn vk-btn--outline" onClick={() => goTo("pricing")}>
                <span className="vk-btn-label">See pricing</span>
              </button>
            </div>
            <p className="vk-fine vk-fade" style={{ "--d": "1050ms" }}>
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
          </div>

          <div className="vk-hero-art" aria-hidden="true">
            {CHIPS.map((c) => (
              <span key={c.t} className={`vk-chip vk-chip--${c.c}`} style={{ "--k": c.k }}>
                {c.t}
              </span>
            ))}
            <div className="vk-wordmark" key={langIdx} lang={langIdx ? "kn" : "en"}>
              {langIdx ? "ವಿನೋ" : "VKNOW"}
            </div>
            <div className="vk-art-count">
              <b>
                <CountUp to={135000} suffix="+" duration={2400} />
              </b>
              <span>student records</span>
            </div>
          </div>
        </div>
      </header>

      {/* ---------- MANIFESTO ---------- */}
      <section className="vk-man" ref={manRef}>
        <div className="vk-man-sticky vk-wrap">
          <span className="vk-kicker">Why we built this</span>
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

      {/* ---------- FEATURES ---------- */}
      <section id="features" className="vk-sec">
        <div className="vk-wrap">
          <Reveal className="vk-head">
            <span className="vk-kicker">What you get</span>
            <Split text="Everything for your KCET journey." className="vk-h2" />
            <p className="vk-lead">Four tools, one sign in. Everything is built around the real KEA process.</p>
          </Reveal>

          <div className="vk-feat-grid">
            {FEATURES.map((f, i) => (
              <Tilt key={f.title} className="vk-feat" delay={i * 90}>
                <span className="vk-tag">{f.tag}</span>
                <div className="vk-feat-icon">{ICONS[f.icon]}</div>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
              </Tilt>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- DATA (counts only) ---------- */}
      <section id="data" className="vk-sec vk-sec--alt">
        <div className="vk-wrap">
          <Reveal className="vk-head">
            <span className="vk-kicker">Real student data</span>
            <Split text="Predictions backed by real numbers." className="vk-h2" />
          </Reveal>

          <div className="vk-stats">
            <Reveal className="vk-stat vk-stat--main">
              <span className="vk-stat-num">
                <CountUp to={135000} suffix="+" duration={2200} />
              </span>
              <span className="vk-stat-lbl">student records behind every estimate</span>
            </Reveal>
            <Reveal className="vk-stat" delay={100}>
              <span className="vk-stat-num">
                <CountUp to={100} suffix="+" />
              </span>
              <span className="vk-stat-lbl">real samples cross-checked</span>
            </Reveal>
            <Reveal className="vk-stat" delay={200}>
              <span className="vk-stat-num">
                <CountUp to={99} prefix="₹" />
              </span>
              <span className="vk-stat-lbl">one-time, no subscription</span>
            </Reveal>
          </div>

          <p className="vk-fine vk-note">
            Collected from official KEA-published information. Predictions are estimates based on historical data. Actual
            ranks may vary.
          </p>
        </div>
      </section>

      {/* ---------- MENTOR ---------- */}
      <section id="mentor" className="vk-dark">
        <span className="vk-dark-wm" lang="kn" aria-hidden="true">
          ಮಾರ್ಗದರ್ಶಕ
        </span>
        <div className="vk-wrap vk-dark-in">
          <Reveal className="vk-dark-copy">
            <span className="vk-kicker">Personal guidance</span>
            <Split text="Guidance from someone who has been through it." className="vk-h2 vk-h2--light" />
            <p className="vk-dark-text">
              Beyond automated predictions, our human-assisted option entry is supported by Jayanth D.N., a KCET student who
              understands the admission process first-hand.
            </p>
          </Reveal>
          <Reveal className="vk-dark-stat" delay={150}>
            <span className="vk-dark-num">
              ~<CountUp to={6000} duration={2200} />
            </span>
            <span className="vk-dark-lbl">KCET rank secured by our mentor</span>
          </Reveal>
        </div>
      </section>

      {/* ---------- PRICING ---------- */}
      <section id="pricing" className="vk-sec">
        <div className="vk-wrap vk-cols">
          <Reveal className="vk-head">
            <span className="vk-kicker">Simple pricing</span>
            <Split text="Build your plan. See exactly what you pay." className="vk-h2" />
            <p className="vk-lead">
              We don't run ads. The charge only covers servers, cloud infrastructure, data and AI services.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <PricingBuilder onSignIn={onSignIn} busy={busy} />
          </Reveal>
        </div>
      </section>

      {/* ---------- FAQ ---------- */}
      <section id="faq" className="vk-sec vk-sec--alt">
        <div className="vk-wrap vk-cols">
          <Reveal className="vk-head">
            <span className="vk-kicker">Straight answers</span>
            <Split text="What we promise, and what we don't." className="vk-h2" />
            <p className="vk-lead">
              We can't promise a perfect result. We can promise to make the process easier to understand.
            </p>
          </Reveal>
          <Reveal delay={120}>
            <Faq />
          </Reveal>
        </div>
      </section>

      {/* ---------- TEAM ---------- */}
      <section id="team" className="vk-sec">
        <div className="vk-wrap">
          <Reveal className="vk-head">
            <span className="vk-kicker">Built by students, for students</span>
            <Split text="Two students. Six months. One goal." className="vk-h2" />
          </Reveal>
          <div className="vk-people">
            <Tilt className="vk-person">
              <span className="vk-avatar">S</span>
              <h3>G S Samartha</h3>
              <span className="vk-tag">Developer</span>
              <p>Computer Science student, Bengaluru</p>
            </Tilt>
            <Tilt className="vk-person" delay={120}>
              <span className="vk-avatar">J</span>
              <h3>Jayanth D.N.</h3>
              <span className="vk-tag">Developer and KCET Mentor</span>
              <p>Computer Science student, Bengaluru</p>
            </Tilt>
          </div>
        </div>
      </section>

      {/* ---------- FINAL CTA ---------- */}
      <section className="vk-final-sec" ref={finalRef}>
        <div className="vk-wrap">
          <div className="vk-final">
            <div className="vk-final-blob" aria-hidden="true" />
            <Split text="Ready to plan your college?" className="vk-final-title" />
            <Reveal delay={120}>
              <SignInButton onSignIn={onSignIn} busy={busy} tone="neon" big />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ---------- FLOATING CTA ---------- */}
      <div className={`vk-float${floatVisible ? " show" : ""}`} aria-hidden={!floatVisible}>
        <button
          type="button"
          className="vk-btn vk-btn--black vk-btn--full"
          onClick={onSignIn}
          disabled={busy}
          tabIndex={floatVisible ? 0 : -1}
        >
          <span className="vk-btn-label">{busy ? "Redirecting to Google" : "Continue with Google"}</span>
        </button>
      </div>

      {/* ---------- FOOTER ---------- */}
      <footer className="vk-foot">
        <div className="vk-wrap">
          <div className="vk-foot-grid">
            <div>
              <div className="vk-mark vk-mark--lg">
                vknow<span className="vk-dot" />
              </div>
              <p>Turning KCET confusion into campus confidence.</p>
              <p className="vk-foot-kn" lang="kn">
                ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.
              </p>
            </div>
            <div className="vk-foot-col">
              <h5>Explore</h5>
              <button type="button" onClick={() => goTo("features")}>
                Features
              </button>
              <button type="button" onClick={() => goTo("data")}>
                Our data
              </button>
              <button type="button" onClick={() => goTo("mentor")}>
                Mentor
              </button>
            </div>
            <div className="vk-foot-col">
              <h5>Platform</h5>
              <button type="button" onClick={() => goTo("pricing")}>
                Pricing
              </button>
              <button type="button" onClick={() => goTo("faq")}>
                Straight answers
              </button>
              <button type="button" onClick={() => goTo("team")}>
                The developers
              </button>
            </div>
            <div className="vk-foot-col">
              <h5>Our promise</h5>
              <p>No ads. Just student support.</p>
              <p>No subscriptions or hidden charges.</p>
              <p>No promise of admission, just better information.</p>
            </div>
          </div>

          <div className="vk-foot-bar">
            <p>© {new Date().getFullYear()} VKnow Mentors. All rights reserved.</p>
            <p>
              Designed and Developed by <strong>Jayanth Dn</strong> and <strong>Samartha Gs</strong>
            </p>
            <p>
              Made with <span className="vk-heart" aria-label="love">♥</span> in Bengaluru
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
