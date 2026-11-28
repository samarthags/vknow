import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  FaGoogle,
  FaChartLine,
  FaListOl,
  FaUniversity,
  FaBookOpen,
  FaSignOutAlt,
  FaArrowUp,
  FaArrowDown,
  FaTrashAlt,
  FaPlus,
  FaArrowRight,
  FaHome,
} from "react-icons/fa";
import { supabase, isConfigured, configFailed, watchAuth, signInWithGoogle, signOutUser } from "./supabase";


const RANK_CURVE = [
  [200, 1],
  [190, 50],
  [180, 400],
  [170, 1500],
  [160, 4000],
  [150, 8000],
  [140, 14000],
  [130, 22000],
  [120, 32000],
  [110, 45000],
  [100, 60000],
  [80, 100000],
  [60, 150000],
  [0, 250000],
];

const NAV = [
  { id: "home", label: "Home", icon: FaHome },
  { id: "rank", label: "Rank", icon: FaChartLine },
  { id: "options", label: "Options", icon: FaListOl },
];

const TOOLS = [
  { id: "rank", title: "Rank Predictor", desc: "Enter your marks, get a rank range.", icon: FaChartLine, live: true },
  { id: "options", title: "Option Entry", desc: "Build and reorder your college list.", icon: FaListOl, live: true },
  { id: "college", title: "College Predictor", desc: "See where your rank can take you.", icon: FaUniversity, live: false },
  { id: "guide", title: "Counselling Guide", desc: "Every KEA step, explained simply.", icon: FaBookOpen, live: false },
];

const FEATURES = [
  "Rank prediction",
  "Option entry",
  "Drag-free priority ordering",
  "Synced to your account",
  "College predictor — soon",
  "Counselling guide — soon",
];



const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function profileOf(user) {
  const meta = (user && user.user_metadata) || {};
  const full = meta.full_name || meta.name || "";
  const fallback = user && user.email ? user.email.split("@")[0] : "Student";
  const name = full || fallback;
  return {
    name,
    first: name.split(" ")[0],
    photo: meta.avatar_url || meta.picture || "",
  };
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning,";
  if (h < 17) return "Good afternoon,";
  return "Good evening,";
}

function estimateRank(score) {
  const s = Math.max(0, Math.min(200, score));
  for (let i = 0; i < RANK_CURVE.length - 1; i += 1) {
    const [hiScore, hiRank] = RANK_CURVE[i];
    const [loScore, loRank] = RANK_CURVE[i + 1];
    if (s <= hiScore && s >= loScore) {
      const t = (hiScore - s) / (hiScore - loScore);
      return Math.round(hiRank + t * (loRank - hiRank));
    }
  }
  return 250000;
}

function formatNumber(n) {
  return new Intl.NumberFormat("en-IN").format(Math.round(n));
}


function trackPointer(e) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - r.left}px`);
  el.style.setProperty("--my", `${e.clientY - r.top}px`);
}

function useCountUp(target, duration = 1000, delay = 0) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reducedMotion()) {
      setValue(target);
      return undefined;
    }
    let raf = 0;
    let start = 0;
    const tick = (now) => {
      if (!start) start = now + delay;
      const p = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = 1 - Math.pow(1 - p, 4);
      setValue(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay]);
  return value;
}


function useFlip(listRef, deps) {
  const prev = useRef(new Map());
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) {
      prev.current = new Map();
      return;
    }
    const next = new Map();
    const skip = reducedMotion();
    list.querySelectorAll("[data-flip]").forEach((node) => {
      const id = node.dataset.flip;
      const top = node.offsetTop;
      next.set(id, top);
      const old = prev.current.get(id);
      if (!skip && old != null && old !== top && node.animate) {
        node.animate([{ transform: `translateY(${old - top}px)` }, { transform: "translateY(0)" }], {
          duration: 520,
          easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        });
      }
    });
    prev.current = next;
    
  }, deps);
}


function Words({ text, start = 0, step = 70 }) {
  return text.split(" ").map((word, i) => (
    <Fragment key={`${word}-${i}`}>
      <span className="w">
        <span className="w-in" style={{ "--d": `${start + i * step}ms` }}>
          {word}
        </span>
      </span>{" "}
    </Fragment>
  ));
}

function Magnetic({ children, className = "", ...rest }) {
  const ref = useRef(null);
  const onMove = (e) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--tx", `${(e.clientX - r.left - r.width / 2) * 0.16}px`);
    ref.current.style.setProperty("--ty", `${(e.clientY - r.top - r.height / 2) * 0.28}px`);
    trackPointer(e);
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



function Preview() {
  
  const low = useCountUp(1255, 1800, 700);
  const high = useCountUp(1697, 1800, 700);
  const score = useCountUp(170.2, 1800, 700);
  const C = 2 * Math.PI * 34;

  return (
    <div className="preview" aria-hidden="true">
      <div className="pv-card pv-rank">
        <div className="pv-head">
          <span className="pv-pulse" />
          Rank estimate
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
          <div>
            <p className="pv-label">Predicted rank</p>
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

      <div className="pv-card pv-list">
        <div className="pv-head">Your priority list</div>
        {["Computer Science", "Electronics & Comm.", "AI & Machine Learning"].map((course, i) => (
          <div className="pv-row" style={{ "--d": `${1300 + i * 170}ms` }} key={course}>
            <span className="pv-idx">{i + 1}</span>
            <span className="pv-lines">
              <span className="pv-skel" />
              <span className="pv-course">{course}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Login({ onSignIn, busy, error }) {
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
        <span className="chip">
          <span className="chip-live" />
          For Karnataka CET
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
            <span className="line line-serif">
              <Words text="Plan your college." start={420} />
            </span>
          </h1>
          <p className="hero-sub fade" style={{ "--d": "780ms" }}>
            Turn your KCET and PUC marks into a rank estimate, then build and order your option entry list. One calm
            place, no spreadsheets.
          </p>

          <div className="cta fade" style={{ "--d": "940ms" }}>
            <Magnetic className="login-btn" onClick={onSignIn} disabled={busy}>
              <span className="login-btn-g">
                {busy ? <span className="spinner spinner-sm" /> : <FaGoogle aria-hidden="true" />}
              </span>
              <span className="login-btn-text">{busy ? "Redirecting…" : "Continue with Google"}</span>
              <FaArrowRight className="nudge" aria-hidden="true" />
            </Magnetic>
            <p className="fine">Free to use · Your list stays synced to your account</p>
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
        <nav className="login-links" aria-label="Legal">
          <a href="/privacy">Privacy</a>
          <a href="/terms">Terms</a>
        </nav>
      </footer>
    </main>
  );
}



function Header({ user, view, setView, onSignOut }) {
  const profile = profileOf(user);
  const index = Math.max(0, NAV.findIndex((n) => n.id === view));
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header className={scrolled ? "header scrolled" : "header"}>
        <div className="container header-inner">
          <button type="button" className="wordmark" onClick={() => setView("home")} aria-label="Home">
            vknow<span className="wordmark-dot" />
          </button>

          <nav className="pill" aria-label="Primary" style={{ "--i": index }}>
            <span className="pill-ind" aria-hidden="true" />
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={view === item.id ? "pill-btn active" : "pill-btn"}
                aria-current={view === item.id ? "page" : undefined}
                onClick={() => setView(item.id)}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="header-right">
            {profile.photo ? (
              <img src={profile.photo} alt="" className="avatar" referrerPolicy="no-referrer" />
            ) : (
              <span className="avatar avatar-fallback">{profile.name.charAt(0).toUpperCase()}</span>
            )}
            <button type="button" className="round-btn" onClick={onSignOut} aria-label="Sign out" title="Sign out">
              <FaSignOutAlt />
            </button>
          </div>
        </div>
      </header>

      <nav className="tabbar" aria-label="Mobile" style={{ "--i": index }}>
        <span className="tab-ind" aria-hidden="true" />
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={view === item.id ? "tab active" : "tab"}
              aria-current={view === item.id ? "page" : undefined}
              onClick={() => setView(item.id)}
            >
              <Icon aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

function Home({ user, setView }) {
  const profile = profileOf(user);

  return (
    <div className="container home">
      <section className="greet">
        <h1 className="greet-title">
          <span className="line">
            <Words text={greeting()} start={0} />
          </span>
          <span className="line line-serif">
            <Words text={`${profile.first}.`} start={200} />
          </span>
        </h1>
        <p className="greet-sub fade" style={{ "--d": "420ms" }}>
          Pick up where you left off.
        </p>
      </section>

      <div className="tools">
        {TOOLS.map((tool, i) => {
          const Icon = tool.icon;
          const style = { "--d": `${480 + i * 90}ms` };
          const inner = (
            <>
              <span className="tool-top">
                <span className="tool-icon">
                  <Icon aria-hidden="true" />
                </span>
                {tool.live ? (
                  <span className="tool-go">
                    <FaArrowRight aria-hidden="true" />
                  </span>
                ) : (
                  <span className="soon">Soon</span>
                )}
              </span>
              <span className="tool-text">
                <span className="tool-title">{tool.title}</span>
                <span className="tool-desc">{tool.desc}</span>
              </span>
              <span className="tool-num" aria-hidden="true">
                0{i + 1}
              </span>
            </>
          );
          if (!tool.live) {
            return (
              <div key={tool.id} className="tool tool-soon rise" style={style}>
                {inner}
              </div>
            );
          }
          return (
            <button
              key={tool.id}
              type="button"
              className="tool tool-live rise"
              style={style}
              onPointerMove={trackPointer}
              onClick={() => setView(tool.id)}
            >
              {inner}
            </button>
          );
        })}
      </div>
    </div>
  );
}


function RankResult({ result }) {
  const scoreNum = Number(result.score);
  const score = useCountUp(scoreNum, 1300);
  const low = useCountUp(result.low, 1500, 150);
  const high = useCountUp(result.high, 1500, 150);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const C = 2 * Math.PI * 52;
  const mid = (result.low + result.high) / 2;
  const top = Math.max(0.01, (mid / 250000) * 100);

  return (
    <div className="result">
      <div className="gauge">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="g-track" cx="60" cy="60" r="52" />
          <circle
            className="g-fill"
            cx="60"
            cy="60"
            r="52"
            style={{ strokeDasharray: C, strokeDashoffset: on ? C * (1 - scoreNum / 200) : C }}
          />
        </svg>
        <div className="gauge-c">
          <span className="gauge-num">{score.toFixed(1)}</span>
          <span className="gauge-of">of 200</span>
        </div>
      </div>

      <div className="result-body">
        <p className="label">Estimated rank</p>
        <p className="big">
          {formatNumber(low)}
          <span className="dash">–</span>
          {formatNumber(high)}
        </p>
        <div className="facts">
          <span className="fact">KCET {result.kcet} / 180</span>
          <span className="fact">PUC {result.puc} / 600</span>
          <span className="fact fact-dark">Roughly top {top < 1 ? top.toFixed(2) : top.toFixed(1)}%</span>
        </div>
        <p className="muted">A rough estimate for planning only. Not an official KEA rank.</p>
      </div>
    </div>
  );
}

function RankPredictor() {
  const [kcet, setKcet] = useState("");
  const [puc, setPuc] = useState("");
  const [shown, setShown] = useState(0);
  const resultRef = useRef(null);

  const kcetNum = Number(kcet);
  const pucNum = Number(puc);
  const kcetValid = kcet !== "" && kcetNum >= 0 && kcetNum <= 180;
  const pucValid = puc !== "" && pucNum >= 0 && pucNum <= 600;

  const result = useMemo(() => {
    if (!kcetValid || !pucValid) return null;
    const score = (kcetNum / 180) * 100 + (pucNum / 600) * 100;
    const rank = estimateRank(score);
    return {
      kcet: kcetNum,
      puc: pucNum,
      score: score.toFixed(2),
      low: Math.max(1, Math.round(rank * 0.85)),
      high: Math.round(rank * 1.15),
    };
  }, [kcetValid, pucValid, kcetNum, pucNum]);

  const onSubmit = (e) => {
    e.preventDefault();
    if (!result) return;
    setShown((n) => n + 1);
    if (window.innerWidth < 900 && resultRef.current) {
      requestAnimationFrame(() =>
        resultRef.current.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" })
      );
    }
  };

  return (
    <div className="container page">
      <header className="page-head">
        <p className="eyebrow fade" style={{ "--d": "0ms" }}>
          Tool 01
        </p>
        <h1 className="page-title">
          <Words text="Rank Predictor" start={60} />
        </h1>
        <p className="page-sub fade" style={{ "--d": "260ms" }}>
          Your KCET and PUC marks count 50/50 toward your rank.
        </p>
      </header>

      <div className="split">
        <form className="card rise" style={{ "--d": "200ms" }} onSubmit={onSubmit} noValidate>
          <label className={kcet !== "" && !kcetValid ? "field field-bad" : "field"}>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              max="180"
              step="0.25"
              placeholder=" "
              value={kcet}
              onChange={(e) => setKcet(e.target.value)}
            />
            <span className="float">KCET marks</span>
            <span className="suffix">/ 180</span>
            {kcet !== "" && !kcetValid && <span className="error">Enter a value from 0 to 180</span>}
          </label>

          <label className={puc !== "" && !pucValid ? "field field-bad" : "field"}>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              max="600"
              step="1"
              placeholder=" "
              value={puc}
              onChange={(e) => setPuc(e.target.value)}
            />
            <span className="float">PUC marks (PCM)</span>
            <span className="suffix">/ 600</span>
            {puc !== "" && !pucValid && <span className="error">Enter a value from 0 to 600</span>}
          </label>

          <button type="submit" className="btn btn-dark btn-block" disabled={!result}>
            <span>Predict my rank</span>
            <FaArrowRight className="nudge" aria-hidden="true" />
          </button>
        </form>

        <div ref={resultRef} className="card card-soft rise" style={{ "--d": "300ms" }} aria-live="polite">
          {shown > 0 && result ? (
            <RankResult key={shown} result={result} />
          ) : (
            <div className="empty">
              <span className="empty-icon">
                <FaChartLine aria-hidden="true" />
              </span>
              <p className="empty-title">Your estimate shows up here</p>
              <p className="empty-sub">Fill in both marks and tap Predict.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function OptionEntry({ user }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [college, setCollege] = useState("");
  const [course, setCourse] = useState("");
  const [flash, setFlash] = useState("");
  const [leaving, setLeaving] = useState("");
  const listRef = useRef(null);
  const collegeRef = useRef(null);

  useFlip(listRef, [items]);

  const load = useCallback(async () => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data, error: err } = await supabase
      .from("options")
      .select("id, college, course, position")
      .eq("user_id", user.id)
      .order("position", { ascending: true });
    if (err) {
      setError("Could not load your list.");
    } else {
      setItems(data || []);
      setError("");
    }
    setLoading(false);
  }, [user.id]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (e) => {
    e.preventDefault();
    const c = college.trim();
    const b = course.trim();
    if (!c || !b || !supabase) return;
    setSaving(true);
    setError("");
    const nextPosition = items.length ? Math.max(...items.map((x) => x.position)) + 1 : 1;
    const { data, error: err } = await supabase
      .from("options")
      .insert({ user_id: user.id, college: c, course: b, position: nextPosition })
      .select("id, college, course, position")
      .single();
    if (err) {
      setError("Could not save. Try again.");
    } else {
      setItems((list) => [...list, data]);
      setCollege("");
      setCourse("");
      if (collegeRef.current) collegeRef.current.focus();
    }
    setSaving(false);
  };

  const move = async (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= items.length || !supabase) return;
    const a = items[index];
    const b = items[target];
    const next = [...items];
    next[index] = { ...b, position: a.position };
    next[target] = { ...a, position: b.position };
    setItems(next);
    setFlash(a.id);
    setTimeout(() => setFlash(""), 700);
    setError("");
    const [r1, r2] = await Promise.all([
      supabase.from("options").update({ position: b.position }).eq("id", a.id),
      supabase.from("options").update({ position: a.position }).eq("id", b.id),
    ]);
    if (r1.error || r2.error) {
      setError("Could not save the order.");
      load();
    }
  };

  const remove = (id) => {
    if (!supabase || leaving) return;
    setLeaving(id);
    setTimeout(async () => {
      const previous = items;
      setItems((list) => list.filter((x) => x.id !== id));
      setLeaving("");
      const { error: err } = await supabase.from("options").delete().eq("id", id);
      if (err) {
        setItems(previous);
        setError("Could not remove.");
      }
    }, reducedMotion() ? 0 : 280);
  };

  return (
    <div className="container page">
      <header className="page-head">
        <p className="eyebrow fade" style={{ "--d": "0ms" }}>
          Tool 02
        </p>
        <h1 className="page-title">
          <Words text="Option Entry" start={60} />
        </h1>
        <p className="page-sub fade" style={{ "--d": "260ms" }}>
          Put your dream choices first. Seats are allotted in this order.
        </p>
      </header>

      <div className="split">
        <form className="card rise" style={{ "--d": "200ms" }} onSubmit={add}>
          <label className="field">
            <input
              ref={collegeRef}
              className="input"
              type="text"
              maxLength={200}
              placeholder=" "
              value={college}
              onChange={(e) => setCollege(e.target.value)}
            />
            <span className="float">College</span>
          </label>
          <label className="field">
            <input
              className="input"
              type="text"
              maxLength={200}
              placeholder=" "
              value={course}
              onChange={(e) => setCourse(e.target.value)}
            />
            <span className="float">Course</span>
          </label>
          <button
            type="submit"
            className="btn btn-dark btn-block"
            disabled={!college.trim() || !course.trim() || saving}
          >
            {saving ? <span className="spinner spinner-sm spinner-light" /> : <FaPlus aria-hidden="true" />}
            <span>{saving ? "Saving" : "Add to list"}</span>
          </button>
          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}
        </form>

        <div className="card card-soft rise" style={{ "--d": "300ms" }}>
          <div className="list-head">
            <span className="label">Priority order</span>
            <span className="count" key={items.length}>
              {items.length}
            </span>
          </div>
          {loading ? (
            <div className="skeleton-list" aria-label="Loading">
              {[0, 1, 2].map((n) => (
                <span key={n} className="skeleton" style={{ "--d": `${n * 120}ms` }} />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="empty">
              <span className="empty-icon">
                <FaListOl aria-hidden="true" />
              </span>
              <p className="empty-title">No options yet</p>
              <p className="empty-sub">Add your first college and course to start.</p>
            </div>
          ) : (
            <ol className="list" ref={listRef}>
              {items.map((item, i) => {
                const cls = ["row"];
                if (flash === item.id) cls.push("row-flash");
                if (leaving === item.id) cls.push("row-out");
                return (
                  <li key={item.id} data-flip={item.id} className={cls.join(" ")}>
                    <span className="row-index">{i + 1}</span>
                    <span className="row-body">
                      <span className="row-title">{item.college}</span>
                      <span className="row-sub">{item.course}</span>
                    </span>
                    <span className="row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => move(i, -1)}
                        disabled={i === 0}
                        aria-label={`Move ${item.college} up`}
                      >
                        <FaArrowUp />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => move(i, 1)}
                        disabled={i === items.length - 1}
                        aria-label={`Move ${item.college} down`}
                      >
                        <FaArrowDown />
                      </button>
                      <button
                        type="button"
                        className="icon-btn icon-btn-danger"
                        onClick={() => remove(item.id)}
                        aria-label={`Remove ${item.college}`}
                      >
                        <FaTrashAlt />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}


export default function Vknow() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState("home");

  useEffect(() => {
    const stop = watchAuth((u) => {
      setUser(u);
      setReady(true);
    });
    const fallback = setTimeout(() => setReady(true), 4000);
    return () => {
      clearTimeout(fallback);
      stop();
    };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);

  const handleSignIn = async () => {
    setError("");
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      if (e && e.message === "not-configured") {
        setError("Sign in is unavailable until Supabase is connected.");
      } else {
        setError("Could not sign in. Try again.");
      }
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setView("home");
  };

  if (!ready) {
    return (
      <div className="splash" role="status" aria-label="Loading">
        <span className="splash-mark">
          vknow<span className="wordmark-dot" />
        </span>
        <span className="splash-bar" />
      </div>
    );
  }

  if (!user) {
    return <Login onSignIn={handleSignIn} busy={busy} error={error} />;
  }

  return (
    <div className="app">
      <Header user={user} view={view} setView={setView} onSignOut={handleSignOut} />
      <main className="main" key={view}>
        {view === "home" && <Home user={user} setView={setView} />}
        {view === "rank" && <RankPredictor />}
        {view === "options" && <OptionEntry user={user} />}
      </main>
    </div>
  );
}
