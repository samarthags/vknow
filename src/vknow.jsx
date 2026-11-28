import React, { Fragment, useEffect, useMemo, useRef, useState } from "react";

const Icon = ({ d, ...p }) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" {...p}><path d={d} /></svg>
);
const Arrow = (p) => <Icon d="M5 12h14M13 6l6 6-6 6" {...p} />;
const Chart = (p) => <Icon d="M3 3v18h18M7 15l4-4 3 3 5-6" {...p} />;

/*
  KCET Rank Predictor (single file, styles included).
  Data: public/data/2026.txt and public/data/2025.txt
  Line format: 83.89%<TAB>7342<TAB>7342   (combined %, min rank, max rank)
  Formula:  (PCM / 300) x 50  +  (KCET / 180) x 50
*/
const YEARS = [2026, 2025]; // first = main year shown in the centre
// Tries several paths for the data files, then falls back to the data built into this file.
const urls = (y) => {
  let base = "/";
  try { base = new URL(".", document.baseURI).pathname; } catch (e) { /* ignore */ }
  return [...new Set([`${base}data/${y}.txt`, `/data/${y}.txt`, `data/${y}.txt`])];
};
const fmt = (n) => new Intl.NumberFormat("en-IN").format(Math.round(n));
const calm = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function parse(text) {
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
  let lo = null, hi = null;
  for (const r of rows) {
    if (r[0] <= s) lo = r;
    if (r[0] >= s) { hi = r; break; }
  }
  if (lo[0] === s) return { kind: "exact", a: lo[1], b: lo[2] };
  const t = (s - lo[0]) / (hi[0] - lo[0]);
  return {
    kind: "est",
    a: Math.round(lo[1] + t * (hi[1] - lo[1])),
    b: Math.round(lo[2] + t * (hi[2] - lo[2])),
  };
}

const rangeText = (r) => (r.a === r.b ? fmt(r.a) : `${fmt(r.a)} – ${fmt(r.b)}`);

function useCountUp(target, duration = 1200, delay = 0) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (calm()) { setV(target); return undefined; }
    let raf = 0, start = 0;
    const tick = (now) => {
      if (!start) start = now + delay;
      const p = Math.max(0, Math.min(1, (now - start) / duration));
      setV(target * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay]);
  return v;
}

function Words({ text, start = 0, step = 70 }) {
  return text.split(" ").map((w, i) => (
    <Fragment key={i}>
      <span className="kp-w"><span className="kp-wi" style={{ "--d": `${start + i * step}ms` }}>{w}</span></span>{" "}
    </Fragment>
  ));
}

function Field({ label, suffix, value, onChange, max, step = "any", bad }) {
  return (
    <label className={bad ? "kp-field kp-bad" : "kp-field"}>
      <input className="kp-input" type="number" inputMode="decimal" min="0" max={max} step={step}
        placeholder=" " value={value} onChange={(e) => onChange(e.target.value)} />
      <span className="kp-float">{label}</span>
      <span className="kp-suffix">/ {suffix}</span>
      {bad && <span className="kp-err">Enter a value from 0 to {max}</span>}
    </label>
  );
}

function Result({ r }) {
  const main = r.years.find((y) => y.res && (y.res.kind === "exact" || y.res.kind === "est")) || r.years.find((y) => y.res);
  const edge = main && (main.res.kind === "below" || main.res.kind === "above");
  const centre = main && !edge ? Math.round((main.res.a + main.res.b) / 2) : main ? main.res.edge : 0;
  const rank = useCountUp(centre, 1500, 150);
  const pct = useCountUp(r.score, 1300);
  const [on, setOn] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id); }, []);
  const C = 2 * Math.PI * 52;

  if (!main) return <p className="kp-note kp-warn">Could not load the rank data. Check that data/{YEARS.join(".txt and data/")}.txt are uploaded.</p>;

  return (
    <div className="kp-result">
      <div className="kp-gauge">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle className="kp-gt" cx="60" cy="60" r="52" />
          <circle className="kp-gf" cx="60" cy="60" r="52"
            style={{ strokeDasharray: C, strokeDashoffset: on ? C * (1 - r.score / 100) : C }} />
        </svg>
        <div className="kp-gc"><b>{pct.toFixed(2)}%</b><span>your score</span></div>
      </div>

      <p className="kp-label">{edge ? "Predicted rank" : "Predicted rank"} · {main.year} data</p>
      <p className="kp-big">{edge ? (main.res.kind === "below" ? "Beyond " : "Better than ") : "≈ "}{fmt(rank)}</p>

      <div className="kp-ranges">
        {r.years.map((y) => (
          <div className="kp-range" key={y.year}>
            <span className="kp-yr">{y.year}</span>
            {!y.res ? <b className="kp-rv kp-dim">No data</b>
              : y.res.kind === "below" || y.res.kind === "above"
                ? <b className="kp-rv">{y.res.kind === "below" ? "Beyond " : "Better than "}{fmt(y.res.edge)}</b>
                : <b className="kp-rv">{rangeText(y.res)}</b>}
            <small>{!y.res ? "File not loaded" : y.res.kind === "est" ? "Interpolated range" : y.res.kind === "exact" ? "Rank range for this score" : "Outside the data"}</small>
          </div>
        ))}
      </div>

      <p className="kp-text">
        {r.years.filter((y) => y.res && y.res.a != null).map((y) => (
          <span key={y.year}>In <b>{y.year}</b>, this score came in at rank <b>{rangeText(y.res)}</b>. </span>
        ))}
      </p>
      <div className="kp-facts">
        <span>PCM {r.pcm} / 300</span><span>KCET {r.kcet} / 180</span>
      </div>
      <p className="kp-note">An estimate for planning only, not an official KEA rank.</p>
    </div>
  );
}

export default function KcetRankPredictor() {
  const [mode, setMode] = useState("subject");
  const [phy, setPhy] = useState(""), [chem, setChem] = useState(""), [maths, setMaths] = useState("");
  const [total, setTotal] = useState(""), [kcet, setKcet] = useState("");
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  const [shown, setShown] = useState(0);
  const cache = useRef({});
  const outRef = useRef(null);

  const ok = (v, max) => v !== "" && Number(v) >= 0 && Number(v) <= max;
  const bad = (v, max) => v !== "" && !ok(v, max);
  const pcmValid = mode === "subject" ? ok(phy, 100) && ok(chem, 100) && ok(maths, 100) : ok(total, 300);
  const valid = pcmValid && ok(kcet, 180);
  const pcm = mode === "subject" ? Number(phy) + Number(chem) + Number(maths) : Number(total);
  const score = useMemo(() => (valid ? (pcm / 300) * 50 + (Number(kcet) / 180) * 50 : null), [valid, pcm, kcet]);

  const load = async (year) => {
    if (cache.current[year]) return cache.current[year];
    let rows = [];
    for (const url of urls(year)) {
      try {
        const res = await fetch(url, { cache: "no-cache" });
        if (!res.ok) continue;
        rows = parse(await res.text());
        if (rows.length) break;
      } catch (e) { /* try next path */ }
    }
    if (!rows.length && FALLBACK[year]) rows = parse(FALLBACK[year]);
    if (!rows.length) throw new Error("missing");
    cache.current[year] = rows;
    return rows;
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    const s100 = Math.round(score * 100);
    const years = await Promise.all(
      YEARS.map(async (year) => {
        try { return { year, res: lookup(await load(year), s100) }; } catch { return { year, res: null }; }
      })
    );
    setOut({ score, pcm, kcet: Number(kcet), years });
    setShown((n) => n + 1);
    setBusy(false);
    if (window.innerWidth < 900) requestAnimationFrame(() => outRef.current?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" }));
  };

  return (
    <div className="kp">
      <style>{CSS}</style>
      <div className="kp-wrap">
        <header className="kp-head">
          <span className="kp-mark">vknow<i /></span>
          <h1 className="kp-title">
            <span className="kp-line"><Words text="Know your rank." start={80} /></span>
            <span className="kp-line kp-serif"><Words text="Plan your college." start={340} /></span>
          </h1>
          <p className="kp-sub kp-fade" style={{ "--d": "700ms" }}>
            Your PCM and KCET marks count 50/50. We match your score against real KCET 2026 and 2025 rank lists.
          </p>
        </header>

        <div className="kp-split">
          <form className="kp-card kp-rise" style={{ "--d": "250ms" }} onSubmit={submit} noValidate>
            <p className="kp-label">PUC marks (PCM)</p>
            <div className="kp-seg" style={{ "--i": mode === "subject" ? 0 : 1 }}>
              <span className="kp-seg-ind" />
              <button type="button" className={mode === "subject" ? "on" : ""} onClick={() => setMode("subject")}>Subject-wise</button>
              <button type="button" className={mode === "total" ? "on" : ""} onClick={() => setMode("total")}>Total marks</button>
            </div>

            {mode === "subject" ? (
              <div className="kp-three">
                <Field label="Physics" suffix="100" max={100} value={phy} onChange={setPhy} bad={bad(phy, 100)} />
                <Field label="Chemistry" suffix="100" max={100} value={chem} onChange={setChem} bad={bad(chem, 100)} />
                <Field label="Maths" suffix="100" max={100} value={maths} onChange={setMaths} bad={bad(maths, 100)} />
              </div>
            ) : (
              <Field label="PCM total" suffix="300" max={300} value={total} onChange={setTotal} bad={bad(total, 300)} />
            )}
            {mode === "subject" && pcmValid && <p className="kp-hint">PCM total: <b>{pcm}</b> / 300</p>}

            <p className="kp-label kp-gap">KCET marks</p>
            <Field label="Total KCET marks" suffix="180" max={180} value={kcet} onChange={setKcet} bad={bad(kcet, 180)} />

            <button type="submit" className="kp-btn" disabled={!valid || busy}>
              {busy ? <span className="kp-spin" /> : null}
              <span>{busy ? "Fetching data" : "Predict my rank"}</span>
              <Arrow className="kp-nudge" aria-hidden="true" />
            </button>
          </form>

          <div ref={outRef} className="kp-card kp-soft kp-rise" style={{ "--d": "350ms" }} aria-live="polite">
            {out ? <Result key={shown} r={out} /> : (
              <div className="kp-empty">
                <span className="kp-ei"><Chart aria-hidden="true" /></span>
                <p><b>Your rank shows up here</b></p>
                <p>Enter your marks and tap Predict.</p>
              </div>
            )}
          </div>
        </div>
        <p className="kp-foot">Developed for KCET aspirants · Data: KEA 2026 &amp; 2025</p>
      </div>
    </div>
  );
}

const CSS = `
.kp{--bg:#f6f4ef;--card:#fff;--soft:#efece4;--tx:#15171c;--mut:#6b6f7a;--bd:#e2ded3;--ac:#2f4bd8;--dk:#15171c;--dkt:#fff;--bad:#c92a2a;
min-height:100vh;background:var(--bg);color:var(--tx);font-family:Inter,system-ui,-apple-system,Segoe UI,sans-serif;padding:max(28px,env(safe-area-inset-top)) 18px max(32px,env(safe-area-inset-bottom));-webkit-font-smoothing:antialiased}
@media(prefers-color-scheme:dark){.kp{--bg:#0e1015;--card:#171a22;--soft:#1d212b;--tx:#f1f2f6;--mut:#9aa0b0;--bd:#2a2f3c;--ac:#8aa0ff;--dk:#f1f2f6;--dkt:#0e1015;--bad:#ff8787}}
.kp *{box-sizing:border-box}.kp-wrap{max-width:1040px;margin:0 auto}
.kp-mark{font-weight:800;font-size:20px;letter-spacing:-.5px}.kp-mark i{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--ac);margin-left:3px}
.kp-title{font-size:clamp(34px,6vw,60px);line-height:1.05;letter-spacing:-1.5px;margin:22px 0 12px;font-weight:700}
.kp-line{display:block}.kp-serif{font-family:"Iowan Old Style",Georgia,serif;font-style:italic;font-weight:400;color:var(--ac)}
.kp-w{display:inline-block;overflow:hidden;vertical-align:top;padding-bottom:.12em}
.kp-wi{display:inline-block;transform:translateY(110%);animation:kpUp .8s cubic-bezier(.22,1,.36,1) forwards;animation-delay:var(--d)}
.kp-sub{color:var(--mut);max-width:520px;line-height:1.55;margin:0 0 28px}
.kp-fade{opacity:0;animation:kpFade .8s ease forwards;animation-delay:var(--d)}
.kp-rise{opacity:0;transform:translateY(18px);animation:kpRise .8s cubic-bezier(.22,1,.36,1) forwards;animation-delay:var(--d)}
.kp-split{display:grid;gap:16px}@media(min-width:900px){.kp-split{grid-template-columns:1fr 1.1fr;align-items:start}}
.kp-card{background:var(--card);border:1px solid var(--bd);border-radius:22px;padding:24px}.kp-soft{background:var(--soft);min-height:340px}
.kp-label{font-size:12px;font-weight:700;letter-spacing:.8px;text-transform:uppercase;color:var(--mut);margin:0 0 10px}.kp-gap{margin-top:24px}
.kp-seg{position:relative;display:grid;grid-template-columns:1fr 1fr;background:var(--soft);border-radius:12px;padding:4px;margin-bottom:14px}
.kp-seg-ind{position:absolute;top:4px;bottom:4px;left:4px;width:calc(50% - 4px);background:var(--card);border-radius:9px;box-shadow:0 1px 4px rgba(0,0,0,.12);transform:translateX(calc(var(--i)*100%));transition:transform .45s cubic-bezier(.22,1,.36,1)}
.kp-seg button{position:relative;z-index:1;background:none;border:0;padding:10px;font-weight:600;font-size:14px;font-family:inherit;color:var(--mut);cursor:pointer;transition:color .3s}.kp-seg button.on{color:var(--tx)}
.kp-three{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.kp-field{position:relative;display:block;margin-bottom:6px}
.kp-input{width:100%;height:58px;padding:22px 44px 6px 14px;font-weight:600;font-size:18px;font-family:inherit;color:var(--tx);background:var(--bg);border:1.5px solid var(--bd);border-radius:14px;transition:border-color .25s,box-shadow .25s;-moz-appearance:textfield}
.kp-input::-webkit-outer-spin-button,.kp-input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
.kp-input:focus{outline:0;border-color:var(--ac);box-shadow:0 0 0 4px color-mix(in srgb,var(--ac) 18%,transparent)}
.kp-float{position:absolute;left:15px;top:19px;font-size:15px;color:var(--mut);pointer-events:none;transition:all .22s cubic-bezier(.22,1,.36,1);transform-origin:left}
.kp-input:focus+.kp-float,.kp-input:not(:placeholder-shown)+.kp-float{top:8px;font-size:11px;font-weight:700;letter-spacing:.4px;text-transform:uppercase}
.kp-suffix{position:absolute;right:12px;top:20px;font-size:12px;color:var(--mut);pointer-events:none}
.kp-bad .kp-input{border-color:var(--bad)}.kp-err{display:block;color:var(--bad);font-size:12px;margin:5px 2px 0}
.kp-hint{font-size:13px;color:var(--mut);margin:6px 2px 0}.kp-hint b{color:var(--tx)}
.kp-btn{width:100%;margin-top:22px;height:56px;display:flex;align-items:center;justify-content:center;gap:10px;background:var(--dk);color:var(--dkt);border:0;border-radius:16px;font-weight:700;font-size:16px;font-family:inherit;cursor:pointer;transition:transform .25s,opacity .25s}
.kp-btn:hover:not(:disabled){transform:translateY(-2px)}.kp-btn:active:not(:disabled){transform:scale(.98)}.kp-btn:disabled{opacity:.4;cursor:not-allowed}
.kp-nudge{transition:transform .3s}.kp-btn:hover:not(:disabled) .kp-nudge{transform:translateX(4px)}
.kp-spin{width:16px;height:16px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:kpSpin .7s linear infinite}
.kp-empty{height:100%;min-height:290px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;color:var(--mut);gap:4px}
.kp-empty p{margin:0;font-size:14px}.kp-empty b{color:var(--tx);font-size:16px}
.kp-ei{width:54px;height:54px;border-radius:16px;background:var(--card);display:grid;place-items:center;font-size:20px;color:var(--ac);margin-bottom:10px}
.kp-result{text-align:center;animation:kpFade .5s ease}
.kp-gauge{position:relative;width:132px;height:132px;margin:0 auto 14px}.kp-gauge svg{transform:rotate(-90deg);width:100%;height:100%}
.kp-gt{fill:none;stroke:var(--bd);stroke-width:8}.kp-gf{fill:none;stroke:var(--ac);stroke-width:8;stroke-linecap:round;transition:stroke-dashoffset 1.6s cubic-bezier(.22,1,.36,1)}
.kp-gc{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center}.kp-gc b{font-size:22px;letter-spacing:-.5px}.kp-gc span{font-size:11px;color:var(--mut)}
.kp-result .kp-label{margin-bottom:2px}
.kp-big{font-size:clamp(44px,9vw,64px);font-weight:800;letter-spacing:-2px;line-height:1.05;margin:0 0 18px;color:var(--ac);font-variant-numeric:tabular-nums}
.kp-ranges{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.kp-range{background:var(--card);border-radius:16px;padding:14px 10px;display:flex;flex-direction:column;gap:3px;animation:kpRise .7s cubic-bezier(.22,1,.36,1) both}.kp-range:nth-child(2){animation-delay:.12s}
.kp-yr{font-family:"Iowan Old Style",Georgia,serif;font-style:italic;font-size:20px;color:var(--ac)}
.kp-rv{font-size:clamp(15px,3.6vw,19px);letter-spacing:-.3px;font-variant-numeric:tabular-nums}.kp-dim{color:var(--mut)}.kp-range small{font-size:11px;color:var(--mut)}
.kp-text{font-size:14px;line-height:1.6;color:var(--mut);margin:16px 0 0}.kp-text b{color:var(--tx)}
.kp-facts{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}.kp-facts span{font-size:12px;font-weight:600;background:var(--card);border-radius:99px;padding:6px 12px}
.kp-note{font-size:12px;color:var(--mut);margin:14px 0 0}.kp-warn{color:var(--bad);font-size:14px}
.kp-foot{text-align:center;color:var(--mut);font-size:12px;margin:26px 0 0}
@keyframes kpUp{to{transform:none}}@keyframes kpFade{to{opacity:1}}@keyframes kpRise{to{opacity:1;transform:none}}@keyframes kpSpin{to{transform:rotate(360deg)}}
@media(prefers-reduced-motion:reduce){.kp *{animation-duration:.01ms!important;animation-delay:0ms!important;transition-duration:.01ms!important}}
`;

// Built-in copy of the data (used only if the .txt files cannot be fetched)
const FALLBACK = {"2026":"31.56%\t282517\t282519\n32.89%\t282291\t282291\n33.33%\t282132\t282132\n33.50%\t282066\t282066\n33.56%\t282039\t282039\n33.72%\t281957\t281957\n34.00%\t281799\t281809\n34.06%\t281770\t281780\n34.17%\t281709\t281710\n34.28%\t281605\t281628\n34.33%\t281595\t281595\n34.44%\t281481\t281481\n34.56%\t281368\t281380\n34.72%\t281212\t281212\n34.83%\t281119\t281119\n34.89%\t281038\t281038\n35.00%\t280962\t280962\n35.06%\t280892\t280911\n35.11%\t280820\t280836\n35.22%\t280644\t280661\n35.50%\t280346\t280346\n35.56%\t280217\t280246\n35.67%\t280076\t280076\n35.78%\t279862\t279862\n35.83%\t279788\t279788\n35.89%\t279714\t279725\n35.94%\t279560\t279560\n36.00%\t279468\t279537\n36.11%\t279317\t279317\n36.17%\t279185\t279185\n36.22%\t279118\t279118\n36.44%\t278612\t278633\n36.50%\t278544\t278544\n36.56%\t278435\t278447\n36.61%\t278237\t278237\n36.67%\t278173\t278173\n36.72%\t278016\t278016\n36.78%\t277851\t277904\n36.83%\t277685\t277780\n36.89%\t277580\t277606\n36.94%\t277486\t277486\n37.00%\t277337\t277337\n37.11%\t277044\t277044\n37.17%\t276866\t276906\n37.22%\t276711\t276817\n37.28%\t276544\t276659\n37.33%\t276411\t276411\n37.39%\t276305\t276305\n37.44%\t276048\t276192\n37.50%\t275915\t276002\n37.56%\t275716\t275793\n37.61%\t275585\t275665\n37.67%\t275425\t275425\n37.72%\t275248\t275260\n37.78%\t275052\t275151\n37.83%\t274860\t274979\n37.89%\t274684\t274753\n37.94%\t274536\t274623\n38.00%\t274362\t274469\n38.06%\t274124\t274182\n38.11%\t273915\t273960\n38.17%\t273731\t273851\n38.22%\t273558\t273558\n38.28%\t273479\t273504\n38.33%\t273133\t273234\n38.39%\t273022\t273022\n38.44%\t272786\t272863\n38.50%\t272581\t272620\n38.61%\t272099\t272099\n38.67%\t271863\t272027\n38.72%\t271743\t271743\n38.78%\t271464\t271464\n38.83%\t271293\t271293\n38.94%\t270873\t270873\n39.00%\t270677\t270809\n39.06%\t270434\t270527\n39.11%\t270210\t270295\n39.17%\t269948\t270024\n39.22%\t269839\t269898\n39.28%\t269522\t269657\n39.33%\t269312\t269312\n39.39%\t268982\t269181\n39.44%\t268803\t268877\n39.50%\t268484\t268700\n39.56%\t268258\t268394\n39.61%\t267995\t268149\n39.67%\t267765\t267765\n39.72%\t267464\t267502\n39.78%\t267406\t267417\n39.83%\t266942\t267130\n39.89%\t266698\t266892\n39.94%\t266458\t266622\n40.00%\t266207\t266392\n40.06%\t265997\t266192\n40.11%\t265700\t265781\n40.17%\t265448\t265694\n40.22%\t265277\t265338\n40.28%\t264982\t265169\n40.33%\t264704\t264921\n40.39%\t264444\t264444\n40.44%\t264159\t264397\n40.50%\t263880\t264125\n40.56%\t263601\t263855\n40.61%\t263387\t263515\n40.67%\t263002\t263222\n40.72%\t262749\t262942\n40.78%\t262624\t262718\n40.83%\t262179\t262444\n40.89%\t262134\t262134\n40.94%\t261586\t261855\n41.00%\t261297\t261485\n41.06%\t261012\t261185\n41.11%\t260774\t260988\n41.17%\t260426\t260658\n41.22%\t260152\t260313\n41.28%\t259885\t260109\n41.33%\t259520\t259776\n41.39%\t259217\t259471\n41.44%\t259011\t259188\n41.50%\t258707\t258707\n41.56%\t258396\t258529\n41.61%\t258062\t258261\n41.67%\t257863\t257903\n41.72%\t257508\t257688\n41.78%\t257241\t257333\n41.83%\t256879\t257148\n41.89%\t256528\t256698\n41.94%\t256206\t256437\n42.00%\t255919\t256152\n42.06%\t255591\t255845\n42.11%\t255365\t255404\n42.17%\t254965\t255253\n42.22%\t254658\t254924\n42.28%\t254412\t254605\n42.33%\t254021\t254213\n42.39%\t253683\t253954\n42.44%\t253337\t253644\n42.50%\t252986\t253289\n42.56%\t252825\t252972\n42.61%\t252409\t252619\n42.67%\t252048\t252281\n42.72%\t251706\t251971\n42.78%\t251389\t251628\n42.83%\t251023\t251317\n42.89%\t250768\t250969\n42.94%\t250394\t250603\n43.00%\t249997\t250096\n43.06%\t249923\t249923\n43.11%\t249298\t249608\n43.17%\t248990\t249079\n43.22%\t248679\t248846\n43.28%\t248348\t248619\n43.33%\t247963\t248271\n43.39%\t247714\t247914\n43.44%\t247332\t247570\n43.50%\t246908\t247213\n43.56%\t246617\t246871\n43.61%\t246209\t246465\n43.67%\t245883\t246185\n43.72%\t245652\t245652\n43.78%\t245221\t245423\n43.83%\t244826\t245025\n43.89%\t244663\t244799\n43.94%\t244364\t244460\n44.00%\t243777\t244115\n44.06%\t243625\t243625\n44.11%\t243092\t243389\n44.17%\t242661\t242923\n44.22%\t242402\t242626\n44.28%\t241989\t242294\n44.33%\t241562\t241947\n44.39%\t241222\t241525\n44.44%\t240879\t241032\n44.50%\t240531\t240538\n44.56%\t240140\t240463\n44.61%\t239865\t240101\n44.67%\t239488\t239760\n44.72%\t239100\t239388\n44.78%\t238683\t239025\n44.83%\t238425\t238623\n44.89%\t238050\t238268\n44.94%\t237660\t237935\n45.00%\t237403\t237424\n45.06%\t236946\t237218\n45.11%\t236511\t236868\n45.17%\t236156\t236473\n45.22%\t235828\t236043\n45.28%\t235437\t235782\n45.33%\t235012\t235365\n45.39%\t234711\t234964\n45.44%\t234293\t234481\n45.50%\t233838\t234221\n45.56%\t233481\t233756\n45.61%\t233089\t233386\n45.67%\t232666\t233006\n45.72%\t232266\t232631\n45.78%\t231908\t232232\n45.83%\t231545\t231776\n45.89%\t231209\t231407\n45.94%\t230909\t231022\n46.00%\t230280\t230560\n46.06%\t229864\t230208\n46.11%\t229479\t229752\n46.17%\t229050\t229398\n46.22%\t228601\t228896\n46.28%\t228164\t228462\n46.33%\t227950\t228126\n46.39%\t227397\t227773\n46.44%\t227060\t227357\n46.50%\t226530\t226846\n46.56%\t226208\t226379\n46.61%\t225842\t226086\n46.67%\t225394\t225649\n46.72%\t224928\t225179\n46.78%\t224510\t224654\n46.83%\t224087\t224385\n46.89%\t223644\t223928\n46.94%\t223243\t223597\n47.00%\t223104\t223169\n47.06%\t222369\t222768\n47.11%\t221944\t222240\n47.17%\t221541\t221926\n47.22%\t221145\t221322\n47.28%\t220774\t221112\n47.33%\t220427\t220695\n47.39%\t219895\t220205\n47.44%\t219420\t219873\n47.50%\t219031\t219359\n47.56%\t218568\t218930\n47.61%\t218189\t218510\n47.67%\t217717\t218021\n47.72%\t217305\t217704\n47.78%\t216830\t217184\n47.83%\t216511\t216802\n47.89%\t216036\t216394\n47.94%\t215702\t216000\n48.00%\t215261\t215566\n48.06%\t214984\t215166\n48.11%\t214440\t214664\n48.22%\t213513\t216015\n48.28%\t213067\t213377\n48.33%\t212747\t213019\n48.39%\t212322\t212570\n48.44%\t211960\t212072\n48.50%\t211457\t211603\n48.56%\t210928\t211214\n48.61%\t210577\t210897\n48.67%\t210024\t210428\n48.72%\t209620\t209912\n48.78%\t209153\t209358\n48.83%\t208751\t209092\n48.89%\t208425\t208585\n48.94%\t207933\t208200\n49.00%\t207322\t207757\n49.06%\t206896\t207244\n49.11%\t206446\t206740\n49.17%\t205903\t206225\n49.22%\t205443\t205775\n49.28%\t204992\t205307\n49.33%\t204510\t204917\n49.39%\t204067\t204473\n49.44%\t203654\t203950\n49.50%\t203163\t203520\n49.56%\t202801\t203066\n49.61%\t202428\t202568\n49.67%\t201764\t202149\n49.72%\t201409\t201667\n49.78%\t200895\t201274\n49.83%\t200420\t200793\n49.89%\t199999\t200307\n49.94%\t199637\t199864\n50.00%\t199267\t199400\n50.06%\t198584\t198786\n50.17%\t197854\t203309\n50.22%\t197173\t197468\n50.28%\t196690\t197112\n50.33%\t196240\t196681\n50.39%\t195737\t196195\n50.44%\t195319\t195655\n50.50%\t194842\t195267\n50.56%\t194414\t194795\n50.61%\t193885\t194339\n50.67%\t193415\t193863\n50.72%\t192980\t193402\n50.78%\t192535\t192957\n50.89%\t191618\t200204\n50.94%\t191117\t191566\n51.00%\t190712\t191054\n51.06%\t190214\t190651\n51.11%\t189758\t190116\n51.22%\t188923\t196144\n51.28%\t188353\t188791\n51.33%\t187876\t188261\n51.39%\t187401\t187840\n51.44%\t187139\t187322\n51.50%\t186517\t186816\n51.56%\t185962\t186375\n51.61%\t185558\t185944\n51.72%\t184606\t194728\n51.78%\t184192\t184576\n51.83%\t183714\t184102\n51.89%\t183216\t183565\n51.94%\t182937\t183161\n52.00%\t182389\t182694\n52.06%\t181858\t182174\n52.11%\t181417\t181820\n52.17%\t180837\t181329\n52.22%\t180394\t180609\n52.28%\t179934\t180116\n52.33%\t179367\t179782\n52.39%\t178873\t179228\n52.44%\t178393\t178690\n52.50%\t177821\t178260\n52.56%\t177436\t177559\n52.61%\t176839\t177294\n52.67%\t176507\t176824\n52.72%\t175907\t176301\n52.78%\t175471\t175728\n52.83%\t175053\t175347\n52.89%\t174517\t174914\n52.94%\t174005\t174324\n53.00%\t173509\t173916\n53.06%\t173082\t173428\n53.11%\t172532\t172835\n53.17%\t172052\t172406\n53.22%\t171633\t171949\n53.28%\t171254\t171420\n53.33%\t170668\t171004\n53.39%\t170131\t170462\n53.44%\t169610\t169939\n53.50%\t169115\t169418\n53.56%\t168607\t169024\n53.61%\t168147\t168555\n53.67%\t167604\t167992\n53.72%\t167093\t167540\n53.83%\t166067\t179663\n53.89%\t165618\t174665\n53.94%\t165058\t165515\n54.00%\t164605\t164992\n54.06%\t164069\t164500\n54.11%\t163661\t164026\n54.17%\t163109\t163476\n54.22%\t162602\t163026\n54.28%\t162113\t162490\n54.33%\t161610\t162065\n54.39%\t161177\t161592\n54.44%\t160602\t161012\n54.50%\t160168\t160527\n54.56%\t159625\t159735\n54.61%\t159123\t159514\n54.67%\t158599\t159064\n54.72%\t158138\t158577\n54.78%\t157642\t158048\n54.83%\t157116\t157582\n54.89%\t156657\t157090\n54.94%\t156137\t156458\n55.00%\t155613\t156050\n55.06%\t155114\t155571\n55.11%\t154646\t155022\n55.17%\t154087\t154543\n55.22%\t153591\t153910\n55.33%\t152524\t155845\n55.39%\t152171\t152477\n55.44%\t151475\t151961\n55.50%\t150949\t151325\n55.56%\t150478\t150838\n55.61%\t149941\t150398\n55.67%\t149465\t149870\n55.72%\t148986\t149385\n55.78%\t148521\t148521\n55.83%\t148052\t148461\n55.89%\t147451\t147935\n55.94%\t146890\t147435\n56.00%\t146357\t146874\n56.06%\t145832\t146315\n56.11%\t145331\t145781\n56.17%\t144900\t145254\n56.22%\t144400\t144799\n56.28%\t143934\t144280\n56.33%\t143285\t143741\n56.44%\t142265\t148545\n56.50%\t141792\t142185\n56.56%\t141305\t141372\n56.61%\t140679\t141165\n56.67%\t140194\t140521\n56.72%\t139585\t139969\n56.78%\t139131\t139547\n56.83%\t138677\t138988\n56.89%\t138088\t138500\n56.94%\t137563\t138028\n57.00%\t137020\t137524\n57.06%\t136554\t136976\n57.11%\t136131\t136489\n57.17%\t135620\t136008\n57.22%\t135071\t135475\n57.28%\t134570\t134939\n57.39%\t133488\t143160\n57.44%\t132904\t139512\n57.50%\t132418\t132818\n57.56%\t131842\t132326\n57.61%\t131451\t131747\n57.67%\t130820\t131243\n57.72%\t130283\t130701\n57.78%\t129736\t130167\n57.83%\t129170\t129653\n57.89%\t128665\t129157\n57.94%\t128103\t128644\n58.00%\t127584\t128028\n58.06%\t127162\t127553\n58.11%\t126535\t126979\n58.17%\t126067\t126462\n58.22%\t125525\t125877\n58.33%\t124414\t124838\n58.39%\t123924\t124385\n58.44%\t123579\t123863\n58.50%\t122896\t123318\n58.56%\t122640\t122829\n58.61%\t121998\t122370\n58.67%\t121433\t121902\n58.72%\t121027\t121383\n58.78%\t120466\t120876\n58.83%\t119940\t120339\n58.89%\t119454\t119812\n58.94%\t118909\t119145\n59.00%\t118502\t118764\n59.06%\t117961\t118340\n59.11%\t117382\t117689\n59.17%\t116812\t117232\n59.22%\t116280\t116754\n59.28%\t115740\t116182\n59.33%\t115226\t115699\n59.39%\t114780\t115189\n59.44%\t114271\t114714\n59.56%\t113329\t117918\n59.61%\t112915\t113181\n59.78%\t111310\t111713\n59.83%\t110900\t111208\n59.89%\t110368\t110779\n59.94%\t109937\t110316\n60.00%\t109335\t109771\n60.06%\t108971\t109287\n60.11%\t108347\t108747\n60.17%\t108040\t108275\n60.22%\t107388\t107790\n60.28%\t106929\t107302\n60.33%\t106379\t106672\n60.39%\t105913\t106277\n60.50%\t104852\t105304\n60.56%\t104529\t104778\n60.61%\t103922\t104312\n60.67%\t103379\t103849\n60.72%\t102983\t103327\n60.78%\t102418\t102809\n60.83%\t101871\t102247\n60.89%\t101403\t101779\n60.94%\t100971\t101259\n61.00%\t100364\t100761\n61.06%\t99873\t100256\n61.11%\t99471\t99840\n61.22%\t98367\t105959\n61.28%\t97907\t98275\n61.33%\t97676\t97755\n61.39%\t96953\t97129\n61.44%\t96444\t96901\n61.50%\t95994\t96398\n61.56%\t95509\t95837\n61.61%\t95060\t95451\n61.67%\t94610\t94889\n61.72%\t94087\t94470\n61.78%\t93624\t94073\n61.83%\t93193\t93487\n61.89%\t92641\t93102\n61.94%\t92299\t92499\n62.00%\t91667\t92110\n62.06%\t91214\t91651\n62.11%\t90731\t91118\n62.17%\t90390\t90663\n62.22%\t89865\t90255\n62.28%\t89418\t89808\n62.33%\t88950\t89336\n62.39%\t88513\t88941\n62.44%\t88056\t88236\n62.50%\t87580\t87954\n62.56%\t87210\t87530\n62.61%\t86670\t87050\n62.67%\t86166\t86581\n62.72%\t85743\t86128\n62.78%\t85234\t85573\n62.83%\t84863\t84923\n62.89%\t84413\t84740\n62.94%\t83954\t84267\n63.00%\t83399\t83800\n63.06%\t82997\t83349\n63.11%\t82519\t82774\n63.17%\t82221\t82478\n63.28%\t81358\t84102\n63.33%\t80867\t81133\n63.39%\t80435\t80715\n63.44%\t80171\t80404\n63.61%\t78809\t79041\n63.67%\t78378\t78751\n63.72%\t78041\t78344\n63.78%\t77590\t77855\n63.83%\t76113\t77551\n63.94%\t76329\t76727\n64.00%\t76012\t76285\n64.06%\t75719\t75901\n64.17%\t74711\t75071\n64.22%\t74324\t74653\n64.28%\t74082\t74251\n64.33%\t73497\t73797\n64.39%\t73133\t73414\n64.44%\t72688\t73050\n64.50%\t72295\t72670\n64.56%\t71960\t72187\n64.61%\t71479\t71891\n64.67%\t71093\t71462\n64.72%\t70755\t70984\n64.78%\t70438\t70661\n64.83%\t69970\t70258\n64.89%\t69538\t69783\n64.94%\t69269\t69406\n65.00%\t68765\t69032\n65.06%\t68313\t68622\n65.11%\t67902\t68281\n65.17%\t67565\t67891\n65.22%\t67205\t67556\n65.28%\t66845\t67067\n65.33%\t66419\t66770\n65.39%\t66116\t66362\n65.44%\t65846\t66070\n65.50%\t65416\t65680\n65.56%\t65109\t65318\n65.61%\t64622\t64926\n65.67%\t64216\t64530\n65.72%\t63959\t64161\n65.78%\t63689\t63808\n65.83%\t63170\t63463\n65.89%\t62946\t63078\n65.94%\t62545\t62703\n66.00%\t62115\t62273\n66.06%\t61745\t62077\n66.11%\t61449\t61735\n66.17%\t61171\t61319\n66.22%\t60776\t61068\n66.28%\t60597\t60704\n66.33%\t60076\t60228\n66.39%\t59781\t60048\n66.44%\t59360\t59592\n66.50%\t59116\t59334\n66.56%\t58719\t58966\n66.61%\t58325\t58629\n66.67%\t58006\t58312\n66.72%\t57693\t57927\n66.78%\t57427\t57608\n66.83%\t56967\t57271\n66.89%\t56714\t56955\n66.94%\t56446\t56553\n67.00%\t56044\t56263\n67.06%\t55663\t55946\n67.11%\t55341\t55599\n67.17%\t54982\t55267\n67.22%\t54709\t54941\n67.44%\t53405\t53647\n67.50%\t53198\t53281\n67.56%\t52888\t53080\n67.61%\t52612\t52802\n67.67%\t52320\t52426\n67.72%\t51935\t52194\n67.78%\t51695\t51872\n67.83%\t51407\t51564\n67.89%\t51296\t51331\n67.94%\t50880\t51037\n68.00%\t50643\t50780\n68.11%\t49931\t53656\n68.17%\t49682\t49892\n68.22%\t49483\t49561\n68.28%\t49123\t49236\n68.33%\t48800\t49044\n68.44%\t48323\t48394\n68.50%\t48032\t48221\n68.56%\t47815\t47915\n68.61%\t47553\t47628\n68.67%\t47215\t47390\n68.72%\t47004\t47112\n68.78%\t46664\t46761\n68.83%\t46404\t46579\n68.89%\t46158\t46201\n68.94%\t45872\t46031\n69.00%\t45588\t45755\n69.06%\t45331\t45521\n69.11%\t44969\t45212\n69.17%\t44933\t44961\n69.22%\t44439\t44629\n69.28%\t44219\t44336\n69.33%\t43976\t44022\n69.39%\t43723\t43868\n69.44%\t43515\t43610\n69.50%\t43171\t43355\n69.56%\t42953\t43068\n69.61%\t42731\t42781\n69.67%\t42386\t42610\n69.72%\t42182\t42339\n69.78%\t41871\t42110\n69.83%\t41732\t41742\n69.89%\t41523\t41523\n69.94%\t41171\t41385\n70.00%\t40942\t41007\n70.06%\t40896\t40912\n70.11%\t40506\t40602\n70.17%\t40415\t40415\n70.22%\t40038\t40228\n70.28%\t39926\t40013\n70.33%\t39665\t39750\n70.39%\t39455\t39539\n70.44%\t39128\t39235\n70.50%\t38903\t39006\n70.56%\t38733\t38835\n70.61%\t38488\t38633\n70.67%\t38232\t38423\n70.72%\t38015\t38147\n70.78%\t37866\t37930\n70.83%\t37537\t37584\n70.89%\t37441\t37462\n70.94%\t37125\t37247\n71.00%\t36948\t36989\n71.06%\t36744\t36789\n71.11%\t36456\t36646\n71.17%\t36308\t36421\n71.22%\t36089\t36244\n71.28%\t35865\t35992\n71.33%\t35596\t35807\n71.39%\t35463\t35568\n71.44%\t35206\t35382\n71.50%\t34998\t35145\n71.56%\t34783\t34967\n71.61%\t34578\t34748\n71.67%\t34368\t34414\n71.72%\t34251\t34254\n71.78%\t33992\t34066\n71.83%\t33826\t33948\n71.89%\t33659\t33659\n71.94%\t33465\t33515\n72.00%\t33288\t33381\n72.06%\t33063\t33158\n72.11%\t32852\t32959\n72.17%\t32613\t32763\n72.28%\t32213\t32351\n72.33%\t32001\t32099\n72.44%\t31693\t31790\n72.50%\t31469\t31539\n72.61%\t31123\t31246\n72.67%\t30937\t31067\n72.72%\t30795\t30857\n72.78%\t30657\t30693\n72.83%\t30382\t30487\n72.89%\t30206\t30221\n72.94%\t30084\t30084\n73.00%\t29847\t29991\n73.06%\t29743\t29788\n73.11%\t29526\t29626\n73.17%\t29296\t29399\n73.22%\t29175\t29224\n73.28%\t29038\t29061\n73.33%\t28825\t28876\n73.39%\t28634\t28741\n73.44%\t28403\t28557\n73.50%\t28320\t28374\n73.56%\t28145\t28205\n73.67%\t27821\t28268\n73.72%\t27641\t27653\n73.78%\t27559\t27579\n73.83%\t27277\t27388\n73.89%\t27084\t27186\n73.94%\t27044\t27044\n74.11%\t26498\t26598\n74.17%\t26361\t26405\n74.22%\t26191\t26247\n74.28%\t26017\t26073\n74.39%\t25642\t25777\n74.44%\t25506\t25528\n74.50%\t25405\t25416\n74.56%\t25220\t25263\n74.61%\t25124\t25167\n74.67%\t24956\t24978\n74.72%\t24766\t24839\n74.78%\t24596\t24673\n74.83%\t24420\t24477\n74.89%\t24252\t24314\n74.94%\t24235\t24235\n75.00%\t24074\t24074\n75.11%\t23753\t23756\n75.17%\t23482\t23518\n75.22%\t23381\t23451\n75.28%\t23309\t23309\n75.33%\t23073\t23124\n75.39%\t22935\t22972\n75.44%\t22732\t22804\n75.50%\t22628\t22628\n75.56%\t22464\t22464\n75.61%\t22330\t22375\n75.78%\t21865\t21900\n75.83%\t21790\t21809\n75.89%\t21579\t21629\n75.94%\t21474\t21504\n76.00%\t21305\t21383\n76.11%\t21067\t21067\n76.17%\t20902\t21009\n76.22%\t20784\t20859\n76.28%\t20687\t20687\n76.33%\t20578\t20583\n76.39%\t20450\t20506\n76.44%\t20228\t20345\n76.50%\t20082\t20168\n76.56%\t19960\t19995\n76.61%\t19816\t19900\n76.67%\t19710\t19774\n76.72%\t19597\t19597\n76.78%\t19413\t19500\n76.83%\t19271\t19365\n76.89%\t19210\t19239\n76.94%\t19018\t19115\n77.00%\t18960\t18960\n77.06%\t18792\t18848\n77.11%\t18612\t18727\n77.28%\t18305\t18305\n77.33%\t18199\t18199\n77.39%\t18041\t18041\n77.44%\t17967\t17967\n77.50%\t17816\t17863\n77.56%\t17696\t17748\n77.61%\t17613\t17613\n77.72%\t17383\t17383\n77.78%\t17204\t17204\n77.83%\t17079\t17079\n77.89%\t16961\t16961\n77.94%\t16845\t16900\n78.06%\t16610\t16670\n78.11%\t16493\t16493\n78.17%\t16343\t16343\n78.22%\t16299\t16299\n78.28%\t16132\t16216\n78.33%\t16063\t16063\n78.39%\t15976\t15994\n78.44%\t15869\t15899\n78.50%\t15765\t15765\n78.56%\t15618\t15694\n78.61%\t15557\t15595\n78.67%\t15407\t15414\n78.72%\t15357\t15357\n78.78%\t15184\t15291\n78.83%\t15108\t15160\n78.94%\t14908\t14908\n79.00%\t14806\t14806\n79.06%\t14686\t14716\n79.11%\t14515\t14515\n79.17%\t14418\t14489\n79.22%\t14365\t14365\n79.28%\t14223\t14223\n79.33%\t14145\t14167\n79.44%\t13925\t13949\n79.50%\t13793\t13813\n79.56%\t13671\t13761\n79.83%\t13208\t13265\n79.89%\t13169\t13169\n79.94%\t13090\t13090\n80.00%\t12914\t12953\n80.11%\t12801\t12801\n80.17%\t12692\t12703\n80.22%\t12550\t12624\n80.33%\t12341\t12387\n80.50%\t12069\t12114\n80.56%\t12045\t12045\n80.61%\t11928\t11967\n80.67%\t11860\t11860\n80.72%\t11761\t11787\n80.78%\t11673\t11700\n81.22%\t10952\t10973\n81.28%\t10854\t10854\n81.33%\t10819\t10819\n81.44%\t10605\t10605\n81.50%\t10581\t10581\n81.56%\t10495\t10495\n81.61%\t10418\t10418\n81.67%\t10284\t10313\n81.72%\t10197\t10197\n81.83%\t10055\t10060\n81.89%\t9977\t9985\n82.00%\t9767\t9801\n82.06%\t9708\t9711\n82.17%\t9557\t9557\n82.28%\t9379\t9405\n82.33%\t9298\t9336\n82.39%\t9263\t9263\n82.56%\t9011\t9019\n83.00%\t8432\t8451\n83.06%\t8336\t8336\n83.11%\t8295\t8304\n83.28%\t8075\t8075\n83.50%\t7811\t7821\n83.56%\t7772\t7775\n83.67%\t7643\t7643\n83.72%\t7580\t7580\n83.83%\t7422\t7422\n83.89%\t7342\t7342\n83.94%\t7254\t7306\n84.06%\t7167\t7167\n84.11%\t7103\t7103\n84.17%\t7040\t7040\n84.22%\t6979\t6979\n84.28%\t6908\t6921\n84.39%\t6809\t6809\n84.56%\t6619\t6635\n84.61%\t6541\t6541\n84.67%\t6488\t6488\n84.78%\t6361\t6361\n85.00%\t6163\t6163\n85.17%\t5952\t5952\n85.22%\t5920\t5920\n85.28%\t5861\t5882\n85.33%\t5811\t5824\n85.39%\t5757\t5760\n85.50%\t5638\t5638\n85.56%\t5605\t5605\n85.61%\t5535\t5535\n85.67%\t5496\t5496\n85.72%\t5422\t5444\n85.94%\t5225\t5225\n86.11%\t5054\t5054\n86.17%\t5016\t5016\n86.22%\t4954\t4977\n86.28%\t4895\t4895\n86.39%\t4789\t4789\n86.50%\t4708\t4727\n86.61%\t4613\t4613\n86.67%\t4540\t4540\n86.78%\t4461\t4461\n86.83%\t4395\t4411\n87.00%\t4277\t4277\n87.11%\t4197\t4197\n87.22%\t4100\t4100\n87.28%\t4043\t4043\n87.33%\t4007\t4007\n87.61%\t3782\t3803\n87.67%\t3760\t3760\n87.72%\t3709\t3709\n87.83%\t3600\t3600\n87.94%\t3537\t3553\n88.00%\t3501\t3501\n88.28%\t3312\t3312\n88.33%\t3290\t3300\n88.39%\t3241\t3241\n88.56%\t3137\t3137\n88.61%\t3092\t3092\n88.78%\t2970\t2970\n88.83%\t2946\t2946\n88.94%\t2877\t2877\n89.56%\t2515\t2515\n89.61%\t2488\t2488\n89.67%\t2452\t2452\n89.72%\t2435\t2435\n89.83%\t2372\t2372\n89.89%\t2326\t2326\n90.11%\t2189\t2189\n90.17%\t2164\t2164\n90.22%\t2129\t2146\n90.56%\t1952\t1952\n90.67%\t1900\t1900\n90.72%\t1866\t1866\n90.78%\t1833\t1833\n90.94%\t1725\t1725\n91.17%\t1625\t1625\n91.22%\t1599\t1599\n91.28%\t1572\t1572\n91.67%\t1391\t1391\n92.06%\t1206\t1206\n92.22%\t1146\t1146\n92.28%\t1123\t1123\n92.33%\t1106\t1106\n93.28%\t792\t792\n94.33%\t508\t508\n96.39%\t133\t133\n97.89%\t23\t23\n","2025":"34.72%\t259505\t259505\n34.83%\t259349\t259349\n35.44%\t258009\t258009\n36.78%\t253982\t253982\n36.83%\t253785\t253785\n37.28%\t252074\t252074\n37.67%\t250447\t250447\n38.00%\t248932\t248932\n38.22%\t247843\t247843\n38.33%\t247297\t247297\n38.50%\t246338\t246338\n38.61%\t245785\t245804\n38.83%\t244648\t244648\n38.94%\t243867\t243867\n39.00%\t243554\t243701\n39.17%\t242643\t242643\n39.22%\t242198\t242199\n39.33%\t241579\t241579\n39.56%\t240188\t240487\n39.72%\t239223\t239223\n39.83%\t238493\t238673\n39.94%\t238045\t238045\n40.00%\t237693\t237693\n40.11%\t236898\t236898\n40.17%\t236484\t236484\n40.28%\t235686\t235686\n40.33%\t235387\t235387\n40.56%\t233947\t233947\n40.72%\t232824\t232824\n40.78%\t232291\t232291\n40.89%\t231575\t231736\n41.22%\t229539\t229539\n41.39%\t228058\t228079\n41.50%\t227323\t227323\n41.56%\t226945\t226945\n41.61%\t226623\t226794\n41.72%\t225873\t225873\n41.83%\t225058\t225063\n41.94%\t224286\t224286\n42.00%\t223827\t223971\n42.28%\t222011\t222011\n42.50%\t220187\t220390\n42.61%\t219433\t219433\n42.72%\t218846\t218846\n42.78%\t218178\t218219\n43.06%\t216104\t216119\n43.11%\t215653\t215979\n43.17%\t215462\t215462\n43.28%\t214710\t214710\n43.33%\t214109\t214109\n43.39%\t213637\t213637\n43.44%\t213442\t213442\n43.50%\t212772\t212921\n43.61%\t211957\t212151\n43.72%\t211135\t211329\n43.83%\t210153\t210153\n43.89%\t209845\t209845\n43.94%\t209388\t209514\n44.00%\t208786\t208786\n44.17%\t207497\t207569\n44.28%\t206686\t206686\n44.33%\t206544\t206544\n44.39%\t205778\t205924\n44.50%\t205030\t205030\n44.56%\t204412\t204412\n44.61%\t204033\t204033\n44.67%\t203748\t203748\n44.72%\t203247\t203247\n44.78%\t202678\t202678\n44.83%\t202547\t202547\n44.89%\t201862\t201862\n44.94%\t201658\t201658\n45.00%\t200993\t201114\n45.06%\t200513\t200513\n45.22%\t199367\t199367\n45.28%\t198670\t198753\n45.39%\t198174\t198174\n45.50%\t197198\t197286\n45.56%\t196651\t196778\n45.67%\t195609\t195630\n45.78%\t194716\t194716\n45.83%\t194442\t194563\n45.94%\t193516\t193516\n46.11%\t191988\t192187\n46.22%\t191101\t191257\n46.33%\t190299\t190299\n46.39%\t189838\t189838\n46.44%\t189389\t189428\n46.50%\t189139\t189139\n46.72%\t187366\t187366\n46.83%\t186328\t186459\n47.00%\t184922\t184988\n47.06%\t184411\t184689\n47.17%\t183672\t183672\n47.22%\t183000\t183000\n47.28%\t182570\t182570\n47.39%\t181849\t181849\n47.44%\t181110\t181110\n47.56%\t180206\t180399\n47.61%\t179947\t179947\n47.67%\t179483\t179534\n47.94%\t177381\t177381\n48.06%\t176006\t176006\n48.11%\t175515\t175825\n48.17%\t175063\t175063\n48.22%\t174629\t174629\n48.33%\t173710\t173925\n48.44%\t173062\t173062\n48.50%\t172292\t172292\n48.56%\t171830\t171830\n48.61%\t171526\t171526\n48.72%\t170608\t170693\n48.83%\t169473\t169473\n48.89%\t169062\t169311\n48.94%\t168624\t168941\n49.00%\t168041\t168134\n49.06%\t167648\t167648\n49.11%\t167109\t167326\n49.17%\t166658\t166867\n49.22%\t166546\t166546\n49.33%\t165590\t165684\n49.39%\t164832\t164832\n49.44%\t164355\t164355\n49.50%\t163767\t164050\n49.56%\t163394\t163394\n49.61%\t162936\t163125\n49.67%\t162482\t162482\n49.78%\t161676\t161800\n49.83%\t161195\t161232\n49.89%\t160641\t160705\n49.94%\t160267\t160385\n50.06%\t159210\t159617\n50.11%\t158691\t159096\n50.17%\t158236\t158677\n50.22%\t157842\t158047\n50.28%\t157325\t157373\n50.33%\t157156\t157156\n50.39%\t156423\t156727\n50.44%\t155864\t156167\n50.50%\t155395\t155721\n50.61%\t154604\t154604\n50.67%\t154285\t154285\n50.72%\t153827\t153827\n50.83%\t152955\t152955\n50.89%\t152069\t152326\n50.94%\t151564\t151709\n51.00%\t151170\t151459\n51.06%\t150992\t150992\n51.11%\t150465\t150465\n51.17%\t149655\t150014\n51.28%\t148920\t148920\n51.33%\t148196\t148502\n51.39%\t147708\t148014\n51.44%\t147316\t147610\n51.50%\t147067\t147067\n51.61%\t145655\t145966\n51.67%\t145175\t145629\n51.72%\t144886\t144886\n51.83%\t143795\t143795\n51.94%\t143078\t143221\n52.06%\t141967\t142065\n52.17%\t140990\t141341\n52.22%\t140485\t140846\n52.33%\t139613\t139766\n52.39%\t139231\t139231\n52.44%\t138958\t138958\n52.50%\t138153\t138572\n52.56%\t137715\t137887\n52.61%\t137317\t137515\n52.72%\t136266\t136578\n52.78%\t135827\t135883\n52.83%\t135613\t135712\n52.89%\t134977\t135040\n52.94%\t134407\t134557\n53.00%\t133944\t134079\n53.06%\t133531\t133543\n53.17%\t132615\t132721\n53.22%\t132568\t132568\n53.28%\t131676\t131676\n53.33%\t131234\t131234\n53.39%\t130930\t131125\n53.44%\t130286\t130286\n53.50%\t129791\t130023\n53.56%\t129300\t129635\n53.61%\t128837\t129103\n53.67%\t128335\t128335\n53.83%\t126866\t127201\n53.89%\t126498\t126622\n53.94%\t126065\t126189\n54.00%\t125628\t125794\n54.06%\t125043\t125043\n54.11%\t124775\t124775\n54.17%\t124129\t124388\n54.22%\t123872\t123913\n54.28%\t123513\t123589\n54.56%\t121234\t121234\n54.61%\t120383\t120507\n54.72%\t119712\t119727\n54.78%\t119040\t119205\n54.89%\t118172\t118350\n54.94%\t117790\t118073\n55.06%\t116725\t116987\n55.17%\t115808\t116232\n55.22%\t115544\t115544\n55.28%\t114882\t115114\n55.33%\t114686\t114686\n55.39%\t114006\t114326\n55.44%\t113532\t113843\n55.50%\t113061\t113411\n55.56%\t112510\t112643\n55.61%\t112283\t112390\n55.67%\t111776\t111776\n55.72%\t111551\t111551\n55.78%\t110824\t111058\n55.83%\t110391\t110527\n55.89%\t110002\t110002\n55.94%\t109529\t109755\n56.00%\t109114\t109271\n56.06%\t108823\t108823\n56.11%\t108125\t108315\n56.22%\t107192\t107192\n56.28%\t106857\t106924\n56.33%\t106298\t106663\n56.39%\t105901\t106153\n56.44%\t105439\t105653\n56.50%\t104878\t105133\n56.56%\t104642\t104642\n56.61%\t104010\t104242\n56.67%\t103485\t103857\n56.72%\t103350\t103350\n56.83%\t102225\t102554\n56.94%\t101577\t101646\n57.00%\t101079\t101257\n57.06%\t100683\t100898\n57.11%\t100468\t100468\n57.17%\t100087\t100119\n57.22%\t99307\t99690\n57.28%\t99216\t99216\n57.33%\t98497\t98806\n57.44%\t97634\t97634\n57.50%\t97228\t97590\n57.56%\t96983\t96983\n57.61%\t96344\t96666\n57.72%\t95647\t95847\n57.78%\t95103\t95388\n57.89%\t94519\t94519\n57.94%\t93851\t93851\n58.11%\t92990\t92990\n58.17%\t92309\t92535\n58.22%\t91766\t91766\n58.28%\t91412\t91693\n58.33%\t90993\t90993\n58.39%\t90534\t90534\n58.44%\t90071\t90390\n58.50%\t89674\t89730\n58.56%\t89254\t89254\n58.61%\t89066\t89066\n58.72%\t88024\t88024\n58.78%\t87621\t87963\n58.83%\t87206\t87467\n58.89%\t86829\t87007\n58.94%\t86717\t86717\n59.00%\t86032\t86217\n59.06%\t85733\t85733\n59.11%\t85568\t85568\n59.17%\t84863\t84863\n59.22%\t84477\t84477\n59.33%\t83620\t83960\n59.44%\t83129\t83129\n59.56%\t82015\t82333\n59.61%\t81879\t81891\n59.67%\t81410\t81410\n59.72%\t80848\t80848\n59.78%\t80540\t80540\n59.83%\t80154\t80308\n59.89%\t79753\t80064\n59.94%\t79377\t79719\n60.00%\t79060\t79060\n60.06%\t78559\t78846\n60.11%\t78378\t78381\n60.17%\t77876\t77951\n60.22%\t77634\t77769\n60.33%\t76851\t77088\n60.50%\t75850\t75850\n60.56%\t75335\t75335\n60.61%\t75005\t75005\n60.67%\t74537\t74764\n60.72%\t74289\t74289\n60.78%\t73942\t73942\n60.83%\t73496\t73762\n60.89%\t73194\t73194\n60.94%\t73020\t73092\n61.06%\t72052\t72219\n61.22%\t71122\t71181\n61.33%\t70202\t70202\n61.39%\t70157\t70157\n61.44%\t69518\t69759\n61.56%\t68791\t68919\n61.61%\t68412\t68607\n61.67%\t68082\t68082\n61.72%\t67747\t67955\n61.78%\t67387\t67418\n61.83%\t67062\t67062\n61.94%\t66426\t66705\n62.00%\t66061\t66284\n62.11%\t65395\t65627\n62.17%\t65254\t65309\n62.22%\t64863\t64933\n62.28%\t64396\t64505\n62.33%\t64273\t64315\n62.39%\t63892\t63892\n62.56%\t62717\t62994\n62.61%\t62523\t62541\n62.78%\t61482\t61482\n62.83%\t61471\t61471\n62.89%\t61078\t61083\n62.94%\t60703\t60703\n63.00%\t60160\t60462\n63.06%\t59869\t60127\n63.11%\t59602\t59776\n63.22%\t59082\t59160\n63.33%\t58446\t58446\n63.44%\t57990\t57990\n63.50%\t57666\t57767\n63.61%\t56834\t56983\n63.67%\t56561\t56561\n63.72%\t56481\t56481\n63.78%\t55946\t56166\n63.89%\t55462\t55502\n64.00%\t54882\t55104\n64.06%\t54811\t54858\n64.11%\t54504\t54504\n64.22%\t53915\t54006\n64.28%\t53639\t53734\n64.33%\t53237\t53463\n64.39%\t52967\t52967\n64.44%\t52694\t52947\n64.56%\t52224\t52397\n64.67%\t51618\t51806\n64.78%\t51218\t51218\n64.83%\t50905\t50998\n65.00%\t50042\t50042\n65.06%\t49939\t49953\n65.11%\t49516\t49517\n65.17%\t49200\t49307\n65.22%\t48903\t49057\n65.28%\t48624\t48715\n65.33%\t48423\t48516\n65.39%\t48166\t48266\n65.44%\t47966\t47966\n65.50%\t47699\t47699\n65.56%\t47480\t47524\n65.67%\t46802\t46964\n65.72%\t46589\t46589\n65.78%\t46294\t46350\n65.89%\t45917\t45936\n65.94%\t45710\t45710\n66.00%\t45282\t45282\n66.06%\t45174\t45174\n66.11%\t44853\t44941\n66.22%\t44362\t44444\n66.28%\t44115\t44179\n66.33%\t43923\t44040\n66.44%\t43408\t43561\n66.56%\t42951\t43060\n66.61%\t42754\t42932\n66.67%\t42560\t42560\n66.72%\t42407\t42407\n66.78%\t42028\t42031\n66.83%\t41790\t41833\n66.94%\t41453\t41453\n67.00%\t41221\t41313\n67.06%\t40896\t40941\n67.11%\t40715\t40758\n67.28%\t40174\t40174\n67.50%\t39251\t39251\n67.56%\t38937\t39027\n67.72%\t38367\t38445\n67.83%\t37993\t37993\n67.89%\t37706\t37898\n67.94%\t37473\t37637\n68.00%\t37259\t37347\n68.06%\t37205\t37205\n68.11%\t36834\t36834\n68.17%\t36782\t36782\n68.44%\t35570\t35570\n68.50%\t35390\t35458\n68.56%\t35208\t35345\n68.72%\t34678\t34739\n68.78%\t34499\t34582\n68.83%\t34253\t34253\n68.89%\t34085\t34085\n68.94%\t33957\t33984\n69.11%\t33391\t33515\n69.22%\t32982\t33098\n69.28%\t32811\t32811\n69.33%\t32606\t32664\n69.50%\t32112\t32200\n69.56%\t32037\t32037\n69.61%\t31808\t31808\n69.72%\t31458\t31458\n69.78%\t31239\t31275\n69.83%\t31032\t31032\n69.89%\t30839\t30938\n69.94%\t30647\t30735\n70.00%\t30454\t30507\n70.06%\t30274\t30388\n70.11%\t30162\t30162\n70.17%\t29970\t30017\n70.22%\t29823\t29823\n70.28%\t29664\t29664\n70.33%\t29415\t29556\n70.39%\t29217\t29358\n70.44%\t29052\t29204\n70.56%\t28739\t28739\n70.61%\t28598\t28651\n70.67%\t28361\t28502\n70.72%\t28218\t28226\n70.78%\t28130\t28130\n70.89%\t27733\t27780\n71.22%\t26718\t26718\n71.28%\t26483\t26483\n71.33%\t26322\t26433\n71.39%\t26206\t26277\n71.50%\t25882\t25939\n71.56%\t25753\t25786\n71.61%\t25651\t25651\n71.67%\t25462\t25462\n71.72%\t25299\t25299\n71.78%\t25086\t25172\n71.83%\t24934\t25018\n71.89%\t24878\t24907\n71.94%\t24655\t24655\n72.00%\t24569\t24569\n72.06%\t24420\t24420\n72.11%\t24127\t24231\n72.17%\t24029\t24040\n72.22%\t23810\t23914\n72.33%\t23631\t23643\n72.50%\t23152\t23152\n72.56%\t22974\t22974\n72.61%\t22896\t22896\n72.67%\t22738\t22738\n72.78%\t22410\t22502\n72.94%\t21965\t21997\n73.00%\t21952\t21952\n73.06%\t21770\t21770\n73.11%\t21543\t21598\n73.33%\t21121\t21121\n73.39%\t20926\t20934\n73.50%\t20616\t20709\n73.56%\t20454\t20481\n73.61%\t20377\t20377\n73.67%\t20192\t20192\n73.72%\t20029\t20107\n73.78%\t19966\t19966\n74.06%\t19268\t19268\n74.11%\t19214\t19214\n74.17%\t19050\t19108\n74.28%\t18865\t18865\n74.39%\t18578\t18617\n74.50%\t18405\t18405\n74.56%\t18229\t18249\n74.67%\t18000\t18041\n74.72%\t17864\t17906\n74.94%\t17494\t17494\n75.11%\t17103\t17103\n75.17%\t16937\t16937\n75.22%\t16849\t16849\n75.28%\t16698\t16772\n75.33%\t16678\t16678\n75.39%\t16492\t16492\n75.44%\t16378\t16457\n75.50%\t16317\t16328\n75.56%\t16183\t16183\n75.61%\t16047\t16136\n75.67%\t15947\t15991\n75.72%\t15842\t15842\n75.78%\t15736\t15736\n75.83%\t15607\t15607\n75.89%\t15548\t15548\n75.94%\t15409\t15409\n76.00%\t15322\t15322\n76.11%\t15132\t15132\n76.22%\t14901\t14901\n76.28%\t14814\t14814\n76.44%\t14446\t14446\n76.50%\t14341\t14341\n76.67%\t14039\t14102\n76.83%\t13723\t13723\n76.94%\t13511\t13563\n77.00%\t13446\t13446\n77.22%\t13037\t13080\n77.33%\t12861\t12861\n77.39%\t12770\t12833\n77.44%\t12697\t12732\n77.50%\t12579\t12579\n77.56%\t12445\t12448\n77.67%\t12274\t12274\n77.72%\t12176\t12181\n77.78%\t12113\t12113\n77.83%\t12020\t12020\n77.94%\t11903\t11903\n78.00%\t11763\t11763\n78.06%\t11654\t11714\n78.11%\t11571\t11571\n78.17%\t11476\t11476\n78.28%\t11340\t11340\n78.78%\t10616\t10630\n78.94%\t10385\t10385\n79.00%\t10248\t10251\n79.17%\t9983\t9983\n79.22%\t9952\t9952\n79.28%\t9830\t9830\n79.33%\t9769\t9769\n79.44%\t9550\t9555\n79.50%\t9503\t9503\n79.61%\t9314\t9314\n79.67%\t9249\t9275\n79.72%\t9178\t9178\n79.78%\t9088\t9088\n79.89%\t8942\t8979\n79.94%\t8870\t8876\n80.06%\t8723\t8723\n80.11%\t8662\t8662\n80.17%\t8554\t8585\n80.22%\t8487\t8487\n80.28%\t8421\t8421\n80.33%\t8377\t8377\n80.39%\t8315\t8315\n80.61%\t7995\t7995\n81.11%\t7420\t7443\n81.17%\t7351\t7351\n81.22%\t7295\t7295\n81.28%\t7234\t7252\n81.56%\t6920\t6920\n81.61%\t6850\t6850\n81.67%\t6773\t6790\n81.78%\t6643\t6643\n82.00%\t6406\t6430\n82.11%\t6273\t6273\n82.28%\t6115\t6123\n82.33%\t6086\t6086\n82.39%\t6007\t6007\n82.44%\t5940\t5959\n82.50%\t5891\t5891\n82.61%\t5822\t5822\n82.83%\t5609\t5609\n83.00%\t5459\t5459\n83.06%\t5403\t5403\n83.11%\t5310\t5316\n83.28%\t5177\t5177\n83.44%\t5013\t5013\n83.50%\t4952\t4952\n83.56%\t4926\t4937\n83.61%\t4847\t4870\n83.67%\t4819\t4819\n83.72%\t4773\t4773\n83.89%\t4657\t4657\n84.17%\t4421\t4421\n84.28%\t4340\t4340\n84.33%\t4304\t4304\n84.61%\t4059\t4066\n84.67%\t4043\t4043\n84.72%\t3987\t3987\n84.78%\t3943\t3943\n85.00%\t3804\t3804\n85.17%\t3678\t3678\n85.39%\t3505\t3507\n85.44%\t3466\t3466\n85.56%\t3377\t3399\n85.67%\t3314\t3330\n85.72%\t3284\t3284\n85.78%\t3229\t3229\n85.83%\t3187\t3206\n86.00%\t3098\t3098\n86.06%\t3039\t3039\n86.17%\t2979\t3000\n86.28%\t2925\t2925\n86.39%\t2853\t2860\n86.50%\t2797\t2801\n86.56%\t2777\t2777\n86.78%\t2639\t2651\n86.89%\t2584\t2584\n87.00%\t2539\t2542\n87.11%\t2471\t2471\n87.17%\t2447\t2447\n87.28%\t2399\t2399\n87.44%\t2321\t2321\n87.56%\t2261\t2261\n87.61%\t2236\t2245\n88.06%\t2041\t2048\n88.50%\t1860\t1860\n88.56%\t1846\t1846\n88.67%\t1799\t1799\n88.89%\t1688\t1696\n89.17%\t1579\t1579\n89.28%\t1511\t1511\n89.44%\t1457\t1457\n89.67%\t1341\t1363\n89.72%\t1334\t1334\n89.83%\t1298\t1298\n90.00%\t1245\t1245\n90.17%\t1214\t1214\n90.33%\t1157\t1157\n90.50%\t1093\t1106\n90.56%\t1083\t1083\n90.94%\t979\t982\n91.06%\t940\t940\n91.11%\t928\t928\n92.00%\t715\t715\n92.33%\t632\t632\n92.50%\t575\t587\n92.61%\t549\t549\n92.78%\t512\t512\n93.28%\t435\t435\n93.83%\t346\t346\n93.89%\t332\t332\n94.06%\t308\t308\n94.72%\t215\t215\n94.78%\t207\t207\n94.89%\t188\t188\n94.94%\t185\t185\n96.22%\t81\t81\n"};
