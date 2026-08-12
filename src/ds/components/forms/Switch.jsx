import React from "react";

export function Switch({ checked, onChange, label, disabled, style, ...rest }) {
  return (
    <label style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-4)", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.45 : 1, ...style }} {...rest}>
      <span style={{ position: "relative", width: 38, height: 20, flex: "0 0 auto", borderRadius: "var(--radius-1)",
        background: checked ? "var(--accent-wash)" : "var(--surface-inset)",
        border: "1px solid " + (checked ? "var(--accent)" : "var(--border-control)"),
        transition: "var(--transition-control)" }}>
        <span style={{ position: "absolute", top: 2, left: checked ? 20 : 2, width: 14, height: 14,
          background: checked ? "var(--accent)" : "var(--fg-2)", borderRadius: "1px",
          boxShadow: checked ? "var(--glow-accent-soft)" : "none",
          transition: "left var(--dur-2) var(--ease-out), background-color var(--dur-2) var(--ease-out)" }} />
      </span>
      <input type="checkbox" checked={!!checked} onChange={onChange} disabled={disabled} style={{ position: "absolute", opacity: 0, width: 0, height: 0 }} />
      {label && <span style={{ font: "var(--type-small)", color: "var(--text-body)" }}>{label}</span>}
    </label>
  );
}
