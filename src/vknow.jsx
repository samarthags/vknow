import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaGoogle,
  FaChartLine,
  FaListOl,
  FaUniversity,
  FaBookOpen,
  FaBars,
  FaTimes,
  FaSignOutAlt,
  FaArrowUp,
  FaArrowDown,
  FaTrashAlt,
  FaPlus,
  FaArrowRight,
  FaHome,
} from "react-icons/fa";
import { supabase, isConfigured, watchAuth, signInWithGoogle, signOutUser } from "./supabase";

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
  { id: "rank", label: "Rank Predictor", icon: FaChartLine },
  { id: "options", label: "Option Entry", icon: FaListOl },
];

const FEATURES = [
  {
    id: "rank",
    title: "Rank Predictor",
    text: "Enter your KCET and PUC marks and get an indicative rank range.",
    icon: FaChartLine,
    live: true,
  },
  {
    id: "options",
    title: "Option Entry Helper",
    text: "Build and reorder your college and course priority list.",
    icon: FaListOl,
    live: true,
  },
  {
    id: "college",
    title: "College Predictor",
    text: "See colleges and branches that fit your rank and category.",
    icon: FaUniversity,
    live: false,
  },
  {
    id: "guide",
    title: "Counselling Guide",
    text: "Step by step help through every round of KEA counselling.",
    icon: FaBookOpen,
    live: false,
  },
];

function profileOf(user) {
  const meta = (user && user.user_metadata) || {};
  const full = meta.full_name || meta.name || "";
  return {
    name: full || (user && user.email ? user.email.split("@")[0] : "Student"),
    first: (full || (user && user.email ? user.email.split("@")[0] : "Student")).split(" ")[0],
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
  return new Intl.NumberFormat("en-IN").format(n);
}

function Logo({ inverted }) {
  return (
    <span className={inverted ? "logo logo-inverted" : "logo"}>
      <span className="logo-mark">V</span>
      <span className="logo-text">VKnow</span>
    </span>
  );
}

function Login({ onSignIn, busy, error }) {
  return (
    <main className="login">
      <div className="login-card">
        <Logo />
        <h1 className="login-title">Your KCET journey, in one place</h1>
        <p className="login-sub">
          Predict your rank, plan your options and move through counselling with clarity.
        </p>
        <button type="button" className="btn btn-dark btn-block" onClick={onSignIn} disabled={busy}>
          <FaGoogle aria-hidden="true" />
          <span>{busy ? "Redirecting" : "Continue with Google"}</span>
        </button>
        {!isConfigured && (
          <p className="notice" role="status">
            Supabase is not connected yet. Add your project URL and anon key to the environment to enable
            sign in.
          </p>
        )}
        {error && (
          <p className="notice notice-error" role="alert">
            {error}
          </p>
        )}
        <p className="login-fine">By continuing you agree to use VKnow for planning purposes only.</p>
      </div>
    </main>
  );
}

function Header({ user, view, setView, onSignOut }) {
  const [open, setOpen] = useState(false);
  const profile = profileOf(user);

  const go = (id) => {
    setView(id);
    setOpen(false);
  };

  return (
    <header className="header">
      <div className="container header-inner">
        <button type="button" className="plain" onClick={() => go("home")} aria-label="VKnow home">
          <Logo inverted />
        </button>

        <nav className="nav-desktop" aria-label="Primary">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={view === item.id ? "nav-link active" : "nav-link"}
              onClick={() => go(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="header-right">
          <div className="user">
            {profile.photo ? (
              <img src={profile.photo} alt="" className="avatar" referrerPolicy="no-referrer" />
            ) : (
              <span className="avatar avatar-fallback">{profile.name.charAt(0).toUpperCase()}</span>
            )}
            <span className="user-name">{profile.first}</span>
          </div>
          <button type="button" className="icon-btn nav-desktop" onClick={onSignOut} aria-label="Sign out">
            <FaSignOutAlt />
          </button>
          <button
            type="button"
            className="icon-btn menu-btn"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <FaTimes /> : <FaBars />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="nav-mobile" aria-label="Mobile">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={view === item.id ? "nav-mobile-link active" : "nav-mobile-link"}
                onClick={() => go(item.id)}
              >
                <Icon aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button type="button" className="nav-mobile-link" onClick={onSignOut}>
            <FaSignOutAlt aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </nav>
      )}
    </header>
  );
}

function Home({ user, setView }) {
  const profile = profileOf(user);

  return (
    <>
      <section className="hero">
        <div className="container">
          <p className="eyebrow">Welcome back</p>
          <h1 className="hero-title">Hello, {profile.first}.</h1>
          <p className="hero-sub">Everything you need for KCET counselling, built to stay out of your way.</p>
          <div className="hero-actions">
            <button type="button" className="btn btn-light" onClick={() => setView("rank")}>
              <span>Predict my rank</span>
              <FaArrowRight aria-hidden="true" />
            </button>
            <button type="button" className="btn btn-outline-light" onClick={() => setView("options")}>
              Build option list
            </button>
          </div>
        </div>
      </section>

      <section className="container section">
        <div className="section-head">
          <h2 className="section-title">Tools</h2>
          <p className="section-sub">More tools are on the way.</p>
        </div>
        <div className="grid">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <article key={f.id} className={f.live ? "card" : "card card-soon"}>
                <span className="card-icon">
                  <Icon aria-hidden="true" />
                </span>
                <h3 className="card-title">{f.title}</h3>
                <p className="card-text">{f.text}</p>
                {f.live ? (
                  <button type="button" className="link" onClick={() => setView(f.id)}>
                    <span>Open</span>
                    <FaArrowRight aria-hidden="true" />
                  </button>
                ) : (
                  <span className="badge">Coming soon</span>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </>
  );
}

function RankPredictor() {
  const [kcet, setKcet] = useState("");
  const [puc, setPuc] = useState("");
  const [submitted, setSubmitted] = useState(false);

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
    setSubmitted(true);
  };

  return (
    <section className="container page">
      <div className="page-head">
        <h1 className="page-title">Rank Predictor</h1>
        <p className="page-sub">Combine your KCET and PUC marks for an indicative rank range.</p>
      </div>

      <div className="split">
        <form className="panel" onSubmit={onSubmit} noValidate>
          <label className="field">
            <span className="label">KCET marks (out of 180)</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              max="180"
              step="0.25"
              value={kcet}
              onChange={(e) => {
                setKcet(e.target.value);
                setSubmitted(false);
              }}
              placeholder="e.g. 142"
            />
            {kcet !== "" && !kcetValid && <span className="error">Enter a value between 0 and 180.</span>}
          </label>

          <label className="field">
            <span className="label">PUC marks (out of 600)</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              min="0"
              max="600"
              step="1"
              value={puc}
              onChange={(e) => {
                setPuc(e.target.value);
                setSubmitted(false);
              }}
              placeholder="e.g. 548"
            />
            {puc !== "" && !pucValid && <span className="error">Enter a value between 0 and 600.</span>}
          </label>

          <button type="submit" className="btn btn-dark btn-block" disabled={!result}>
            Predict rank
          </button>
        </form>

        <div className="panel panel-result" aria-live="polite">
          {submitted && result ? (
            <>
              <p className="label">Composite score</p>
              <p className="big">
                {result.score}
                <span className="big-unit"> / 200</span>
              </p>
              <div className="rule" />
              <p className="label">Indicative rank range</p>
              <p className="big">
                {formatNumber(result.low)} - {formatNumber(result.high)}
              </p>
              <p className="muted">
                This is an estimate for planning only. Official ranks are published by the Karnataka
                Examinations Authority.
              </p>
            </>
          ) : (
            <div className="empty">
              <FaChartLine aria-hidden="true" />
              <p>Your result will appear here.</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function OptionEntry({ user }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [college, setCollege] = useState("");
  const [course, setCourse] = useState("");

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
      setError("Could not load your list. Please refresh.");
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
      setError("Could not save this option. Please try again.");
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
    setError("");
    const [r1, r2] = await Promise.all([
      supabase.from("options").update({ position: b.position }).eq("id", a.id),
      supabase.from("options").update({ position: a.position }).eq("id", b.id),
    ]);
    if (r1.error || r2.error) {
      setError("Could not save the new order.");
      load();
    }
  };

  const remove = async (id) => {
    if (!supabase) return;
    const previous = items;
    setItems((list) => list.filter((x) => x.id !== id));
    setError("");
    const { error: err } = await supabase.from("options").delete().eq("id", id);
    if (err) {
      setItems(previous);
      setError("Could not remove this option.");
    }
  };

  return (
    <section className="container page">
      <div className="page-head">
        <h1 className="page-title">Option Entry Helper</h1>
        <p className="page-sub">List your choices in priority order. Your list is saved to your account.</p>
      </div>

      <div className="split">
        <form className="panel" onSubmit={add}>
          <label className="field">
            <span className="label">College</span>
            <input
              className="input"
              type="text"
              maxLength={200}
              value={college}
              onChange={(e) => setCollege(e.target.value)}
              placeholder="College name"
            />
          </label>
          <label className="field">
            <span className="label">Course</span>
            <input
              className="input"
              type="text"
              maxLength={200}
              value={course}
              onChange={(e) => setCourse(e.target.value)}
              placeholder="Course or branch"
            />
          </label>
          <button
            type="submit"
            className="btn btn-dark btn-block"
            disabled={!college.trim() || !course.trim() || saving}
          >
            <FaPlus aria-hidden="true" />
            <span>{saving ? "Saving" : "Add to list"}</span>
          </button>
          {error && (
            <p className="notice notice-error" role="alert">
              {error}
            </p>
          )}
        </form>

        <div className="panel">
          <div className="list-head">
            <p className="label">Priority list</p>
            <span className="count">{items.length}</span>
          </div>
          {loading ? (
            <div className="empty">
              <span className="spinner" />
            </div>
          ) : items.length === 0 ? (
            <div className="empty">
              <FaListOl aria-hidden="true" />
              <p>No options added yet.</p>
            </div>
          ) : (
            <ol className="list">
              {items.map((item, i) => (
                <li key={item.id} className="row">
                  <span className="row-index">{i + 1}</span>
                  <span className="row-body">
                    <span className="row-title">{item.college}</span>
                    <span className="row-sub">{item.course}</span>
                  </span>
                  <span className="row-actions">
                    <button
                      type="button"
                      className="icon-btn icon-btn-light"
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      aria-label="Move up"
                    >
                      <FaArrowUp />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-light"
                      onClick={() => move(i, 1)}
                      disabled={i === items.length - 1}
                      aria-label="Move down"
                    >
                      <FaArrowDown />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-light"
                      onClick={() => remove(item.id)}
                      aria-label="Remove"
                    >
                      <FaTrashAlt />
                    </button>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <Logo />
        <p className="footer-text">VKnow Mentorsis. Estimates are for planning and are not official.</p>
      </div>
    </footer>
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
    return stop;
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
        setError("Sign in is not available until Supabase is connected.");
      } else {
        setError("Could not sign in. Please try again.");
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
      <main className="main">
        {view === "home" && <Home user={user} setView={setView} />}
        {view === "rank" && <RankPredictor />}
        {view === "options" && <OptionEntry user={user} />}
      </main>
      <Footer />
    </div>
  );
}
