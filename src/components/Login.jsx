import { useEffect, useRef, useState } from "react";
import "../welcome.css";
import { isConfigured, configFailed } from "../supabase";

const TOOLS = {
  Marks: {
    title: "Know your marks before the result",
    text: "Upload your papers or type your answers. We match them with the official KEA key once it is released.",
    steps: ["Upload photos or type answers", "Sarvam AI reads the images", "Answers are matched with the KEA key", "See subject-wise and total marks"],
    note: "Final marks are subject to the official KEA evaluation and applicable rules.",
  },
  Rank: {
    title: "A realistic rank, free",
    text: "An estimate built on 1,35,000+ student records: 75,000+ from 2026, 45,000+ from 2025 and 15,000+ from 2024.",
    steps: ["Log in with Google", "Enter your estimated marks", "We compare historical trends", "Get your estimated rank"],
    note: "Predictions are estimates based on historical data. Actual ranks may vary.",
  },
  "Option entry": {
    title: "Choose colleges with data",
    text: "We study KEA cutoffs from 2025 and 2026 across counselling rounds to find suitable colleges and branches.",
    steps: ["Share your KCET number", "Add marks or rank", "Add category and quota, where applicable", "Get a structured list of options"],
    note: "Human guidance from Jayanth D.N. is available in the Complete plan.",
  },
  Scholarships: {
    title: "Find help to keep studying",
    text: "A scholarship section built independently by VKnow Mentors. Education should not become a barrier to your future.",
    steps: ["Open the scholarship section", "Browse opportunities", "Pick what could support you"],
    note: "Scholarship information is free.",
  },
};

const PLANS = [
  ["Free", 0, ["Rank prediction", "Scholarship information"]],
  ["Standard", 99, ["Everything in Free", "Marks prediction with the KEA key", "Option-entry analysis"]],
  ["Complete", 199, ["Everything in Standard", "Human-assisted option entry", "Talk to our mentor, Jayanth D.N."]],
];

const FAQ = [
  ["Do you guarantee a rank or admission?", "No. We give you better information to make your own decisions. Predictions are estimates."],
  ["What is free?", "Rank prediction and scholarship information. Paid plans are one-time, with no subscription or ads."],
  ["Where does the data come from?", "Official KEA-published information, cross-checked against more than 100 real data samples."],
  ["Who is behind VKnow?", "G S Samartha and Jayanth D.N., two Computer Science students from Bengaluru who went through KCET."],
];

/* OMR answer rows that fill in, like the KCET sheet */
function Sheet() {
  return (
    <div className="omr" aria-hidden="true">
      {[1, 3, 0, 2, 1].map((pick, row) => (
        <div key={row}>
          <span>{row + 1}</span>
          {["A", "B", "C", "D"].map((l, i) => (
            <i key={l} className={i === pick ? "fill" : ""} style={{ "--d": `${0.6 + row * 0.35}s` }}>{l}</i>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function Login({ onSignIn, busy, error }) {
  const [tab, setTab] = useState("Marks");
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  const root = useRef(null);
  const tool = TOOLS[tab];
  const names = Object.keys(TOOLS);

  useEffect(() => {
    if (error) setOpen(true);
  }, [error]);

  useEffect(() => {
    const d = dialog.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  useEffect(() => {
    if (!("IntersectionObserver" in window)) return undefined;
    const io = new IntersectionObserver(
      (list) => list.forEach((e) => e.isIntersecting && e.target.classList.add("in")),
      { threshold: 0.15 }
    );
    root.current.classList.add("js");
    root.current.querySelectorAll("[data-r]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const login = () => setOpen(true);

  return (
    <div className="vk" ref={root}>
      <header className="nav">
        <a href="#top" className="logo">vknow</a>
        <nav>
          <a href="#tools">Tools</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
        </nav>
        <button type="button" className="btn small" onClick={login}>Log in</button>
      </header>

      <main id="top">
        <section className="hero">
          <div>
            <h1>
              <span>Your KCET,</span>
              <span>made clear.</span>
            </h1>
            <p className="lead">Marks, rank, option entry and scholarships in one place, built by students who have been through it.</p>
            <p className="kn" lang="kn">ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.</p>
            <div className="row">
              <button type="button" className="btn" onClick={login}>Check my rank for free</button>
              <a className="link" href="#tools">See the tools</a>
            </div>
          </div>
          <Sheet />
        </section>

        <section id="tools" data-r>
          <h2>Four tools for one admission</h2>
          <div className="tabs" style={{ "--i": names.indexOf(tab) }}>
            {names.map((n) => (
              <button key={n} type="button" aria-pressed={n === tab} onClick={() => setTab(n)}>{n}</button>
            ))}
            <span />
          </div>
          <div className="tool" key={tab}>
            <div>
              <h3>{tool.title}</h3>
              <p>{tool.text}</p>
              <p className="muted">{tool.note}</p>
            </div>
            <ol>
              {tool.steps.map((s, i) => (
                <li key={s} style={{ "--d": `${i * 0.09}s` }}>{s}</li>
              ))}
            </ol>
          </div>
        </section>

        <section id="pricing" data-r>
          <h2>Pay once. No subscription.</h2>
          <div className="plans">
            {PLANS.map(([name, price, list], i) => (
              <article key={name} className={i === 1 ? "pick" : ""} style={{ "--d": `${i * 0.12}s` }}>
                <h3>{name}{i === 1 && <small>Recommended</small>}</h3>
                <b>₹{price}</b>
                <ul>{list.map((f) => <li key={f}>{f}</li>)}</ul>
                <button type="button" className={i === 1 ? "btn" : "btn line"} onClick={login}>Choose {name}</button>
              </article>
            ))}
          </div>
        </section>

        <section className="split" data-r>
          <h2>A mentor who has done it</h2>
          <div>
            <p>Jayanth D.N. secured approximately 6,000 rank in KCET and guides students through option entry.</p>
            <p>G S Samartha builds the platform. We are a small student-led team from Bengaluru, not a large company.</p>
          </div>
        </section>

        <section id="faq" className="split" data-r>
          <h2>Straight answers</h2>
          <div>
            {FAQ.map(([q, a]) => (
              <details key={q} name="faq">
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer>
        <span className="logo">vknow</span>
        <p>Designed and developed by G S Samartha and Jayanth D.N., Bengaluru.</p>
      </footer>

      <dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Log in">
        <button type="button" className="close" onClick={() => setOpen(false)}>Close</button>
        <h3>Welcome to VKnow</h3>
        <p>One tap. No forms, no password.</p>
        <button type="button" className="btn" onClick={onSignIn} disabled={busy}>
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>
        {error && <p className="err" role="alert">{error}</p>}
        {!isConfigured && (
          <p className="err">{configFailed ? "Supabase keys look invalid." : "Supabase is not connected."}</p>
        )}
      </dialog>
    </div>
  );
}
