import { Scramble, Words } from "../lib/motion";

export function PageHead({ index, eyebrow, title, sub }) {
  return (
    <header className="page-head">
      <p className="kicker">
        {index && <span className="kicker-num">{index}</span>}
        <Scramble text={eyebrow} delay={60} />
      </p>
      <h1 className="page-title">
        <Words text={title} start={80} />
      </h1>
      {sub && (
        <p className="page-sub fade" style={{ "--d": "280ms" }}>
          {sub}
        </p>
      )}
    </header>
  );
}

export function NumberField({ label, suffix, value, onChange, min, max, step = 1, error }) {
  return (
    <label className={error ? "field field-bad" : "field"}>
      <input
        className="input"
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        placeholder=" "
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      <span className="float">{label}</span>
      {suffix && <span className="suffix">{suffix}</span>}
      {error && <span className="error">{error}</span>}
    </label>
  );
}

export function SubmitButton({ children, disabled }) {
  return (
    <button type="submit" className="btn-primary btn-block" disabled={disabled}>
      <span className="btn-label">{children}</span>
      <span className="btn-arrow" aria-hidden="true">
        →
      </span>
    </button>
  );
}

export function Empty({ title, sub }) {
  return (
    <div className="empty">
      <span className="empty-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <p className="empty-title">{title}</p>
      <p className="empty-sub">{sub}</p>
    </div>
  );
}
