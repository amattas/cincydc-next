import React from "react";
import { Icon } from "../core/Icon.jsx";

export function Select({ options = [], invalid, disabled, size = "md", style, ...rest }) {
  const [focus, setFocus] = React.useState(false);
  const h = size === "sm" ? "var(--control-h-sm)" : size === "lg" ? "var(--control-h-lg)" : "var(--control-h-md)";
  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center", width: "100%" }}>
      <select disabled={disabled} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={{ height: h, padding: "0 32px 0 12px", appearance: "none", cursor: "pointer", ...{ width: "100%", boxSizing: "border-box", background: "var(--surface-inset)", color: "var(--text-body)",
      border: "1px solid " + (invalid ? "var(--red-600)" : focus ? "var(--accent)" : "var(--border-control)"),
      borderRadius: "var(--radius-1)", font: "var(--type-body)", fontSize: "var(--text-sm)",
      boxShadow: focus ? "var(--glow-accent-soft)" : "none", outline: "none",
      transition: "var(--transition-control)", opacity: disabled ? 0.45 : 1 }, ...style }} {...rest}>
        {options.map(o => {
          const opt = typeof o === "string" ? { value: o, label: o } : o;
          return <option key={opt.value} value={opt.value}>{opt.label}</option>;
        })}
      </select>
      <span style={{ position: "absolute", right: 10, pointerEvents: "none", color: focus ? "var(--accent)" : "var(--text-faint)", display: "flex" }}><Icon name="chevron-down" size={14} /></span>
    </div>
  );
}
