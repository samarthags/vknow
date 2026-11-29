import { isConfigured, configFailed } from "../supabase";
import { Magnetic, Reveal } from "../lib/motion";
import "../welcome.css";

const STATS = [
  ["75,000+", "student records from 2026"],
  ["45,000+", "student records from 2025"],
  ["15,000+", "student records from 2024"],
];

const FEATURES = [
  {
    num: "01",
    title: "KCET Rank Prediction",
    text: "Built on historical student data collected from official KEA-published information and cross-checked against more than 100 real samples. A realistic range, not an unsupported guess.",
  },
  {
    num: "02",
    title: "KCET Marks Prediction",
    text: "Upload your Physics, Chemistry and Maths papers, or enter answers manually. Once KEA releases the official key, we match your options and calculate subject-wise and total marks.",
  },
  {
    num: "03",
    title: "KCET Option Entry",
    text: "Enter your KCET number, marks or rank, category and quota. We analyse KEA cutoffs from 2025 and 2026 to show suitable colleges and branches across counselling rounds.",
  },
  {
    num: "04",
    title: "Scholarship Information",
    text: "A dedicated section to help students discover scholarships that can support their education.",
  },
];

const PRICING = [
  {
    name: "KCET Prediction",
    price: "₹99",
    text: "One-time charge for the prediction service, including rank and marks analysis.",
  },
  {
    name: "Human-Assisted Option Entry",
    price: "₹100",
    text: "Additional charge for personalised option-entry guidance and communication with our mentor.",
  },
];

function SignInButton({ onSignIn, busy }) {
  return (
    <Magnetic className="btn-primary btn-hero" onClick={onSignIn} disabled={busy}>
      <span className="btn-g" aria-hidden="true">
        {busy ? <span className="spinner" /> : "G"}
      </span>
      <span className="btn-label">{busy ? "Redirecting" : "Continue with Google"}</span>
      <span className="btn-arrow" aria-hidden="true">
        →
      </span>
    </Magnetic>
  );
}

export default function Login({ onSignIn, busy, error }) {
  return (
    <div className="wl">
      <header className="wl-top container">
        <span className="wordmark">
          vknow<span className="wordmark-dot" />
        </span>
      </header>

      <main>
        {/* Hero */}
        <section className="wl-hero container">
          <p className="kicker">By Karnataka students, for Karnataka students</p>
          <h1 className="wl-title">
            Turning KCET confusion into <span className="wl-accent">campus confidence.</span>
          </h1>
          <p className="wl-lead">
            VKnow Mentors is a complete KCET guidance platform: rank prediction, marks analysis, option entry and
            scholarships, built by two students who went through the same process.
          </p>

          <div className="wl-cta">
            <SignInButton onSignIn={onSignIn} busy={busy} />
            <p className="fine">Sign in with Google · No password needed</p>
          </div>

          {!isConfigured && (
            <p className="notice" role="status">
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

        {/* Data */}
        <section className="wl-band">
          <div className="container">
            <p className="mono-label">Predictions backed by real student data</p>
            <div className="wl-stats">
              {STATS.map(([n, l]) => (
                <Reveal key={n} className="wl-stat">
                  <span className="wl-stat-num">{n}</span>
                  <span className="wl-stat-label">{l}</span>
                </Reveal>
              ))}
            </div>
            <p className="wl-note">Predictions are estimates based on historical data. Actual ranks may vary.</p>
          </div>
        </section>

        {/* What we offer */}
        <section className="wl-section container">
          <div className="wl-head">
            <p className="kicker">What you get</p>
            <h2 className="wl-h2">Everything for your KCET journey, in one place.</h2>
          </div>
          <div className="wl-list">
            {FEATURES.map((f, i) => (
              <Reveal key={f.num} className="wl-row" delay={i * 80}>
                <span className="wl-row-num">{f.num}</span>
                <h3 className="wl-row-title">{f.title}</h3>
                <p className="wl-row-text">{f.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Mentor */}
        <section className="wl-section container">
          <Reveal className="wl-mentor">
            <p className="kicker">Personal guidance</p>
            <h2 className="wl-h2">Guidance from someone who has been through it.</h2>
            <p className="wl-mentor-text">
              Beyond automated predictions, our human-assisted option entry is supported by Jayanth D.N., a KCET
              student who secured approximately 6,000 rank and understands the admission process first-hand.
            </p>
          </Reveal>
        </section>

        {/* Pricing */}
        <section className="wl-section container">
          <div className="wl-head">
            <p className="kicker">Simple pricing</p>
            <h2 className="wl-h2">No subscriptions. No hidden charges.</h2>
            <p className="wl-sub">
              We don't run ads. The charge only covers servers, cloud infrastructure, data and AI services.
            </p>
          </div>
          <div className="wl-price-grid">
            {PRICING.map((p) => (
              <Reveal key={p.name} className="wl-price">
                <span className="mono-label">{p.name}</span>
                <span className="wl-price-num">{p.price}</span>
                <p className="wl-price-text">{p.text}</p>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Founders */}
        <section className="wl-section container">
          <div className="wl-head">
            <p className="kicker">Built by students, for students</p>
            <h2 className="wl-h2">Two students. Six months. One goal.</h2>
            <p className="wl-sub">
              We cannot promise a perfect result or guaranteed admission. We can promise to make the process easier to
              understand, so you can make more informed decisions.
            </p>
          </div>
          <div className="wl-people">
            <Reveal className="wl-person">
              <span className="wl-avatar">S</span>
              <h3>G S Samartha</h3>
              <p>Developer and Co-founder</p>
              <small>Computer Science student, Bengaluru</small>
            </Reveal>
            <Reveal className="wl-person" delay={100}>
              <span className="wl-avatar">J</span>
              <h3>Jayanth D.N.</h3>
              <p>Co-founder and KCET Mentor</p>
              <small>Computer Science student, Bengaluru · ~6,000 KCET rank</small>
            </Reveal>
          </div>
        </section>

        {/* Final CTA */}
        <section className="wl-final container">
          <h2 className="wl-final-title">Ready to plan your college?</h2>
          <div className="wl-cta wl-cta-center">
            <SignInButton onSignIn={onSignIn} busy={busy} />
          </div>
        </section>
      </main>

      <footer className="wl-foot container">
        <p className="credit">
          Developed by <strong>G S Samartha</strong> and <strong>Jayanth D.N.</strong> · Heartfully developed in
          Bengaluru
        </p>
        <p className="wl-kn">ನಿಮ್ಮ ಭವಿಷ್ಯಕ್ಕೆ ನಮ್ಮ ಕಡೆಯಿಂದ ಒಂದು ಚಿಕ್ಕ ಸಹಾಯ.</p>
      </footer>
    </div>
  );
}
