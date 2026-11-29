import { useEffect, useState } from "react";
import { watchAuth, signInWithGoogle, signOutUser } from "./supabase";
import { TOOLS } from "./tools";
import Login from "./components/Login";
import Header from "./components/Header";
import Home from "./components/Home";
import "./styles.css";

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [view, setView] = useState("home");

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

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [view]);

  const handleSignIn = async () => {
    setError("");
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(
        e && e.message === "not-configured"
          ? "Sign in is unavailable until Supabase is connected."
          : "Could not sign in. Try again."
      );
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setView("home");
  };

  if (!ready) {
    return (
      <div className="splash" role="status" aria-label="Loading">
        <span className="splash-mark">
          vknow<span className="wordmark-dot" />
        </span>
        <span className="splash-bar" />
      </div>
    );
  }

  if (!user) {
    return <Login onSignIn={handleSignIn} busy={busy} error={error} />;
  }

  const tool = TOOLS.find((t) => t.id === view && t.live);
  const Page = tool ? tool.page : null;

  return (
    <div className="app">
      <Header user={user} view={tool ? view : "home"} setView={setView} onSignOut={handleSignOut} />
      <main className="main" key={tool ? view : "home"}>
        {Page ? <Page user={user} /> : <Home user={user} setView={setView} />}
      </main>
      <footer className="app-foot container">
        Developed by <strong>Jayanth Dn</strong> and <strong>Samartha Gs</strong>
      </footer>
    </div>
  );
}
