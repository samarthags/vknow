import { useEffect, useMemo, useRef, useState } from "react";
import { FaGoogle, FaSignOutAlt, FaArrowRight, FaRedoAlt, FaShieldAlt, FaBolt, FaDatabase } from "react-icons/fa";
import { isConfigured, configFailed, watchAuth, signInWithGoogle, signOutUser } from "./supabase";

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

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

const formatNumber = (n) => new Intl.NumberFormat("en-IN").format(Math.round(n));

function useCountUp(target, duration = 1100) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setValue(target);
      return undefined;
    }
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

const YEARS = [2026, 2025];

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

/* Turn every year's lookup into one overall estimate: the lowest and highest rank across both years. */
function combine(years) {
  let low = Infinity;
  let high = -Infinity;
  let open = false; // true when the score is weaker than the data covers
  let used = 0;
  for (const y of years) {
    const r = y.res;
    if (!r) continue;
    used += 1;
    if (r.kind === "below") {
      low = Math.min(low, r.edge);
      open = true;
    } else if (r.kind === "above") {
      low = Math.min(low, 1);
      high = Math.max(high, r.edge);
    } else {
      low = Math.min(low, r.a);
      high = Math.max(high, r.b);
    }
  }
  if (!used) return null;
  if (!isFinite(high)) high = low;
  return { low, high, open, used };
}

/* ------------------------------------------------------------------ */
/* Styles (self contained so the page looks right on its own)           */
/* ------------------------------------------------------------------ */

const CSS = `
:root{
  --bg:#f4f6fb;--surface:#ffffff;--ink:#0e1a2e;--muted:#5c6b82;--line:#dfe5f0;
  --brand:#2446e8;--brand-2:#5b7bff;--brand-soft:#e8edff;--good:#0f9d6b;--warn:#b4561b;--bad:#c2362b;
  --radius:20px;--shadow:0 1px 2px rgba(14,26,46,.05),0 12px 32px -12px rgba(14,26,46,.18);
  --font:"Inter","Segoe UI",system-ui,-apple-system,Roboto,"Helvetica Neue",Arial,sans-serif;
}
.vk *{box-sizing:border-box}
.vk{font-family:var(--font);color:var(--ink);background:var(--bg);min-height:100vh;min-height:100dvh;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.vk button,.vk input{font-family:inherit}
.vk a{color:inherit}
.vk :focus-visible{outline:3px solid var(--brand-2);outline-offset:2px;border-radius:10px}
.vk .sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.vk-wrap{width:100%;max-width:1120px;margin:0 auto;padding:0 20px}

/* splash */
.vk-splash{min-height:100vh;min-height:100dvh;display:grid;place-items:center;background:var(--bg)}
.vk-spin{width:30px;height:30px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--brand);animation:vkSpin .8s linear infinite}
@keyframes vkSpin{to{transform:rotate(360deg)}}

/* login */
.vk-login{min-height:100vh;min-height:100dvh;display:flex;flex-direction:column;position:relative;overflow:hidden;background:
  radial-gradient(900px 500px at 15% -10%,#dbe3ff 0%,transparent 60%),
  radial-gradient(800px 500px at 100% 110%,#d6f3e8 0%,transparent 60%),var(--bg)}
.vk-login-main{flex:1;display:flex;align-items:center;justify-content:center;padding:40px 20px}
.vk-login-card{width:100%;max-width:440px;background:var(--surface);border:1px solid var(--line);border-radius:28px;padding:40px 28px 28px;text-align:center;box-shadow:var(--shadow);animation:vkIn .7s cubic-bezier(.22,1,.36,1) both}
.vk-logo{width:56px;height:56px;margin:0 auto 18px;border-radius:18px;display:grid;place-items:center;color:#fff;font-weight:800;font-size:24px;letter-spacing:-1px;background:linear-gradient(135deg,var(--brand),var(--brand-2))}
.vk-login h1{font-size:clamp(26px,6vw,32px);line-height:1.15;letter-spacing:-.8px;margin:0 0 10px;font-weight:800}
.vk-login p.lead{margin:0 auto 26px;color:var(--muted);font-size:15.5px;line-height:1.6;max-width:34ch}
.vk-google{width:100%;display:flex;align-items:center;justify-content:center;gap:12px;padding:15px 18px;border-radius:16px;border:1px solid var(--line);background:var(--surface);color:var(--ink);font-size:16px;font-weight:650;cursor:pointer;transition:transform .2s,box-shadow .2s,border-color .2s}
.vk-google:hover:not(:disabled){transform:translateY(-1px);border-color:#c7d1e6;box-shadow:0 8px 20px -10px rgba(14,26,46,.3)}
.vk-google:active:not(:disabled){transform:none}
.vk-google:disabled{opacity:.65;cursor:wait}
.vk-google svg{font-size:18px;color:#ea4335}
.vk-points{list-style:none;margin:24px 0 0;padding:20px 0 0;border-top:1px solid var(--line);display:grid;gap:12px;text-align:left}
.vk-points li{display:flex;gap:12px;align-items:flex-start;font-size:14px;line-height:1.5;color:var(--muted)}
.vk-points svg{flex:none;margin-top:3px;color:var(--brand)}
.vk-points b{color:var(--ink);font-weight:650}
.vk-note{margin:16px 0 0;padding:12px 14px;border-radius:12px;font-size:13.5px;line-height:1.5;text-align:left;background:#fff4ec;color:var(--warn);border:1px solid #f6d9c3}
.vk-note.err{background:#fdeeed;color:var(--bad);border-color:#f5cdc9}
.vk-foot{padding:20px;text-align:center;font-size:13px;color:var(--muted)}
.vk-foot nav{display:flex;gap:18px;justify-content:center;margin-top:8px}
.vk-foot a{text-decoration:none;font-weight:600}
.vk-foot a:hover{text-decoration:underline}

/* header */
.vk-head{position:sticky;top:0;z-index:20;background:color-mix(in srgb,var(--bg) 85%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--line)}
.vk-head-in{height:64px;display:flex;align-items:center;justify-content:space-between}
.vk-brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:19px;letter-spacing:-.5px}
.vk-brand i{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;font-style:normal;color:#fff;font-size:15px;background:linear-gradient(135deg,var(--brand),var(--brand-2))}
.vk-user{display:flex;align-items:center;gap:10px}
.vk-user-name{font-size:14px;font-weight:600;max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.vk-avatar{width:36px;height:36px;border-radius:50%;object-fit:cover;display:grid;place-items:center;background:var(--brand-soft);color:var(--brand);font-weight:800}
.vk-icon-btn{width:40px;height:40px;border-radius:12px;border:1px solid var(--line);background:var(--surface);color:var(--ink);display:grid;place-items:center;cursor:pointer;transition:background .2s}
.vk-icon-btn:hover{background:var(--brand-soft)}

/* welcome */
.vk-welcome{text-align:center;padding:clamp(40px,8vw,84px) 0 clamp(28px,5vw,48px);animation:vkIn .8s cubic-bezier(.22,1,.36,1) both}
.vk-welcome h1{margin:0 auto;font-size:clamp(34px,7.5vw,64px);line-height:1.05;letter-spacing:-2px;font-weight:800;max-width:16ch}
.vk-welcome h1 span{color:var(--brand)}
.vk-welcome p{margin:18px auto 0;max-width:56ch;color:var(--muted);font-size:clamp(15.5px,2.4vw,18px);line-height:1.65}
.vk-welcome p.sub{margin-top:12px;font-size:clamp(14px,2vw,15.5px)}
.vk-chips{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:24px}
.vk-chips span{font-size:13px;font-weight:600;padding:8px 14px;border-radius:99px;background:var(--surface);border:1px solid var(--line)}

/* layout */
.vk-grid{display:grid;gap:20px;padding-bottom:56px;grid-template-columns:1fr;align-items:start}
@media(min-width:900px){.vk-grid{grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:28px}.vk-sticky{position:sticky;top:88px}}
.vk-card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:clamp(20px,4vw,30px);box-shadow:var(--shadow)}
.vk-card h2{margin:0 0 4px;font-size:20px;letter-spacing:-.4px}
.vk-card .sub{margin:0 0 20px;color:var(--muted);font-size:14px;line-height:1.5}

/* form */
.vk-label{display:block;font-size:13.5px;font-weight:650;margin:0 0 8px}
.vk-seg{position:relative;display:grid;grid-template-columns:1fr 1fr;padding:4px;border-radius:14px;background:var(--bg);border:1px solid var(--line);margin-bottom:16px}
.vk-seg-ind{position:absolute;top:4px;bottom:4px;left:4px;width:calc(50% - 4px);border-radius:10px;background:var(--surface);box-shadow:0 2px 8px -2px rgba(14,26,46,.18);transform:translateX(calc(var(--i)*100%));transition:transform .4s cubic-bezier(.22,1,.36,1)}
.vk-seg button{position:relative;z-index:1;background:none;border:0;padding:11px 8px;font-size:14px;font-weight:650;color:var(--muted);cursor:pointer;transition:color .25s}
.vk-seg button.on{color:var(--ink)}
.vk-three{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.vk-field{display:block;position:relative}
.vk-input{width:100%;height:56px;padding:22px 12px 6px;font-size:17px;font-weight:600;color:var(--ink);background:var(--surface);border:1.5px solid var(--line);border-radius:14px;transition:border-color .2s,box-shadow .2s;-moz-appearance:textfield}
.vk-input::-webkit-outer-spin-button,.vk-input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.vk-input:focus{outline:none;border-color:var(--brand);box-shadow:0 0 0 4px var(--brand-soft)}
.vk-input.bad{border-color:var(--bad);box-shadow:0 0 0 4px #fdeeed}
.vk-float{position:absolute;left:13px;top:18px;font-size:14px;color:var(--muted);pointer-events:none;transition:all .18s;transform-origin:left top;white-space:nowrap}
.vk-input:focus + .vk-float,.vk-input:not(:placeholder-shown) + .vk-float{top:8px;font-size:11.5px;font-weight:650;color:var(--brand)}
.vk-err{display:block;margin-top:6px;font-size:12.5px;color:var(--bad);font-weight:550}
.vk-hint{margin:8px 2px 0;font-size:13px;color:var(--muted)}
.vk-sec{margin-top:22px}
.vk-preview{margin-top:20px;display:flex;justify-content:space-between;align-items:center;padding:14px 16px;border-radius:14px;background:var(--brand-soft);font-size:14px;font-weight:600}
.vk-preview b{font-size:20px;letter-spacing:-.5px;color:var(--brand);font-variant-numeric:tabular-nums}
.vk-actions{display:flex;gap:10px;margin-top:20px}
.vk-btn{flex:1;display:flex;align-items:center;justify-content:center;gap:10px;height:54px;border:0;border-radius:16px;font-size:16px;font-weight:700;cursor:pointer;color:#fff;background:linear-gradient(135deg,var(--brand),var(--brand-2));transition:transform .2s,box-shadow .2s,opacity .2s;box-shadow:0 10px 24px -10px rgba(36,70,232,.6)}
.vk-btn:hover:not(:disabled){transform:translateY(-1px)}
.vk-btn:disabled{opacity:.45;cursor:not-allowed;box-shadow:none}
.vk-btn-ghost{flex:none;width:54px;background:var(--surface);color:var(--ink);border:1px solid var(--line);box-shadow:none}
.vk-btn-ghost:hover:not(:disabled){background:var(--bg)}

/* result */
.vk-empty{min-height:260px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px;color:var(--muted)}
.vk-empty b{color:var(--ink);font-size:17px}
.vk-empty p{margin:0;max-width:32ch;font-size:14px;line-height:1.55}
.vk-res{text-align:center;animation:vkIn .6s cubic-bezier(.22,1,.36,1) both}
.vk-res .k{font-size:13.5px;font-weight:650;color:var(--muted);margin:0}
.vk-score{font-size:clamp(32px,6vw,40px);font-weight:800;letter-spacing:-1px;margin:4px 0 12px;font-variant-numeric:tabular-nums}
.vk-bar{height:8px;border-radius:99px;background:var(--bg);overflow:hidden}
.vk-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--brand),var(--brand-2));transition:width 1.2s cubic-bezier(.22,1,.36,1)}
.vk-est{margin-top:26px;padding:24px 14px;border-radius:20px;background:linear-gradient(160deg,#101d3a,#1b2f66);color:#fff}
.vk-est .k{color:#b9c6ee}
.vk-range{display:flex;align-items:baseline;justify-content:center;flex-wrap:wrap;gap:6px 14px;margin:8px 0 4px;font-weight:800;letter-spacing:-1.5px;font-size:clamp(32px,8.5vw,52px);line-height:1.1;font-variant-numeric:tabular-nums}
.vk-range em{font-style:normal;font-weight:500;font-size:.55em;color:#9fb0e6;letter-spacing:0}
.vk-est small{display:block;color:#b9c6ee;font-size:13px;line-height:1.5;margin-top:8px}
.vk-years{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
.vk-year{padding:14px 10px;border-radius:16px;background:var(--bg);border:1px solid var(--line);display:flex;flex-direction:column;gap:4px}
.vk-year span{font-size:13px;font-weight:700;color:var(--brand)}
.vk-year b{font-size:clamp(15px,3.6vw,18px);letter-spacing:-.3px;font-variant-numeric:tabular-nums}
.vk-year small{font-size:11.5px;color:var(--muted)}
.vk-facts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:14px}
.vk-facts span{font-size:12.5px;font-weight:650;padding:7px 12px;border-radius:99px;background:var(--bg);border:1px solid var(--line)}
.vk-disc{margin:16px 0 0;font-size:12.5px;color:var(--muted);line-height:1.5}

@keyframes vkIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media(max-width:480px){.vk-user-name{display:none}.vk-three{gap:8px}.vk-input{padding-left:10px;font-size:16px}.vk-float{left:11px;font-size:13px}}
@media(prefers-reduced-motion:reduce){.vk *{animation:none!important;transition:none!important}}
`;

/* ------------------------------------------------------------------ */
/* Login                                                                */
/* ------------------------------------------------------------------ */

function Login({ onSignIn, busy, error }) {
  return (
    <main className="vk-login">
      <div className="vk-login-main">
        <section className="vk-login-card" aria-labelledby="vk-login-title">
          <div className="vk-logo" aria-hidden="true">
            V
          </div>
          <h1 id="vk-login-title">VKnow Mentorsis</h1>
          <p className="lead">Know your likely KCET rank in seconds, before the counselling rush begins.</p>

          <button type="button" className="vk-google" onClick={onSignIn} disabled={busy}>
            <FaGoogle aria-hidden="true" />
            <span>{busy ? "Redirecting to Google" : "Continue with Google"}</span>
          </button>

          {!isConfigured && (
            <p className="vk-note" role="status">
              {configFailed
                ? "Supabase keys look invalid. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
                : "Supabase is not connected. Add the environment keys to enable sign in."}
            </p>
          )}
          {error && (
            <p className="vk-note err" role="alert">
              {error}
            </p>
          )}

          <ul className="vk-points">
            <li>
              <FaBolt aria-hidden="true" />
              <span>
                <b>Instant estimate.</b> Enter your PUC and KCET marks and get a rank range right away.
              </span>
            </li>
            <li>
              <FaDatabase aria-hidden="true" />
              <span>
                <b>Based on real data.</b> Compared with the 2026 and 2025 KCET rank lists.
              </span>
            </li>
            <li>
              <FaShieldAlt aria-hidden="true" />
              <span>
                <b>Private.</b> We only use Google to sign you in. Your marks are never saved.
              </span>
            </li>
          </ul>
        </section>
      </div>
      <footer className="vk-foot">
        <p style={{ margin: 0 }}>A KCET rank predictor for Karnataka CET students.</p>
        <nav aria-label="Legal">
          <a href="/privacy">Privacy Policy</a>
          <a href="/terms">Terms of Service</a>
        </nav>
      </footer>
    </main>
  );
}

/* ------------------------------------------------------------------ */
/* Header + Welcome                                                     */
/* ------------------------------------------------------------------ */

function Header({ user, onSignOut }) {
  const profile = profileOf(user);
  return (
    <header className="vk-head">
      <div className="vk-wrap vk-head-in">
        <div className="vk-brand">
          <i aria-hidden="true">V</i>
          <span>VKnow</span>
        </div>
        <div className="vk-user">
          <span className="vk-user-name">{profile.name}</span>
          {profile.photo ? (
            <img src={profile.photo} alt="" className="vk-avatar" referrerPolicy="no-referrer" />
          ) : (
            <span className="vk-avatar">{profile.name.charAt(0).toUpperCase()}</span>
          )}
          <button type="button" className="vk-icon-btn" onClick={onSignOut} aria-label="Sign out">
            <FaSignOutAlt />
          </button>
        </div>
      </div>
    </header>
  );
}

function Welcome({ user }) {
  const { first } = profileOf(user);
  return (
    <section className="vk-welcome" aria-labelledby="vk-welcome-title">
      <h1 id="vk-welcome-title">
        Welcome, <span>{first}</span>
      </h1>
      <p>
        Your KCET rank decides which colleges and courses you can aim for. This tool turns your PUC marks and KCET
        score into an estimated rank range, so you can plan your options with confidence.
      </p>
      <p className="sub">
        Enter your marks below. We combine 50% of your PCM and 50% of your KCET score, then compare it with the 2026 and
        2025 rank lists to show where you are likely to stand.
      </p>
      <div className="vk-chips" aria-hidden="true">
        <span>Free to use</span>
        <span>Works on phone and PC</span>
        <span>2026 and 2025 data</span>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Result                                                               */
/* ------------------------------------------------------------------ */

function RankResult({ result }) {
  const est = useMemo(() => combine(result.years), [result.years]);
  const low = useCountUp(est ? est.low : 0, 1200);
  const high = useCountUp(est ? est.high : 0, 1200);
  const [on, setOn] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setOn(true));
    return () => cancelAnimationFrame(id);
  }, []);

  if (!est) {
    return (
      <p className="vk-note err" role="alert">
        Could not load the rank data. Make sure public/data/2026.txt and public/data/2025.txt are uploaded.
      </p>
    );
  }

  const same = est.low === est.high && !est.open;

  return (
    <div className="vk-res">
      <p className="k">Your combined score</p>
      <p className="vk-score">{result.score.toFixed(2)}%</p>
      <div className="vk-bar" aria-hidden="true">
        <i style={{ width: on ? `${Math.max(3, Math.min(100, result.score))}%` : "0%" }} />
      </div>

      <div className="vk-est">
        <p className="k">Estimated rank</p>
        {est.open ? (
          <div className="vk-range">
            <em>around</em>
            <span>{formatNumber(low)}</span>
            <em>or beyond</em>
          </div>
        ) : same ? (
          <div className="vk-range">
            <span>{formatNumber(low)}</span>
          </div>
        ) : (
          <div className="vk-range">
            <span>{formatNumber(low)}</span>
            <em>to</em>
            <span>{formatNumber(high)}</span>
          </div>
        )}
        <small>
          {est.used === 2
            ? "Your rank is most likely between these two numbers, using both years of data."
            : "Based on the one year of data that could be loaded."}
        </small>
      </div>

      <div className="vk-years">
        {result.years.map((y) => (
          <div className="vk-year" key={y.year}>
            <span>{y.year}</span>
            {!y.res ? (
              <b>No data</b>
            ) : y.res.kind === "below" ? (
              <b>Beyond {formatNumber(y.res.edge)}</b>
            ) : y.res.kind === "above" ? (
              <b>Better than {formatNumber(y.res.edge)}</b>
            ) : (
              <b>{rangeText(y.res)}</b>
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

      <div className="vk-facts">
        <span>PCM {result.pcm} / 300</span>
        <span>KCET {result.kcet} / 180</span>
      </div>
      <p className="vk-disc">This is an estimate for planning. It is not an official rank.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Rank predictor                                                       */
/* ------------------------------------------------------------------ */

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
  const resultRef = useRef(null);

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
    // On phones the result sits below the form, so bring it into view.
    if (window.matchMedia && window.matchMedia("(max-width: 899px)").matches) {
      setTimeout(() => {
        if (resultRef.current) resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    }
  };

  const reset = () => {
    setPhy("");
    setChem("");
    setMaths("");
    setTotal("");
    setKcet("");
    setOut(null);
  };

  const subjectField = (label, value, setter) => (
    <label className="vk-field">
      <input
        className={bad(value, 100) ? "vk-input bad" : "vk-input"}
        type="number"
        inputMode="decimal"
        min="0"
        max="100"
        placeholder=" "
        value={value}
        onChange={(e) => setter(e.target.value)}
        aria-invalid={bad(value, 100)}
      />
      <span className="vk-float">{label}</span>
      {bad(value, 100) && <span className="vk-err">0 to 100 only</span>}
    </label>
  );

  return (
    <div className="vk-wrap vk-grid">
      <form className="vk-card" onSubmit={onSubmit} noValidate>
        <h2>Enter your marks</h2>
        <p className="sub">Use marks from your PUC marks card and your KCET result.</p>

        <span className="vk-label">PUC marks (PCM)</span>
        <div className="vk-seg" style={{ "--i": mode === "subject" ? 0 : 1 }} role="tablist">
          <span className="vk-seg-ind" aria-hidden="true" />
          <button type="button" role="tab" aria-selected={mode === "subject"} className={mode === "subject" ? "on" : ""} onClick={() => setMode("subject")}>
            Subject-wise
          </button>
          <button type="button" role="tab" aria-selected={mode === "total"} className={mode === "total" ? "on" : ""} onClick={() => setMode("total")}>
            Total marks
          </button>
        </div>

        {mode === "subject" ? (
          <div className="vk-three">
            {subjectField("Physics / 100", phy, setPhy)}
            {subjectField("Chemistry / 100", chem, setChem)}
            {subjectField("Maths / 100", maths, setMaths)}
          </div>
        ) : (
          <label className="vk-field">
            <input
              className={bad(total, 300) ? "vk-input bad" : "vk-input"}
              type="number"
              inputMode="decimal"
              min="0"
              max="300"
              placeholder=" "
              value={total}
              onChange={(e) => setTotal(e.target.value)}
              aria-invalid={bad(total, 300)}
            />
            <span className="vk-float">PCM total / 300</span>
            {bad(total, 300) && <span className="vk-err">0 to 300 only</span>}
          </label>
        )}
        {mode === "subject" && pcmValid && (
          <p className="vk-hint">
            PCM total: <b>{pcm}</b> / 300
          </p>
        )}

        <span className="vk-label vk-sec">KCET marks</span>
        <label className="vk-field">
          <input
            className={bad(kcet, 180) ? "vk-input bad" : "vk-input"}
            type="number"
            inputMode="decimal"
            min="0"
            max="180"
            step="0.25"
            placeholder=" "
            value={kcet}
            onChange={(e) => setKcet(e.target.value)}
            aria-invalid={bad(kcet, 180)}
          />
          <span className="vk-float">KCET marks / 180</span>
          {bad(kcet, 180) && <span className="vk-err">0 to 180 only</span>}
        </label>

        {valid && (
          <div className="vk-preview" aria-live="polite">
            <span>Combined score</span>
            <b>{score.toFixed(2)}%</b>
          </div>
        )}

        <div className="vk-actions">
          <button type="submit" className="vk-btn" disabled={!valid || busy}>
            <span>{busy ? "Checking rank data" : "Predict my rank"}</span>
            {!busy && <FaArrowRight aria-hidden="true" />}
          </button>
          <button type="button" className="vk-btn vk-btn-ghost" onClick={reset} aria-label="Clear all marks">
            <FaRedoAlt aria-hidden="true" />
          </button>
        </div>
      </form>

      <div className="vk-card vk-sticky" ref={resultRef} aria-live="polite" style={{ scrollMarginTop: 80 }}>
        {out ? (
          <RankResult key={shown} result={out} />
        ) : (
          <div className="vk-empty">
            <b>Your rank will show here</b>
            <p>Fill in your PCM and KCET marks, then tap Predict my rank.</p>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* App                                                                  */
/* ------------------------------------------------------------------ */

export default function Vknow() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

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

  const handleSignIn = async () => {
    setError("");
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      if (e && e.message === "not-configured") {
        setError("Sign in is unavailable until Supabase is connected.");
      } else {
        setError("Could not sign in. Check your connection and try again.");
      }
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  let body;
  if (!ready) {
    body = (
      <div className="vk-splash" role="status" aria-label="Loading">
        <span className="vk-spin" />
      </div>
    );
  } else if (!user) {
    body = <Login onSignIn={handleSignIn} busy={busy} error={error} />;
  } else {
    body = (
      <>
        <Header user={user} onSignOut={handleSignOut} />
        <div className="vk-wrap">
          <Welcome user={user} />
        </div>
        <RankPredictor />
      </>
    );
  }

  return (
    <div className="vk">
      <style>{CSS}</style>
      {body}
    </div>
  );
}
