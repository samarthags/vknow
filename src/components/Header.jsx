import { useEffect, useState } from "react";
import { FaHome, FaSignOutAlt } from "react-icons/fa";
import { LIVE_TOOLS } from "../tools";

const NAV = [{ id: "home", nav: "Home", icon: FaHome }, ...LIVE_TOOLS];

function profileOf(user) {
  const meta = (user && user.user_metadata) || {};
  const name = meta.full_name || meta.name || (user && user.email ? user.email.split("@")[0] : "Student");
  return { name, photo: meta.avatar_url || meta.picture || "" };
}

export default function Header({ user, view, setView, onSignOut }) {
  const profile = profileOf(user);
  const index = Math.max(0, NAV.findIndex((n) => n.id === view));
  const navStyle = { "--i": index, "--n": NAV.length };
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <header className={scrolled ? "header scrolled" : "header"}>
        <div className="container header-inner">
          <button type="button" className="wordmark" onClick={() => setView("home")} aria-label="Home">
            vknow<span className="wordmark-dot" />
          </button>

          <nav className="pill" aria-label="Primary" style={navStyle}>
            <span className="pill-ind" aria-hidden="true" />
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                className={view === item.id ? "pill-btn active" : "pill-btn"}
                aria-current={view === item.id ? "page" : undefined}
                onClick={() => setView(item.id)}
              >
                {item.nav}
              </button>
            ))}
          </nav>

          <div className="header-right">
            {profile.photo ? (
              <img src={profile.photo} alt="" className="avatar" referrerPolicy="no-referrer" />
            ) : (
              <span className="avatar avatar-fallback">{profile.name.charAt(0).toUpperCase()}</span>
            )}
            <button type="button" className="round-btn" onClick={onSignOut} aria-label="Sign out" title="Sign out">
              <FaSignOutAlt />
            </button>
          </div>
        </div>
      </header>

      <nav className="tabbar" aria-label="Mobile" style={navStyle}>
        <span className="tab-ind" aria-hidden="true" />
        {NAV.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={view === item.id ? "tab active" : "tab"}
              aria-current={view === item.id ? "page" : undefined}
              onClick={() => setView(item.id)}
            >
              <Icon aria-hidden="true" />
              <span>{item.nav}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
