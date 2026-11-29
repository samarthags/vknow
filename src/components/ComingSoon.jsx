import { FaClock } from "react-icons/fa";
import { PageHead } from "./ui";

export default function ComingSoon({ title, desc }) {
  return (
    <div className="container page">
      <PageHead eyebrow="Coming soon" title={title} sub={desc} />
      <div className="card card-soft rise soon-card" style={{ "--d": "200ms" }}>
        <span className="empty-icon">
          <FaClock aria-hidden="true" />
        </span>
        <p className="empty-title">We are building this</p>
        <p className="empty-sub">It will show up on your home screen when it is ready.</p>
      </div>
    </div>
  );
}
