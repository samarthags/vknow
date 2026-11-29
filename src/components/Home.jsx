import { TOOLS } from "../tools";
import { Scramble, Words } from "../lib/motion";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning,";
  if (h < 17) return "Good afternoon,";
  return "Good evening,";
}

function today() {
  return new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short" }).format(new Date());
}

function firstName(user) {
  const meta = (user && user.user_metadata) || {};
  const name = meta.full_name || meta.name || (user && user.email ? user.email.split("@")[0] : "Student");
  return name.split(" ")[0];
}

export default function Home({ user, setView }) {
  const live = TOOLS.filter((t) => t.live).length;

  return (
    <div className="container home">
      <section className="greet">
        <p className="kicker">
          <Scramble text={today()} delay={40} />
        </p>
        <h1 className="display display-sm">
          <span className="line line-soft">
            <Words text={greeting()} start={60} />
          </span>
          <span className="line">
            <Words text={`${firstName(user)}.`} start={240} />
          </span>
        </h1>
        <p className="greet-sub fade" style={{ "--d": "460ms" }}>
          Pick a tool to get started.
        </p>
      </section>

      <section className="index" aria-label="Tools">
        <div className="index-head fade" style={{ "--d": "380ms" }}>
          <span>Tools</span>
          <span>
            {live} live · {TOOLS.length - live} soon
          </span>
        </div>

        {TOOLS.map((tool, i) => {
          const num = String(i + 1).padStart(2, "0");
          const style = { "--d": `${440 + i * 80}ms` };
          const inner = (
            <>
              <span className="ix-num">{num}</span>
              <span className="ix-main">
                <span className="ix-title">{tool.title}</span>
                <span className="ix-desc">{tool.desc}</span>
              </span>
              <span className="ix-end">
                {tool.live ? (
                  <>
                    <span className="ix-open">Open</span>
                    <b aria-hidden="true">→</b>
                  </>
                ) : (
                  "Soon"
                )}
              </span>
            </>
          );
          return tool.live ? (
            <button key={tool.id} type="button" className="ix-row ix-live rise" style={style} onClick={() => setView(tool.id)}>
              {inner}
            </button>
          ) : (
            <div key={tool.id} className="ix-row ix-soon rise" style={style}>
              {inner}
            </div>
          );
        })}
      </section>
    </div>
  );
}
