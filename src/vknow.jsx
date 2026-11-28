import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

/* ------------------------------------------------------------------ */
/* KCET rank data: public/data/2026.txt and public/data/2025.txt        */
/* Line format:  83.89%<TAB>7342<TAB>7342  (combined %, min, max rank)  */
/* ------------------------------------------------------------------ */

const YEARS = [2026, 2025]; // first year is the main one shown in the centre

function parseRows(text) {
  const rows = [];
  for (const line of text.split(/\r?\n/)) {
    const p = line.trim().split(/[\s,]+/);
    const pct = parseFloat((p[0] || "").replace("%", ""));
    const a = parseInt(p[1], 10);
    const b = p[2] ? parseInt(p[2], 10) : a;
    if (isNaN(pct) || isNaN(a) || isNaN(b)) continue;
    rows.push([Math.round(pct * 100), Math.min(a, b), Math.max(a, b)]);
  }
  return rows.sort((x, y) => x[0] - y[0]);
}

function lookup(rows, s) {
  if (!rows.length) return null;
  if (s < rows[0][0]) return { kind: "below", edge: rows[0][2] };
  const last = rows[rows.length - 1];
  if (s > last[0]) return { kind: "above", edge: last[1] };
  let lo = null;
  let hi = null;
  for (const r of rows) {
    if (r[0] <= s) lo = r;
    if (r[0] >= s) {
      hi = r;
      break;
    }
  }
  if (lo[0] === s) return { kind: "exact", a: lo[1], b: lo[2] };
  const t = (s - lo[0]) / (hi[0] - lo[0]);
  return {
    kind: "est",
    a: Math.round(lo[1] + t * (hi[1] - lo[1])),
    b: Math.round(lo[2] + t * (hi[2] - lo[2])),
  };
}

const rangeText = (r) => (r.a === r.b ? formatNumber(r.a) : `${formatNumber(r.a)} – ${formatNumber(r.b)}`);

function dataUrls(year) {
  let base = "/";
  try {
    base = new URL(".", document.baseURI).pathname;
  } catch (e) {
    /* ignore */
  }
  return [...new Set([`${base}data/${year}.txt`, `/data/${year}.txt`, `data/${year}.txt`])];
}

async function fetchYear(year, cache) {
  if (cache[year]) return cache[year];
  for (const url of dataUrls(year)) {
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) continue;
      const rows = parseRows(await res.text());
      if (rows.length) {
        cache[year] = rows;
        return rows;
      }
    } catch (e) {
      /* try next path */
    }
  }
  throw new Error("missing");
}

const RP_CSS = `
.rp-seg{position:relative;display:grid;grid-template-columns:1fr 1fr;border-radius:12px;padding:4px;margin:0 0 14px;background:color-mix(in srgb,currentColor 7%,transparent)}
.rp-seg-ind{position:absolute;top:4px;bottom:4px;left:4px;width:calc(50% - 4px);border-radius:9px;background:color-mix(in srgb,currentColor 14%,transparent);transform:translateX(calc(var(--i)*100%));transition:transform .45s cubic-bezier(.22,1,.36,1)}
.rp-seg button{position:relative;z-index:1;background:none;border:0;padding:10px;font:inherit;font-weight:600;font-size:14px;color:inherit;opacity:.6;cursor:pointer;transition:opacity .3s}
.rp-seg button.on{opacity:1}
.rp-three{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.rp-hint{font-size:13px;opacity:.65;margin:6px 2px 0}
.rp-sec{margin-top:22px}
.rp-result{text-align:center}
.rp-big{font-size:clamp(44px,9vw,68px);font-weight:800;letter-spacing:-2px;line-height:1.05;margin:2px 0 18px;font-variant-numeric:tabular-nums}
.rp-ranges{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:16px}
.rp-range{border-radius:16px;padding:14px 10px;display:flex;flex-direction:column;gap:3px;background:color-mix(in srgb,currentColor 7%,transparent);animation:rpRise .7s cubic-bezier(.22,1,.36,1) both}
.rp-range:nth-child(2){animation-delay:.12s}
.rp-yr{font-family:"Iowan Old Style",Georgia,serif;font-style:italic;font-size:20px}
.rp-rv{font-size:clamp(15px,3.6vw,19px);letter-spacing:-.3px;font-variant-numeric:tabular-nums}
.rp-range small{font-size:11px;opacity:.6}
.rp-text{font-size:14px;line-height:1.6;opacity:.75;margin:16px 0 0}
.rp-facts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}
.rp-facts span{font-size:12px;font-weight:600;border-radius:99px;padding:6px 12px;background:color-mix(in srgb,currentColor 8%,transparent)}
@keyframes rpRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.rp-range{animation:none}.rp-seg-ind{transition:none}}
`;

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
          <p className="notice" role="status">
            {configFailed
              ? "Supabase keys look invalid. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
              : "Supabase is not connected. Add the environment keys to enable sign in."}
          </p>
        )}
        {error && (
          <p className="notice" role="alert">
            {error}
          </p>
        )}
      </div>
      <footer className="login-foot">
        <p className="login-info">
          VKnow Mentorsis is a KCET rank predictor and option entry helper for Karnataka CET students.
        </p>
        <nav className="login-links" aria-label="Legal">
          <a href="/privacy">Privacy Policy</a>
          <a href="/terms">Terms of Service</a>
        </nav>
      </footer>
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
      <section className="greet">
        <h1 className="greet-title">
          <span className="rise" style={{ "--d": "0ms" }}>
            Hello,
          </span>
          <span className="rise greet-name" style={{ "--d": "110ms" }}>
            {profile.first}
          </span>
        </h1>
      </section>

      <div className="tools">
        {TOOLS.map((tool, i) => {
          const Icon = tool.icon;
          const style = { "--d": `${260 + i * 90}ms` };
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
  const main =
    result.years.find((y) => y.res && (y.res.kind === "exact" || y.res.kind === "est")) ||
    result.years.find((y) => y.res);
  const edge = !!main && (main.res.kind === "below" || main.res.kind === "above");
  const centre = !main ? 0 : edge ? main.res.edge : Math.round((main.res.a + main.res.b) / 2);

  const rank = useCountUp(centre, 1400);
  const score = useCountUp(result.score, 1100);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  if (!main) {
    return (
      <p className="notice" role="alert">
        Could not load the rank data. Make sure public/data/2026.txt and public/data/2025.txt are uploaded.
      </p>
    );
  }

  return (
    <div className="result rp-result">
      <p className="label">Your score</p>
      <p className="big">
        {score.toFixed(2)}
        <span className="big-unit"> %</span>
      </p>
      <div className="bar" aria-hidden="true">
        <span className="bar-fill" style={{ width: on ? `${Math.max(3, Math.min(100, result.score))}%` : "0%" }} />
      </div>

      <p className="label rp-sec">Predicted rank · {main.year} data</p>
      <p className="rp-big">
        {edge ? (main.res.kind === "below" ? "Beyond " : "Better than ") : "≈ "}
        {formatNumber(rank)}
      </p>

      <div className="rp-ranges">
        {result.years.map((y) => (
          <div className="rp-range" key={y.year}>
            <span className="rp-yr">{y.year}</span>
            {!y.res ? (
              <b className="rp-rv">No data</b>
            ) : y.res.kind === "below" || y.res.kind === "above" ? (
              <b className="rp-rv">
                {y.res.kind === "below" ? "Beyond " : "Better than "}
                {formatNumber(y.res.edge)}
              </b>
            ) : (
              <b className="rp-rv">{rangeText(y.res)}</b>
            )}
            <small>
              {!y.res
                ? "File not loaded"
                : y.res.kind === "est"
                  ? "Interpolated range"
                  : y.res.kind === "exact"
                    ? "Rank range for this score"
                    : "Outside the data"}
            </small>
          </div>
        ))}
      </div>

      <p className="rp-text">
        {result.years
          .filter((y) => y.res && y.res.a != null)
          .map((y) => (
            <span key={y.year}>
              In <b>{y.year}</b>, this score came in at rank <b>{rangeText(y.res)}</b>.{" "}
            </span>
          ))}
      </p>
      <div className="rp-facts">
        <span>PCM {result.pcm} / 300</span>
        <span>KCET {result.kcet} / 180</span>
      </div>
      <p className="muted">Estimate for planning. Not official.</p>
    </div>
  );
}

function RankPredictor() {
  const [mode, setMode] = useState("subject");
  const [phy, setPhy] = useState("");
  const [chem, setChem] = useState("");
  const [maths, setMaths] = useState("");
  const [total, setTotal] = useState("");
  const [kcet, setKcet] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  const [shown, setShown] = useState(0);
  const cache = useRef({});

  const ok = (v, max) => v !== "" && Number(v) >= 0 && Number(v) <= max;
  const bad = (v, max) => v !== "" && !ok(v, max);

  const pcmValid = mode === "subject" ? ok(phy, 100) && ok(chem, 100) && ok(maths, 100) : ok(total, 300);
  const valid = pcmValid && ok(kcet, 180);
  const pcm = mode === "subject" ? Number(phy) + Number(chem) + Number(maths) : Number(total);

  // 50% PCM + 50% KCET
  const score = useMemo(() => (valid ? (pcm / 300) * 50 + (Number(kcet) / 180) * 50 : null), [valid, pcm, kcet]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    const s100 = Math.round(score * 100);
    const years = await Promise.all(
      YEARS.map(async (year) => {
        try {
          return { year, res: lookup(await fetchYear(year, cache.current), s100) };
        } catch (err) {
          return { year, res: null };
        }
      })
    );
    setOut({ score, pcm, kcet: Number(kcet), years });
    setShown((n) => n + 1);
    setBusy(false);
  };

  return (
    <div className="container page">
      <style>{RP_CSS}</style>
      <h1 className="page-title rise" style={{ "--d": "0ms" }}>
        Rank Predictor
      </h1>

      <div className="split">
        <form className="card rise" style={{ "--d": "80ms" }} onSubmit={onSubmit} noValidate>
          <p className="label">PUC marks (PCM)</p>
          <div className="rp-seg" style={{ "--i": mode === "subject" ? 0 : 1 }}>
            <span className="rp-seg-ind" aria-hidden="true" />
            <button type="button" className={mode === "subject" ? "on" : ""} onClick={() => setMode("subject")}>
              Subject-wise
            </button>
            <button type="button" className={mode === "total" ? "on" : ""} onClick={() => setMode("total")}>
              Total marks
            </button>
          </div>

          {mode === "subject" ? (
            <div className="rp-three">
              <label className="field">
                <input className="input" type="number" inputMode="decimal" min="0" max="100" placeholder=" "
                  value={phy} onChange={(e) => setPhy(e.target.value)} />
                <span className="float">Physics / 100</span>
                {bad(phy, 100) && <span className="error">0 to 100 only</span>}
              </label>
              <label className="field">
                <input className="input" type="number" inputMode="decimal" min="0" max="100" placeholder=" "
                  value={chem} onChange={(e) => setChem(e.target.value)} />
                <span className="float">Chemistry / 100</span>
                {bad(chem, 100) && <span className="error">0 to 100 only</span>}
              </label>
              <label className="field">
                <input className="input" type="number" inputMode="decimal" min="0" max="100" placeholder=" "
                  value={maths} onChange={(e) => setMaths(e.target.value)} />
                <span className="float">Maths / 100</span>
                {bad(maths, 100) && <span className="error">0 to 100 only</span>}
              </label>
            </div>
          ) : (
            <label className="field">
              <input className="input" type="number" inputMode="decimal" min="0" max="300" placeholder=" "
                value={total} onChange={(e) => setTotal(e.target.value)} />
              <span className="float">PCM total / 300</span>
              {bad(total, 300) && <span className="error">0 to 300 only</span>}
            </label>
          )}
          {mode === "subject" && pcmValid && (
            <p className="rp-hint">
              PCM total: <b>{pcm}</b> / 300
            </p>
          )}

          <p className="label rp-sec">KCET marks</p>
          <label className="field">
            <input className="input" type="number" inputMode="decimal" min="0" max="180" step="0.25" placeholder=" "
              value={kcet} onChange={(e) => setKcet(e.target.value)} />
            <span className="float">KCET marks / 180</span>
            {bad(kcet, 180) && <span className="error">0 to 180 only</span>}
          </label>

          <button type="submit" className="btn btn-dark btn-block" disabled={!valid || busy}>
            <span>{busy ? "Fetching data" : "Predict"}</span>
            <FaArrowRight className="nudge" aria-hidden="true" />
          </button>
        </form>

        <div className="card card-soft rise" style={{ "--d": "160ms" }} aria-live="polite">
          {out ? (
            <RankResult key={shown} result={out} />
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
