import React from "react";

const TONES = {
  accent: ["var(--accent-wash)", "var(--green-400)", "var(--green-700)"],
  danger: ["var(--danger-wash)", "var(--red-400)", "var(--red-600)"],
  warn: ["var(--warn-wash)", "var(--amber-400)", "#7A5A10"],
  info: ["var(--info-wash)", "var(--cyan-400)", "#186273"],
  neutral: ["var(--surface-raised)", "var(--text-muted)", "var(--border-default)"]
};

export function Badge({ tone = "neutral", dot, children, style, ...rest }) {
  const [bg, fg, bd] = TONES[tone] || TONES.neutral;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "3px 8px", background: bg, color: fg,
      border: `1px solid ${bd}`, borderRadius: "var(--radius-1)", font: "var(--type-label)", fontSize: "var(--text-2xs)",
      letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", ...style }} {...rest}>
      {dot && <span style={{ width: 6, height: 6, background: fg, borderRadius: "var(--radius-full)", boxShadow: `0 0 8px ${fg}` }} />}
      {children}
    </span>
  );
}
