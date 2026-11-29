import { PageHead } from "./ui";

export default function ComingSoon({ title, desc }) {
  return (
    <div className="container page">
      <PageHead eyebrow="Coming soon" title={title} sub={desc} />
      <div className="panel panel-soft rise soon-panel" style={{ "--d": "200ms" }}>
        <span className="progress" aria-hidden="true">
          <span />
        </span>
        <p className="empty-title">We are building this</p>
        <p className="empty-sub">It will show up on your home screen when it is ready.</p>
      </div>
    </div>
  );
}
