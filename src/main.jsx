import React from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import Vknow from "./vknow.jsx";

class Guard extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="splash">
        <div className="guard">
          <p className="guard-title">Something went wrong</p>
          <button type="button" className="btn btn-dark" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Guard>
      <Vknow />
    </Guard>
  </React.StrictMode>
);
