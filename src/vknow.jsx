import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { FaArrowRight, FaChartLine } from "react-icons/fa";

/*
  KCET Rank Predictor (single file, styles included).
  Data: public/data/2026.txt and public/data/2025.txt
  Line format: 83.89%<TAB>7342<TAB>7342   (combined %, min rank, max rank)
  Formula:  (PCM / 300) x 50  +  (KCET / 180) x 50
*/
const YEARS = [2026, 2025]; // first = main year shown in the centre
const BASE = (import.meta.env && import.meta.env.BASE_URL) || "/";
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
    const res = await fetch(`${BASE}data/${year}.txt`, { cache: "no-cache" });
    if (!res.ok) throw new Error("missing");
    const rows = parse(await res.text());
    if (!rows.length) throw new Error("empty");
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
              <FaArrowRight className="kp-nudge" aria-hidden="true" />
            </button>
          </form>

          <div ref={outRef} className="kp-card kp-soft kp-rise" style={{ "--d": "350ms" }} aria-live="polite">
            {out ? <Result key={shown} r={out} /> : (
              <div className="kp-empty">
                <span className="kp-ei"><FaChartLine aria-hidden="true" /></span>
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
