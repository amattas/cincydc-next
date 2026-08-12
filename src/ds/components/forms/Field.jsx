import React from "react";

export function Field({ label, hint, error, required, htmlFor, children, style, ...rest }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)", ...style }} {...rest}>
      {label && <label htmlFor={htmlFor} style={{ font: "var(--type-label)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", color: "var(--text-muted)" }}>
        {label}{required && <span style={{ color: "var(--danger)", marginLeft: 4 }}>*</span>}
      </label>}
      {children}
      {(error || hint) && <span style={{ font: "var(--type-small)", fontSize: "var(--text-xs)", color: error ? "var(--red-400)" : "var(--text-faint)" }}>
        {error ? "! " + error : hint}
      </span>}
    </div>
  );
}
