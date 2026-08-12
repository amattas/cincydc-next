import React from "react";

export function Radio({ name, value, checked, onChange, label, description, disabled, style, ...rest }) {
  return (
    <label style={{ display: "inline-flex", alignItems: "flex-start", gap: "var(--space-3)", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.45 : 1, ...style }} {...rest}>
      <input type="radio" name={name} value={value} checked={!!checked} onChange={onChange} disabled={disabled} style={{ position: "absolute", opacity: 0, width: 0, height: 0 }} />
      <span style={{ width: 16, height: 16, flex: "0 0 auto", marginTop: 1, display: "inline-flex", alignItems: "center", justifyContent: "center",
        background: "var(--surface-inset)", border: "1px solid " + (checked ? "var(--accent)" : "var(--border-control)"),
        borderRadius: "var(--radius-full)", transition: "var(--transition-control)" }}>
        {checked && <span style={{ width: 7, height: 7, background: "var(--accent)", borderRadius: "var(--radius-full)", boxShadow: "var(--glow-accent-soft)" }} />}
      </span>
      {(label || description) && <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ font: "var(--type-small)", color: "var(--text-body)" }}>{label}</span>
        {description && <span style={{ font: "var(--type-small)", fontSize: "var(--text-xs)", color: "var(--text-faint)" }}>{description}</span>}
      </span>}
    </label>
  );
}
