import { useCallback, useEffect, useMemo, useState } from "react";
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
  { id: "rank", title: "Rank Predictor", icon: FaChartLine, live: true },
  { id: "options", title: "Option Entry", icon: FaListOl, live: true },
  { id: "college", title: "College Predictor", icon: FaUniversity, live: false },
  { id: "guide", title: "Counselling Guide", icon: FaBookOpen, live: false },
];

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

function useCountUp(target, duration = 1000) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

function Login({ onSignIn, busy, error }) {
  return (
    <main className="login">
      <div className="login-grid" aria-hidden="true" />
      <span className="blob blob-a" aria-hidden="true" />
      <span className="blob blob-b" aria-hidden="true" />
      <h1 className="sr">VKnow Mentorsis</h1>
      <div className="login-center">
        <button type="button" className="login-btn" onClick={onSignIn} disabled={busy}>
          <FaGoogle aria-hidden="true" />
          <span>{busy ? "Redirecting" : "Continue with Google"}</span>
        </button>
        {!isConfigured && (
          <p className="notice notice-dark" role="status">
            {configFailed
              ? "Supabase keys look invalid. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
              : "Supabase is not connected. Add the environment keys to enable sign in."}
          </p>
        )}
        {error && (
          <p className="notice notice-dark" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}

function Header({ user, view, setView, onSignOut }) {
  const profile = profileOf(user);
  const index = Math.max(0, NAV.findIndex((n) => n.id === view));

  return (
    <>
      <header className="header">
        <div className="container header-inner">
          <button type="button" className="wordmark" onClick={() => setView("home")} aria-label="Home">
            vknow
          </button>

          <nav className="pill" aria-label="Primary" style={{ "--i": index }}>
            <span className="pill-ind" aria-hidden="true" />
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={view === item.id ? "pill-btn active" : "pill-btn"}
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
            <button type="button" className="round-btn" onClick={onSignOut} aria-label="Sign out">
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
      <section className="panel-hero rise" style={{ "--d": "0ms" }}>
        <div className="hero-grid" aria-hidden="true" />
        <span className="blob blob-c" aria-hidden="true" />
        <div className="hero-body">
          <h1 className="hero-title">
            Hello,
            <br />
            {profile.first}
          </h1>
          <div className="hero-actions">
            <button type="button" className="btn btn-light" onClick={() => setView("rank")}>
              <span>Predict rank</span>
              <FaArrowRight className="nudge" aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setView("options")}>
              <span>Option list</span>
            </button>
          </div>
        </div>
      </section>

      <div className="tools">
        {TOOLS.map((tool, i) => {
          const Icon = tool.icon;
          const style = { "--d": `${120 + i * 90}ms` };
          if (!tool.live) {
            return (
              <div key={tool.id} className="tool tool-soon rise" style={style}>
                <span className="tool-icon">
                  <Icon aria-hidden="true" />
                </span>
                <span className="tool-title">{tool.title}</span>
                <span className="soon">Soon</span>
              </div>
            );
          }
          return (
            <button
              key={tool.id}
              type="button"
              className="tool tool-live rise"
              style={style}
              onClick={() => setView(tool.id)}
            >
              <span className="tool-icon">
                <Icon aria-hidden="true" />
              </span>
              <span className="tool-title">{tool.title}</span>
              <FaArrowRight className="tool-arrow" aria-hidden="true" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RankResult({ result }) {
  const score = useCountUp(Number(result.score));
  const low = useCountUp(result.low);
  const high = useCountUp(result.high);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const mid = (result.low + result.high) / 2;
  const pct = Math.max(3, Math.min(100, (1 - mid / 250000) * 100));

  return (
    <div className="result">
      <p className="label">Score</p>
      <p className="big">
        {score.toFixed(2)}
        <span className="big-unit"> / 200</span>
      </p>
      <div className="bar" aria-hidden="true">
        <span className="bar-fill" style={{ width: on ? `${pct}%` : "0%" }} />
      </div>
      <p className="label">Rank range</p>
      <p className="big">
        {formatNumber(low)} <span className="dash">to</span> {formatNumber(high)}
      </p>
      <p className="muted">Estimate for planning. Not official.</p>
    </div>
  );
}

function RankPredictor() {
  const [kcet, setKcet] = useState("");
  const [puc, setPuc] = useState("");
  const [shown, setShown] = useState(0);

  const kcetNum = Number(kcet);
  const pucNum = Number(puc);
  const kcetValid = kcet !== "" && kcetNum >= 0 && kcetNum <= 180;
  const pucValid = puc !== "" && pucNum >= 0 && pucNum <= 600;

  const result = useMemo(() => {
    if (!kcetValid || !pucValid) return null;
    const score = (kcetNum / 180) * 100 + (pucNum / 600) * 100;
    const rank = estimateRank(score);
    return {
      score: score.toFixed(2),
      low: Math.max(1, Math.round(rank * 0.85)),
      high: Math.round(rank * 1.15),
    };
  }, [kcetValid, pucValid, kcetNum, pucNum]);

  const onSubmit = (e) => {
    e.preventDefault();
    if (result) setShown((n) => n + 1);
  };

  return (
    <div className="container page">
      <h1 className="page-title rise" style={{ "--d": "0ms" }}>
        Rank Predictor
      </h1>

      <div className="split">
        <form className="card rise" style={{ "--d": "80ms" }} onSubmit={onSubmit} noValidate>
          <label className="field">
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
            <span className="float">KCET marks / 180</span>
            {kcet !== "" && !kcetValid && <span className="error">0 to 180 only</span>}
          </label>

          <label className="field">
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
            <span className="float">PUC marks / 600</span>
            {puc !== "" && !pucValid && <span className="error">0 to 600 only</span>}
          </label>

          <button type="submit" className="btn btn-dark btn-block" disabled={!result}>
            <span>Predict</span>
            <FaArrowRight className="nudge" aria-hidden="true" />
          </button>
        </form>

        <div className="card card-soft rise" style={{ "--d": "160ms" }} aria-live="polite">
          {shown > 0 && result ? (
            <RankResult key={shown} result={result} />
          ) : (
            <div className="empty">
              <FaChartLine aria-hidden="true" />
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
    setTimeout(() => setFlash(""), 600);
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
    if (!supabase) return;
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
    }, 260);
  };

  return (
    <div className="container page">
      <h1 className="page-title rise" style={{ "--d": "0ms" }}>
        Option Entry
      </h1>

      <div className="split">
        <form className="card rise" style={{ "--d": "80ms" }} onSubmit={add}>
          <label className="field">
            <input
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
            <FaPlus aria-hidden="true" />
            <span>{saving ? "Saving" : "Add"}</span>
          </button>
          {error && (
            <p className="notice" role="alert">
              {error}
            </p>
          )}
        </form>

        <div className="card card-soft rise" style={{ "--d": "160ms" }}>
          <div className="list-head">
            <span className="label">Priority</span>
            <span className="count">{items.length}</span>
          </div>
          {loading ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : items.length === 0 ? (
            <div className="empty">
              <FaListOl aria-hidden="true" />
            </div>
          ) : (
            <ol className="list">
              {items.map((item, i) => {
                const cls = ["row"];
                if (flash === item.id) cls.push("row-flash");
                if (leaving === item.id) cls.push("row-out");
                return (
                  <li key={item.id} className={cls.join(" ")}>
                    <span className="row-index">{i + 1}</span>
                    <span className="row-body">
                      <span className="row-title">{item.college}</span>
                      <span className="row-sub">{item.course}</span>
                    </span>
                    <span className="row-actions">
                      <button
                        type="button"
                        className="round-btn round-btn-light"
                        onClick={() => move(i, -1)}
                        disabled={i === 0}
                        aria-label="Move up"
                      >
                        <FaArrowUp />
                      </button>
                      <button
                        type="button"
                        className="round-btn round-btn-light"
                        onClick={() => move(i, 1)}
                        disabled={i === items.length - 1}
                        aria-label="Move down"
                      >
                        <FaArrowDown />
                      </button>
                      <button
                        type="button"
                        className="round-btn round-btn-light"
                        onClick={() => remove(item.id)}
                        aria-label="Remove"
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
        <span className="spinner" />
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
