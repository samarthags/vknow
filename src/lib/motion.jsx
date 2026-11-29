import { Fragment, useEffect, useRef, useState } from "react";

export const reducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function trackPointer(e) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--mx", `${e.clientX - r.left}px`);
  el.style.setProperty("--my", `${e.clientY - r.top}px`);
}

export function useCountUp(target, duration = 1000, delay = 0) {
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
      setValue(target * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, delay]);
  return value;
}

export function useTween(target, duration = 600, initial = target) {
  const [value, setValue] = useState(initial);
  const current = useRef(initial);
  useEffect(() => {
    if (reducedMotion()) {
      current.current = target;
      setValue(target);
      return undefined;
    }
    const from = current.current;
    let raf = 0;
    let start = 0;
    const tick = (now) => {
      if (!start) start = now;
      const p = Math.min(1, (now - start) / duration);
      const v = from + (target - from) * (1 - Math.pow(1 - p, 3));
      current.current = v;
      setValue(v);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);
  return value;
}

export function Words({ text, start = 0, step = 70 }) {
  return text.split(" ").map((word, i) => (
    <Fragment key={`${word}-${i}`}>
      <span className="w">
        <span className="w-in" style={{ "--d": `${start + i * step}ms` }}>
          {word}
        </span>
      </span>{" "}
    </Fragment>
  ));
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&+=";
const randomize = (chars) =>
  chars.map((c) => (c === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0])).join("");

export function Scramble({ text, delay = 0, duration = 800 }) {
  const [out, setOut] = useState(() => (reducedMotion() ? text : randomize([...text])));
  useEffect(() => {
    if (reducedMotion()) {
      setOut(text);
      return undefined;
    }
    const chars = [...text];
    let raf = 0;
    let start = 0;
    let last = 0;
    const tick = (now) => {
      if (!start) start = now + delay;
      const p = Math.max(0, Math.min(1, (now - start) / duration));
      if (now - last > 40 || p === 1) {
        last = now;
        const shown = Math.floor(p * chars.length);
        setOut(
          chars
            .map((c, i) => (c === " " || i < shown ? c : GLYPHS[(Math.random() * GLYPHS.length) | 0]))
            .join("")
        );
      }
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, delay, duration]);
  return (
    <span className="scramble">
      <span className="sr">{text}</span>
      <span aria-hidden="true">{out}</span>
    </span>
  );
}

export function Reveal({ as: Tag = "div", className = "", delay = 0, children, ...rest }) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (reducedMotion() || !("IntersectionObserver" in window)) {
      setInView(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal${inView ? " in" : ""} ${className}`} style={{ "--d": `${delay}ms` }} {...rest}>
      {children}
    </Tag>
  );
}

export function Magnetic({ children, className = "", ...rest }) {
  const ref = useRef(null);
  const onMove = (e) => {
    if (e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--tx", `${(e.clientX - r.left - r.width / 2) * 0.12}px`);
    ref.current.style.setProperty("--ty", `${(e.clientY - r.top - r.height / 2) * 0.24}px`);
    trackPointer(e);
  };
  const onLeave = () => {
    if (!ref.current) return;
    ref.current.style.setProperty("--tx", "0px");
    ref.current.style.setProperty("--ty", "0px");
  };
  return (
    <button ref={ref} type="button" className={className} onPointerMove={onMove} onPointerLeave={onLeave} {...rest}>
      {children}
    </button>
  );
}
