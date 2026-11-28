import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  FaGoogle,
  FaChartLine,
  FaListOl,
  FaUniversity,
  FaBookOpen,
  FaSignOutAlt,
  FaArrowUp,
  FaArrowDown,
  FaTrashAlt,
  FaPlus,
  FaArrowRight,
  FaHome,
} from "react-icons/fa";
import { supabase, isConfigured, configFailed, watchAuth, signInWithGoogle, signOutUser } from "./supabase";

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

const RANK_CURVE = [
  [200, 1],
  [190, 50],
  [180, 400],
  [170, 1500],
  [160, 4000],
  [150, 8000],
  [140, 14000],
  [130, 22000],
  [120, 32000],
  [110, 45000],
  [100, 60000],
  [80, 100000],
  [60, 150000],
  [0, 250000],
];

const NAV = [
  { id: "home", label: "Home", icon: FaHome },
  { id: "rank", label: "Rank", icon: FaChartLine },
  { id: "options", label: "Options", icon: FaListOl },
];

const TOOLS = [
  { id: "rank", title: "Rank Predictor", desc: "Enter your marks, get a rank range.", icon: FaChartLine, live: true },
  { id: "options", title: "Option Entry", desc: "Build and reorder your college list.", icon: FaListOl, live: true },
  { id: "college", title: "College Predictor", desc: "See where your rank can take you.", icon: FaUniversity, live: false },
  { id: "guide", title: "Counselling Guide", desc: "Every KEA step, explained simply.", icon: FaBookOpen, live: false },
];

const FEATURES = [
  "Rank prediction",
  "Option entry",
  "Drag-free priority ordering",
  "Synced to your account",
  "College predictor — soon",
  "Counselling guide — soon",
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function profileOf(user) {
  const meta = (user && user.user_metadata) || {};
  const full = meta.full_name || meta.name || "";
  const fallback = user && user.email ? user.email.split("@")[0] : "Student";
  const name = full || fallback;
  return {
    name,
    first: name.split(" ")[0],
    photo: meta.avatar_url || meta.picture || "",
  };
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning,";
  if (h < 17) return "Good afternoon,";
  return "Good evening,";
}

function estimateRank(score) {
  const s = Math.max(0, Math.min(200, score));
  for (let i = 0; i < RANK_CURVE.length - 1; i += 1) {
    const [hiScore, hiRank] = RANK_CURVE[i];
    const [loScore, loRank] = RANK_CURVE[i + 1];
    if (s <= hiScore && s >= loScore) {
      const t = (hiScore - s) / (hiScore - loScore);
      return Math.round(hiRank + t * (loRank - hiRank));
    }
  }
  return 250000;
}

function formatNumber(n) {
  return new Intl.NumberFormat("en-IN").format(Math.round(n));
}

/* Writes pointer position into --mx / --my on the hovered element (spotlights). */
function trackPointer(e) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - r.left}px`);
  el.style.setProperty("--my", `${e.clientY - r.top}px`);
}

function useCountUp(target, duration = 1000, delay = 0) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (reducedMotion()) {
      setValue(target);
      return undefined;
    }
    let raf = 0;
    let start = 0;
    const tick = (now) => {
      if (!start) start = now + delay;
      const p = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = 1 - Math.pow(1 - p, 4);
      setValue(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
