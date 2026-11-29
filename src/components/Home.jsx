import { FaArrowRight } from "react-icons/fa";
import { TOOLS } from "../tools";
import { trackPointer, Words } from "../lib/motion";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning,";
  if (h < 17) return "Good afternoon,";
  return "Good evening,";
}

function firstName(user) {
  const meta = (user && user.user_metadata) || {};
  const name = meta.full_name || meta.name || (user && user.email ? user.email.split("@")[0] : "Student");
  return name.split(" ")[0];
}

export default function Home({ user, setView }) {
  const live = TOOLS.filter((t) => t.live);
  const soon = TOOLS.filter((t) => !t.live);

  return (
    <div className="container home">
      <section className="greet">
        <h1 className="greet-title">
          <span className="line line-soft">
            <Words text={greeting()} start={0} />
          </span>
          <span className="line">
            <Words text={`${firstName(user)}.`} start={200} />
          </span>
        </h1>
        <p className="greet-sub fade" style={{ "--d": "420ms" }}>
          What do you want to find out today?
        </p>
      </section>

      <div className="tools">
        {live.map((tool, i) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.id}
              type="button"
              className="tool tool-live rise"
              style={{ "--d": `${460 + i * 90}ms` }}
              onPointerMove={trackPointer}
              onClick={() => setView(tool.id)}
            >
              <span className="tool-top">
                <span className="tool-icon">
                  <Icon aria-hidden="true" />
                </span>
                <span className="tool-go">
                  <FaArrowRight aria-hidden="true" />
                </span>
              </span>
              <span className="tool-text">
                <span className="tool-title">{tool.title}</span>
                <span className="tool-desc">{tool.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      {soon.length > 0 && (
        <>
          <p className="section-label fade" style={{ "--d": "640ms" }}>
            Coming soon
          </p>
          <div className="soon-grid">
            {soon.map((tool, i) => {
              const Icon = tool.icon;
              return (
                <div key={tool.id} className="soon-item rise" style={{ "--d": `${680 + i * 70}ms` }}>
                  <span className="soon-icon">
                    <Icon aria-hidden="true" />
                  </span>
                  <span className="soon-text">
                    <span className="soon-title">{tool.title}</span>
                    <span className="soon-desc">{tool.desc}</span>
                  </span>
                  <span className="soon-tag">Soon</span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
