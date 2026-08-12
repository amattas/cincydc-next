import React from "react";
import { Icon } from "../core/Icon.jsx";

const TONES = {
  success: ["var(--accent)", "check-circle"],
  error: ["var(--danger)", "alert-octagon"],
  info: ["var(--info)", "info"],
  warn: ["var(--warn)", "alert-triangle"]
};

export function Toast({ tone = "success", title, message, onClose, style, ...rest }) {
  const [color, icon] = TONES[tone] || TONES.info;
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-4)", minWidth: 300, maxWidth: 420,
      padding: "var(--space-4) var(--space-5)", background: "var(--surface-raised)",
      border: "1px solid var(--border-default)", borderLeft: "2px solid " + color,
      borderRadius: "var(--radius-1)", boxShadow: "var(--shadow-pop)", ...style }} {...rest}>
      <span style={{ color, display: "flex", marginTop: 1 }}><Icon name={icon} size={16} /></span>
      <span style={{ display: "flex", flexDirection: "column", gap: 3, flex: 1 }}>
        <span style={{ font: "var(--type-label)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", color: "var(--text-body)" }}>{title}</span>
        {message && <span style={{ font: "var(--type-small)", fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>{message}</span>}
      </span>
      {onClose && <span onClick={onClose} style={{ cursor: "pointer", color: "var(--text-faint)", display: "flex" }}><Icon name="x" size={14} /></span>}
    </div>
  );
}
