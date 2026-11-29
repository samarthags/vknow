import { Words } from "../lib/motion";


export function PageHead({ eyebrow, title, sub }) {
  return (
    <header className="page-head">
      <p className="eyebrow fade" style={{ "--d": "0ms" }}>
        {eyebrow}
      </p>
      <h1 className="page-title">
        <Words text={title} start={60} />
      </h1>
      {sub && (
        <p className="page-sub fade" style={{ "--d": "260ms" }}>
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

export function Empty({ icon: Icon, title, sub }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Icon aria-hidden="true" />
      </span>
      <p className="empty-title">{title}</p>
      <p className="empty-sub">{sub}</p>
    </div>
  );
}
