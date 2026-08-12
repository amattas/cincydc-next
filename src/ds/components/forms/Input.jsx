import React from "react";
import { Icon } from "../core/Icon.jsx";

export function Input({ icon, invalid, disabled, size = "md", style, ...rest }) {
  const [focus, setFocus] = React.useState(false);
  const h = size === "sm" ? "var(--control-h-sm)" : size === "lg" ? "var(--control-h-lg)" : "var(--control-h-md)";
  return (
    <div style={{ position: "relative", display: "flex", alignItems: "center", width: "100%" }}>
      {icon && <span style={{ position: "absolute", left: 10, color: focus ? "var(--accent)" : "var(--text-faint)", display: "flex" }}><Icon name={icon} size={14} /></span>}
      <input disabled={disabled} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={{ height: h, padding: icon ? "0 12px 0 30px" : "0 12px", ...{ width: "100%", boxSizing: "border-box", background: "var(--surface-inset)", color: "var(--text-body)",
      border: "1px solid " + (invalid ? "var(--red-600)" : focus ? "var(--accent)" : "var(--border-control)"),
      borderRadius: "var(--radius-1)", font: "var(--type-body)", fontSize: "var(--text-sm)",
      boxShadow: focus ? "var(--glow-accent-soft)" : "none", outline: "none",
      transition: "var(--transition-control)", opacity: disabled ? 0.45 : 1 }, ...style }} {...rest} />
    </div>
  );
}
