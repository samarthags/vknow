import { useEffect, useMemo, useRef, useState } from "react";
import { isConfigured, configFailed, watchAuth, signInWithGoogle, signOutUser } from "./supabase";

/* ------------------------------------------------------------------ */
/* Helpers                                                              */
/* ------------------------------------------------------------------ */

function profileOf(user) {
  const meta = (user && user.user_metadata) || {};
  const full = meta.full_name || meta.name || "";
  const fallback = user && user.email ? user.email.split("@")[0] : "Student";
  const name = full || fallback;
  return { name, first: name.split(" ")[0] };
}

const formatNumber = (n) => new Intl.NumberFormat("en-IN").format(Math.round(n));

function useCountUp(target, duration = 1200) {
  const [value, setValue] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      from.current = target;
      setValue(target);
      return undefined;
    }
    let raf = 0;
    const start = performance.now();
    const origin = from.current;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const v = origin + (target - origin) * (1 - Math.pow(1 - p, 4));
      from.current = v;
      setValue(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

/* Fades a block in once it scrolls into view. */
function useReveal() {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setSeen(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen];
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

/* One overall estimate: the lowest and highest rank across both years. */
function combine(years) {
  let low = Infinity;
  let high = -Infinity;
  let open = false;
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
/* Styles                                                               */
/* ------------------------------------------------------------------ */

const CSS = `
@import url("https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Hanken+Grotesk:wght@400;500;600;700&display=swap");

.vk{
  --cobalt:#0a0a0a;--ink:#0a0a0a;--muted:#6b6b6b;--line:#e6e6e6;--sun:#0a0a0a;--paper:#ffffff;--bad:#0a0a0a;
  --display:"Bricolage Grotesque","Hanken Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  --body:"Hanken Grotesk",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;
  --ease:cubic-bezier(.16,1,.3,1);
  font-family:var(--body);color:var(--ink);background:var(--paper);min-height:100vh;min-height:100dvh;
  display:flex;flex-direction:column;position:relative;isolation:isolate;
  -webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;overflow-x:hidden
}
.vk *,.vk *::before,.vk *::after{box-sizing:border-box}
.vk button,.vk input{font-family:inherit;color:inherit}
.vk a{color:inherit}
.vk :focus-visible{outline:3px solid var(--cobalt);outline-offset:3px;border-radius:6px}
.vk-wrap{width:100%;max-width:1120px;margin:0 auto;padding:0 clamp(20px,5vw,40px)}
.vk-grow{flex:1}

/* soft drifting colour behind white page */
.vk-orb{position:absolute;z-index:-1;border-radius:50%;filter:blur(80px);pointer-events:none;will-change:transform}
.vk-orb.a{width:52vmax;height:52vmax;left:-22vmax;top:-26vmax;background:radial-gradient(circle,rgba(0,0,0,.07) 0%,rgba(30,53,230,0) 70%);animation:vkDriftA 20s ease-in-out infinite alternate}
.vk-orb.b{width:44vmax;height:44vmax;right:-18vmax;top:10vmax;background:radial-gradient(circle,rgba(0,0,0,.05) 0%,rgba(255,212,59,0) 70%);animation:vkDriftB 24s ease-in-out infinite alternate}
@keyframes vkDriftA{to{transform:translate(16vmax,8vmax) scale(1.15)}}
@keyframes vkDriftB{to{transform:translate(-12vmax,12vmax) scale(1.1)}}

/* reveal helpers */
.vk-line{display:block;overflow:hidden;padding-bottom:.1em;margin-bottom:-.1em}
.vk-line>span{display:block;transform:translateY(108%);animation:vkRise 1s var(--ease) forwards;animation-delay:var(--d,0ms)}
.vk-fade{opacity:0;animation:vkFade 1s var(--ease) forwards;animation-delay:var(--d,0ms)}
.vk-rev{opacity:0;transform:translateY(28px);transition:opacity 1s var(--ease),transform 1s var(--ease);transition-delay:var(--d,0ms)}
.vk-rev.in{opacity:1;transform:none}
@keyframes vkRise{to{transform:none}}
@keyframes vkFade{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}

/* highlighter swipe behind a word */
.vk-mark{font-style:normal;background:linear-gradient(var(--ink),var(--ink)) 0 96%/0% .07em no-repeat;animation:vkMark .9s var(--ease) forwards;animation-delay:var(--d,700ms)}
@keyframes vkMark{to{background-size:100% .07em}}

/* loading */
.vk-splash{flex:1;display:grid;place-items:center}
.vk-spin{width:28px;height:28px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--cobalt);animation:vkSpin .8s linear infinite}
@keyframes vkSpin{to{transform:rotate(360deg)}}

/* buttons */
.vk-google,.vk-go{position:relative;overflow:hidden;border:1.5px solid var(--ink);border-radius:99px;background:var(--ink);color:#fff;font-size:17px;font-weight:700;cursor:pointer;transition:transform .35s var(--ease),box-shadow .35s var(--ease),opacity .3s}
.vk-google::before,.vk-go::before{content:"";position:absolute;inset:0;background:#fff;transform:translateY(101%);transition:transform .5s var(--ease)}
.vk-google span,.vk-go span{position:relative;color:#fff;transition:color .4s var(--ease)}
.vk-google:hover:not(:disabled) span,.vk-go:hover:not(:disabled) span{color:var(--ink)}
.vk-google:hover:not(:disabled)::before,.vk-go:hover:not(:disabled)::before{transform:none}
.vk-google:hover:not(:disabled),.vk-go:hover:not(:disabled){transform:translateY(-2px);box-shadow:0 20px 36px -16px rgba(0,0,0,.4)}
.vk-google:active:not(:disabled),.vk-go:active:not(:disabled){transform:scale(.985)}
.vk-google:disabled{opacity:.7;cursor:wait}
.vk-google{width:min(100%,340px);height:60px}
.vk-go{display:block;width:100%;height:64px;margin-top:clamp(32px,5vw,44px)}
.vk-go:disabled{opacity:.3;cursor:not-allowed}

/* login */
.vk-login-grid{display:grid;grid-template-columns:1fr;gap:clamp(44px,8vw,64px);align-items:center;padding-top:clamp(44px,9vw,96px);padding-bottom:clamp(44px,8vw,80px);text-align:center}
.vk-login h1{margin:0;font-family:var(--display);font-weight:800;letter-spacing:-.045em;line-height:1;font-size:clamp(44px,11.5vw,92px)}
.vk-login h1 em{font-style:normal;color:var(--cobalt)}
.vk-lead{margin:clamp(20px,3.5vw,30px) auto 0;max-width:46ch;font-size:clamp(16px,2.4vw,19px);line-height:1.65;color:var(--muted)}
.vk-cta{margin-top:clamp(26px,4vw,38px);display:flex;flex-direction:column;align-items:center;gap:14px}
.vk-small{margin:0;font-size:13.5px;line-height:1.5;color:var(--muted);max-width:40ch}
.vk-msg{margin:0;max-width:44ch;padding:12px 16px;border-radius:14px;font-size:14px;line-height:1.5;background:#f4f4f4;color:var(--ink)}
.vk-msg.err{background:#f4f4f4;color:var(--ink);font-weight:600;border-left:3px solid var(--ink)}
.vk-perks{list-style:none;margin:clamp(28px,5vw,40px) 0 0;padding:0;display:flex;flex-wrap:wrap;gap:10px 22px;justify-content:center;font-size:14px;font-weight:600;color:var(--ink)}
.vk-perks li{position:relative;padding-left:16px}
.vk-perks li::before{content:"";position:absolute;left:0;top:.55em;width:7px;height:7px;border-radius:50%;background:var(--cobalt)}
@media(min-width:960px){
  .vk-login-grid{grid-template-columns:minmax(0,6fr) minmax(0,5fr);gap:clamp(48px,7vw,96px);text-align:left}
  .vk-lead{margin-left:0}
  .vk-cta{align-items:flex-start}
  .vk-perks{justify-content:flex-start}
}

/* live example (login) */
.vk-demo{max-width:460px;width:100%;margin:0 auto}
.vk-demo-tag{display:flex;align-items:center;gap:10px;font-size:13.5px;font-weight:600;color:var(--muted);text-align:left}
.vk-dot{width:9px;height:9px;border-radius:50%;background:var(--ink);position:relative}
.vk-dot::after{content:"";position:absolute;inset:-5px;border-radius:50%;border:2px solid var(--ink);opacity:0;animation:vkPulse 1.8s ease-out infinite}
@keyframes vkPulse{0%{transform:scale(.5);opacity:.8}100%{transform:scale(1.5);opacity:0}}
.vk-demo-body{margin-top:14px;padding:6px 0;border-top:1px solid var(--line);border-bottom:1px solid var(--line);text-align:left}
.vk-demo-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;padding:12px 0;border-bottom:1px solid var(--line);font-size:15px;color:var(--muted)}
.vk-demo-row b{font-family:var(--display);font-weight:700;font-size:20px;color:var(--ink);font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.vk-demo-score{padding:18px 0 6px}
.vk-demo-score p{margin:0;font-size:13.5px;font-weight:600;color:var(--muted)}
.vk-demo-score strong{display:block;margin-top:2px;font-family:var(--display);font-weight:800;letter-spacing:-.05em;line-height:1;font-size:clamp(52px,12vw,76px);font-variant-numeric:tabular-nums}
.vk-demo-score small{font-size:.4em;color:var(--muted);margin-left:3px}
.vk-demo-rank{padding:14px 0 16px}
.vk-demo-rank p{margin:0;font-size:13.5px;font-weight:600;color:var(--muted)}
.vk-demo-rank strong{display:block;margin-top:4px;font-family:var(--display);font-weight:800;letter-spacing:-.045em;line-height:1.05;font-size:clamp(34px,8vw,48px);color:var(--cobalt);font-variant-numeric:tabular-nums}
.vk-demo-rank em{font-style:normal;font-weight:500;font-size:.4em;letter-spacing:0;color:var(--muted);margin:0 .3em}
.vk-tick{height:3px;background:var(--line);border-radius:3px;overflow:hidden;margin-top:10px}
.vk-tick i{display:block;height:100%;width:100%;background:var(--ink);transform-origin:left;animation:vkTick 3.8s linear infinite}
@keyframes vkTick{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.vk-demo-note{margin:10px 0 0;font-size:12.5px;color:var(--muted);text-align:left}

/* footer */
.vk-foot{margin-top:auto;border-top:1px solid var(--line)}
.vk-foot-in{display:flex;flex-direction:column;align-items:center;gap:12px;padding:26px 0 32px;text-align:center;font-size:14px;color:var(--muted)}
.vk-foot b{color:var(--ink);font-weight:700}
.vk-foot nav{display:flex;gap:22px;font-size:13.5px}
.vk-foot a{text-decoration:none;font-weight:600;color:var(--muted);background:linear-gradient(var(--cobalt),var(--cobalt)) 0 100%/0 1.5px no-repeat;transition:background-size .4s var(--ease),color .3s}
.vk-foot a:hover{background-size:100% 1.5px;color:var(--ink)}
.vk-credit{margin:0;line-height:1.6}

/* hero after login */
.vk-top{display:flex;justify-content:flex-end;align-items:center;gap:20px;height:72px;font-size:14.5px}
.vk-top span{color:var(--muted);font-weight:500}
.vk-out{background:none;border:0;padding:6px 0;font-size:14.5px;font-weight:700;cursor:pointer;background:linear-gradient(currentColor,currentColor) 0 100%/100% 1.5px no-repeat;transition:background-size .4s var(--ease),color .3s}
.vk-out:hover{background-size:0 1.5px;color:var(--cobalt)}
.vk-welcome{text-align:center;padding:clamp(32px,7vw,76px) 0 clamp(44px,7vw,80px)}
.vk-welcome h1{margin:0;font-family:var(--display);font-weight:800;letter-spacing:-.045em;line-height:1;font-size:clamp(48px,12vw,120px)}
.vk-welcome h1 em{color:var(--cobalt)}
.vk-welcome p{margin:clamp(20px,3.5vw,30px) auto 0;max-width:54ch;font-size:clamp(16px,2.4vw,19px);line-height:1.65;color:var(--muted)}
.vk-steps{list-style:none;margin:clamp(36px,6vw,60px) auto 0;padding:0;max-width:900px;display:grid;grid-template-columns:1fr;text-align:left}
.vk-steps li{padding:18px 0;border-top:1px solid var(--line);display:grid;grid-template-columns:36px 1fr;gap:6px;font-size:15px;line-height:1.55;color:var(--muted)}
.vk-steps b{display:block;color:var(--ink);font-weight:700;font-size:16px;margin-bottom:2px}
.vk-steps i{font-style:normal;font-family:var(--display);font-weight:800;color:var(--cobalt)}
@media(min-width:760px){.vk-steps{grid-template-columns:repeat(3,1fr);gap:32px}.vk-steps li{grid-template-columns:1fr;padding:18px 0 0}.vk-steps i{margin-bottom:8px}}

/* predictor */
.vk-main{padding:clamp(36px,7vw,80px) 0 clamp(56px,9vw,104px);border-top:1px solid var(--line)}
.vk-cols{display:grid;grid-template-columns:1fr;gap:clamp(48px,9vw,72px)}
@media(min-width:920px){.vk-cols{grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:0}.vk-right{padding-left:clamp(40px,6vw,88px);border-left:1px solid var(--line)}.vk-stick{position:sticky;top:32px}}
.vk h2{margin:0 0 6px;font-family:var(--display);font-weight:700;letter-spacing:-.03em;font-size:clamp(28px,4.5vw,38px);line-height:1.1}
.vk-sub{margin:0 0 clamp(28px,5vw,40px);color:var(--muted);font-size:15.5px;line-height:1.6;max-width:42ch}

.vk-tabs{position:relative;display:inline-grid;grid-template-columns:1fr 1fr;margin-bottom:clamp(24px,4vw,34px);border-bottom:1px solid var(--line)}
.vk-tabs button{background:none;border:0;padding:10px 22px 12px 0;font-size:15px;font-weight:600;color:var(--muted);cursor:pointer;text-align:left;transition:color .3s}
.vk-tabs button+button{padding-left:22px}
.vk-tabs button.on{color:var(--ink)}
.vk-tabs .ind{position:absolute;left:0;bottom:-1px;height:2.5px;width:50%;background:var(--cobalt);transform:translateX(calc(var(--i)*100%));transition:transform .55s var(--ease)}

.vk-row{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(14px,3vw,28px)}
.vk-f{position:relative;display:block;margin-bottom:6px}
.vk-lab{display:block;font-size:13.5px;font-weight:600;color:var(--muted);margin-bottom:2px;transition:color .3s}
.vk-f:focus-within .vk-lab{color:var(--cobalt)}
.vk-in{display:block;width:100%;background:transparent;border:0;border-bottom:1.5px solid var(--line);border-radius:0;padding:6px 0 10px;font-family:var(--display);font-weight:700;letter-spacing:-.02em;font-size:clamp(28px,5vw,38px);line-height:1.15;-moz-appearance:textfield;appearance:textfield}
.vk-in::placeholder{color:#c9c9c9}
.vk-in::-webkit-outer-spin-button,.vk-in::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.vk-in:focus{outline:none}
.vk-f::after{content:"";position:absolute;left:0;right:0;bottom:0;height:2.5px;background:var(--cobalt);transform:scaleX(0);transform-origin:left;transition:transform .55s var(--ease)}
.vk-f:focus-within::after{transform:scaleX(1)}
.vk-f.bad::after{background:var(--bad);transform:scaleX(1)}
.vk-err{display:block;margin-top:8px;font-size:13px;font-weight:600;color:var(--bad)}
.vk-hint{margin:12px 0 0;font-size:14px;color:var(--muted)}
.vk-hint b{color:var(--ink)}
.vk-gap{height:clamp(28px,5vw,40px)}
.vk-clear{display:block;margin:18px auto 0;background:none;border:0;padding:6px;font-size:14px;font-weight:600;color:var(--muted);cursor:pointer;transition:color .3s}
.vk-clear:hover{color:var(--ink)}

.vk-k{margin:0;font-size:13.5px;font-weight:600;color:var(--muted)}
.vk-live{margin:4px 0 0;font-family:var(--display);font-weight:800;letter-spacing:-.05em;line-height:1;font-size:clamp(64px,13vw,120px);font-variant-numeric:tabular-nums;color:var(--ink);transition:color .5s var(--ease)}
.vk-live small{font-size:.38em;letter-spacing:-.02em;margin-left:4px;color:var(--muted)}
.vk-live.idle{color:#d0d0d0}
.vk-track{height:3px;margin-top:20px;background:var(--line);border-radius:3px;overflow:hidden}
.vk-track i{display:block;height:100%;background:var(--cobalt);border-radius:3px;transition:width .9s var(--ease)}

.vk-rank{margin-top:clamp(36px,6vw,56px)}
.vk-big{margin:6px 0 0;display:flex;flex-wrap:wrap;align-items:baseline;gap:0 .3em;font-family:var(--display);font-weight:800;letter-spacing:-.05em;line-height:1.02;font-size:clamp(44px,10.5vw,92px);color:var(--cobalt);font-variant-numeric:tabular-nums}
.vk-big em{font-style:normal;font-weight:500;letter-spacing:0;font-size:.32em;color:var(--muted)}
.vk-note{margin:14px 0 0;max-width:44ch;font-size:15px;line-height:1.6;color:var(--muted)}
.vk-yrs{margin-top:clamp(28px,5vw,40px)}
.vk-yr{display:grid;grid-template-columns:70px 1fr;gap:4px 12px;align-items:baseline;padding:16px 0;border-top:1px solid var(--line);opacity:0;animation:vkFade .9s var(--ease) forwards;animation-delay:var(--d,0ms)}
.vk-yr:last-child{border-bottom:1px solid var(--line)}
.vk-yr span{font-family:var(--display);font-weight:700;font-size:18px}
.vk-yr b{font-family:var(--display);font-weight:700;font-size:clamp(20px,4.2vw,26px);letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.vk-yr small{grid-column:2;font-size:13px;color:var(--muted)}
.vk-facts{margin:20px 0 0;font-size:14px;color:var(--muted)}
.vk-facts b{color:var(--ink)}
.vk-disc{margin:6px 0 0;font-size:13px;color:var(--muted)}
.vk-wait{margin-top:clamp(36px,6vw,56px);max-width:36ch;font-size:15.5px;line-height:1.65;color:var(--muted)}
.vk-bad{margin:0;padding:14px 16px;border-radius:14px;background:#f4f4f4;border-left:3px solid var(--ink);color:var(--ink);font-weight:600;font-size:14.5px;line-height:1.5}
.vk-pop{animation:vkPop .7s var(--ease) both}
.vk-page{display:flex;flex-direction:column;flex:1;animation:vkFade .8s var(--ease) both}
.vk-share{margin-top:22px;display:inline-block;background:none;border:1.5px solid var(--ink);border-radius:99px;padding:12px 24px;font-size:15px;font-weight:700;cursor:pointer;transition:background .35s var(--ease),color .35s var(--ease),transform .35s var(--ease)}
.vk-share:hover{background:var(--ink);color:#fff;transform:translateY(-2px)}
.vk-share:active{transform:scale(.97)}
@keyframes vkPop{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}

@media(prefers-reduced-motion:reduce){
  .vk *,.vk *::before,.vk *::after{animation-duration:.01ms!important;animation-delay:0ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}
  .vk-line>span,.vk-fade,.vk-yr,.vk-rev{transform:none;opacity:1}
  .vk-mark{background-size:100% .07em}
}
`;

/* ------------------------------------------------------------------ */
/* Footer                                                               */
/* ------------------------------------------------------------------ */

function Footer() {
  const [ref, seen] = useReveal();
  return (
    <footer className="vk-foot">
      <div ref={ref} className={seen ? "vk-wrap vk-foot-in vk-rev in" : "vk-wrap vk-foot-in vk-rev"}>
        <p className="vk-credit">
          Designed and Developed by <b>Jayanth Dn</b> and <b>Samartha Gs</b>
        </p>
        <nav aria-label="Legal">
          <a href="/privacy">Privacy Policy</a>
          <a href="/terms">Terms of Service</a>
        </nav>
      </div>
    </footer>
  );
}

/* ------------------------------------------------------------------ */
/* Login                                                                */
/* ------------------------------------------------------------------ */

/* Example only: shows what the tool does. Not real rank data. */
const SAMPLES = [
  { pcm: 228, kcet: 132, rank: [14200, 15600] },
  { pcm: 258, kcet: 151, rank: [4300, 5100] },
  { pcm: 281, kcet: 168, rank: [310, 520] },
];

function Demo() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % SAMPLES.length), 3800);
    return () => clearInterval(id);
  }, []);
  const s = SAMPLES[i];
  const score = (s.pcm / 300) * 50 + (s.kcet / 180) * 50;
  const sc = useCountUp(score, 900);
  const lo = useCountUp(s.rank[0], 1100);
  const hi = useCountUp(s.rank[1], 1100);

  return (
    <div className="vk-demo vk-fade" style={{ "--d": "600ms" }} aria-hidden="true">
      <div className="vk-demo-tag">
        <span className="vk-dot" />
        <span>Example of what you will get</span>
      </div>
      <div className="vk-demo-body">
        <div className="vk-demo-row">
          <span>PCM marks</span>
          <b>{s.pcm} / 300</b>
        </div>
        <div className="vk-demo-row">
          <span>KCET marks</span>
          <b>{s.kcet} / 180</b>
        </div>
        <div className="vk-demo-score">
          <p>Combined score</p>
          <strong>
            {sc.toFixed(2)}
            <small>%</small>
          </strong>
        </div>
        <div className="vk-demo-rank">
          <p>Estimated rank</p>
          <strong>
            {formatNumber(lo)}
            <em>to</em>
            {formatNumber(hi)}
          </strong>
        </div>
      </div>
      <div className="vk-tick">
        <i key={i} />
      </div>
      <p className="vk-demo-note">Sample numbers for illustration only.</p>
    </div>
  );
}

function Login({ onSignIn, busy, error }) {
  return (
    <div className="vk-login vk-grow" style={{ display: "flex", flexDirection: "column" }}>
      <main className="vk-wrap vk-grow vk-login-grid">
        <div>
          <h1 aria-label="Know your KCET rank before counselling.">
            <span className="vk-line" aria-hidden="true">
              <span style={{ "--d": "80ms" }}>Know your</span>
            </span>
            <span className="vk-line" aria-hidden="true">
              <span style={{ "--d": "180ms" }}>
                <em className="vk-mark" style={{ "--d": "1000ms" }}>
                  KCET rank
                </em>
              </span>
            </span>
            <span className="vk-line" aria-hidden="true">
              <span style={{ "--d": "280ms" }}>before counselling.</span>
            </span>
          </h1>

          <p className="vk-lead vk-fade" style={{ "--d": "450ms" }}>
            Type in your PUC and KCET marks and see where you are likely to stand. Your estimate comes from the 2026 and
            2025 KCET rank lists, so you can plan your colleges and courses before option entry begins.
          </p>

          <div className="vk-cta vk-fade" style={{ "--d": "620ms" }}>
            <button type="button" className="vk-google" onClick={onSignIn} disabled={busy}>
              <span>{busy ? "Opening Google" : "Continue with Google"}</span>
            </button>
            <p className="vk-small">One tap sign in. We only use Google to know who you are, and your marks are never saved.</p>

            {!isConfigured && (
              <p className="vk-msg" role="status">
                {configFailed
                  ? "Supabase keys look invalid. Check VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY."
                  : "Supabase is not connected. Add the environment keys to enable sign in."}
              </p>
            )}
            {error && (
              <p className="vk-msg err" role="alert">
                {error}
              </p>
            )}
          </div>

          <ul className="vk-perks vk-fade" style={{ "--d": "780ms" }}>
            <li>Free for every student</li>
            <li>Result in seconds</li>
            <li>Works on phone and laptop</li>
          </ul>
        </div>

        <Demo />
      </main>
      <Footer />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero (welcome)                                                       */
/* ------------------------------------------------------------------ */

function Hero({ user, onSignOut }) {
  const { first, name } = profileOf(user);
  return (
    <section>
      <div className="vk-wrap">
        <div className="vk-top">
          <span>{name}</span>
          <button type="button" className="vk-out" onClick={onSignOut}>
            Sign out
          </button>
        </div>

        <div className="vk-welcome">
          <h1 aria-label={`Hello, ${first}.`}>
            <span className="vk-line" aria-hidden="true">
              <span style={{ "--d": "60ms" }}>Hello,</span>
            </span>
            <span className="vk-line" aria-hidden="true">
              <span style={{ "--d": "170ms" }}>
                <em className="vk-mark" style={{ "--d": "850ms" }}>
                  {first}.
                </em>
              </span>
            </span>
          </h1>

          <p className="vk-fade" style={{ "--d": "480ms" }}>
            Your KCET rank decides which colleges and courses you can aim for. Here you can turn your PUC marks and KCET
            score into an estimated rank, so you can plan your option entry with a clear idea of where you stand.
          </p>

          <ol className="vk-steps vk-fade" style={{ "--d": "680ms" }}>
            <li>
              <i>1</i>
              <span>
                <b>Enter your marks</b>
                Add your Physics, Chemistry and Maths marks, and your KCET score out of 180.
              </span>
            </li>
            <li>
              <i>2</i>
              <span>
                <b>We combine them</b>
                Half the weight goes to your PCM marks and half to your KCET marks.
              </span>
            </li>
            <li>
              <i>3</i>
              <span>
                <b>Compare with past years</b>
                Your score is matched against the 2026 and 2025 rank lists to give a range.
              </span>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Result                                                               */
/* ------------------------------------------------------------------ */

function RankResult({ result }) {
  const est = useMemo(() => combine(result.years), [result.years]);
  const low = useCountUp(est ? est.low : 0, 1300);
  const high = useCountUp(est ? est.high : 0, 1300);
  const [copied, setCopied] = useState(false);

  if (!est) {
    return (
      <p className="vk-bad" role="alert">
        Could not load the rank data. Make sure public/data/2026.txt and public/data/2025.txt are uploaded.
      </p>
    );
  }

  const single = est.low === est.high && !est.open;

  const shareText = est.open
    ? `My estimated KCET rank is around ${formatNumber(est.low)} or beyond (combined score ${result.score.toFixed(2)}%). Checked with VKnow Mentorsis.`
    : single
      ? `My estimated KCET rank is ${formatNumber(est.low)} (combined score ${result.score.toFixed(2)}%). Checked with VKnow Mentorsis.`
      : `My estimated KCET rank is between ${formatNumber(est.low)} and ${formatNumber(est.high)} (combined score ${result.score.toFixed(2)}%). Checked with VKnow Mentorsis.`;

  const onShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ text: shareText });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (e) {
      /* cancelled or blocked */
    }
  };

  return (
    <div className="vk-rank vk-pop">
      <p className="vk-k">Estimated rank</p>
      <p className="vk-big">
        {est.open ? (
          <>
            <em>around</em>
            <span>{formatNumber(low)}</span>
            <em>or beyond</em>
          </>
        ) : single ? (
          <span>{formatNumber(low)}</span>
        ) : (
          <>
            <span>{formatNumber(low)}</span>
            <em>to</em>
            <span>{formatNumber(high)}</span>
          </>
        )}
      </p>
      <p className="vk-note">
        {est.used === 2
          ? "Your rank is most likely between these two numbers, based on both years of data."
          : "This is based on the one year of data that could be loaded."}
      </p>

      <div className="vk-yrs">
        {result.years.map((y, i) => (
          <div className="vk-yr" key={y.year} style={{ "--d": `${250 + i * 120}ms` }}>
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
                ? "Rank file not loaded"
                : y.res.kind === "est"
                  ? "Estimated between two listed scores"
                  : y.res.kind === "exact"
                    ? "Listed rank range for this score"
                    : "Your score is outside this year's list"}
            </small>
          </div>
        ))}
      </div>

      <p className="vk-facts">
        PCM <b>{result.pcm}</b> / 300 &nbsp;&nbsp; KCET <b>{result.kcet}</b> / 180
      </p>
      <p className="vk-disc">An estimate for planning, not an official rank.</p>
      <button type="button" className="vk-share" onClick={onShare}>
        {copied ? "Copied to clipboard" : "Share my result"}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Predictor                                                            */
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
  const [leftRef, leftSeen] = useReveal();
  const [rightRef, rightSeen] = useReveal();

  const ok = (v, max) => v !== "" && Number(v) >= 0 && Number(v) <= max;
  const bad = (v, max) => v !== "" && !ok(v, max);

  const pcmValid = mode === "subject" ? ok(phy, 100) && ok(chem, 100) && ok(maths, 100) : ok(total, 300);
  const valid = pcmValid && ok(kcet, 180);
  const pcm = mode === "subject" ? Number(phy) + Number(chem) + Number(maths) : Number(total);

  // 50% PCM + 50% KCET
  const score = useMemo(() => (valid ? (pcm / 300) * 50 + (Number(kcet) / 180) * 50 : null), [valid, pcm, kcet]);
  const liveScore = useCountUp(score || 0, 500);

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
    if (window.matchMedia && window.matchMedia("(max-width: 919px)").matches) {
      setTimeout(() => {
        if (resultRef.current) resultRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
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

  const field = (label, value, setter, max, step) => (
    <label className={bad(value, max) ? "vk-f bad" : "vk-f"}>
      <span className="vk-lab">{label}</span>
      <input
        className="vk-in"
        type="number"
        inputMode="decimal"
        min="0"
        max={max}
        step={step}
        placeholder="0"
        value={value}
        onChange={(e) => setter(e.target.value)}
        aria-invalid={bad(value, max)}
      />
      {bad(value, max) && <span className="vk-err">Enter 0 to {max}</span>}
    </label>
  );

  return (
    <main className="vk-main">
      <div className="vk-wrap vk-cols">
        <form ref={leftRef} className={leftSeen ? "vk-left vk-rev in" : "vk-left vk-rev"} onSubmit={onSubmit} noValidate>
          <h2>Your marks</h2>
          <p className="vk-sub">Use the marks from your PUC marks card and your KCET result.</p>

          <div className="vk-tabs" style={{ "--i": mode === "subject" ? 0 : 1 }} role="tablist" aria-label="PUC marks format">
            <span className="ind" aria-hidden="true" />
            <button type="button" role="tab" aria-selected={mode === "subject"} className={mode === "subject" ? "on" : ""} onClick={() => setMode("subject")}>
              Subject-wise
            </button>
            <button type="button" role="tab" aria-selected={mode === "total"} className={mode === "total" ? "on" : ""} onClick={() => setMode("total")}>
              Total marks
            </button>
          </div>

          {mode === "subject" ? (
            <div className="vk-row">
              {field("Physics", phy, setPhy, 100)}
              {field("Chemistry", chem, setChem, 100)}
              {field("Maths", maths, setMaths, 100)}
            </div>
          ) : (
            field("PCM total out of 300", total, setTotal, 300)
          )}
          {mode === "subject" && pcmValid && (
            <p className="vk-hint">
              PCM total <b>{pcm}</b> out of 300
            </p>
          )}

          <div className="vk-gap" />
          {field("KCET marks out of 180", kcet, setKcet, 180, "0.25")}

          <button type="submit" className="vk-go" disabled={!valid || busy}>
            <span>{busy ? "Checking rank lists" : "Predict my rank"}</span>
          </button>
          <button type="button" className="vk-clear" onClick={reset}>
            Clear all marks
          </button>
        </form>

        <div
          className={rightSeen ? "vk-right vk-rev in" : "vk-right vk-rev"}
          style={{ "--d": "120ms", scrollMarginTop: 24 }}
          ref={(el) => {
            rightRef.current = el;
            resultRef.current = el;
          }}
        >
          <div className="vk-stick" aria-live="polite">
            <p className="vk-k">Combined score</p>
            <p className={valid ? "vk-live" : "vk-live idle"}>
              {liveScore.toFixed(2)}
              <small>%</small>
            </p>
            <div className="vk-track" aria-hidden="true">
              <i style={{ width: valid ? `${Math.max(2, Math.min(100, score))}%` : "0%" }} />
            </div>

            {out ? (
              <RankResult key={shown} result={out} />
            ) : (
              <p className="vk-wait">Fill in your marks and your estimated rank range will appear here.</p>
            )}
          </div>
        </div>
      </div>
    </main>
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
    body = (
      <div className="vk-page" key="login">
        <Login onSignIn={handleSignIn} busy={busy} error={error} />
      </div>
    );
  } else {
    body = (
      <div className="vk-page" key="app">
        <div className="vk-grow">
          <Hero user={user} onSignOut={handleSignOut} />
          <RankPredictor />
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="vk">
      <style>{CSS}</style>
      <span className="vk-orb a" aria-hidden="true" />
      <span className="vk-orb b" aria-hidden="true" />
      {body}
    </div>
  );
}
