import React from "react";

export function Textarea({ invalid, disabled, rows = 4, style, ...rest }) {
  const [focus, setFocus] = React.useState(false);
  return (
    <textarea rows={rows} disabled={disabled} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
      style={{ padding: "10px 12px", resize: "vertical", lineHeight: "var(--leading-normal)", ...{ width: "100%", boxSizing: "border-box", background: "var(--surface-inset)", color: "var(--text-body)",
      border: "1px solid " + (invalid ? "var(--red-600)" : focus ? "var(--accent)" : "var(--border-control)"),
      borderRadius: "var(--radius-1)", font: "var(--type-body)", fontSize: "var(--text-sm)",
      boxShadow: focus ? "var(--glow-accent-soft)" : "none", outline: "none",
      transition: "var(--transition-control)", opacity: disabled ? 0.45 : 1 }, ...style }} {...rest} />
  );
}
