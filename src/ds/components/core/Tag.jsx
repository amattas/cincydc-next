import React from "react";

export function Tag({ children, onRemove, interactive, style, ...rest }) {
  const [hover, setHover] = React.useState(false);
  return (
    <span onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "2px 8px",
        background: hover && interactive ? "var(--accent-wash)" : "transparent",
        color: hover && interactive ? "var(--green-400)" : "var(--text-muted)",
        border: "1px solid var(--border-subtle)", borderRadius: "var(--radius-1)",
        font: "var(--type-small)", fontSize: "var(--text-xs)", cursor: interactive ? "pointer" : "default",
        transition: "var(--transition-control)", ...style }} {...rest}>
      <span style={{ color: "var(--accent-text)" }}>#</span>{children}
      {onRemove && <span onClick={onRemove} style={{ cursor: "pointer", color: "var(--text-faint)" }}>×</span>}
    </span>
  );
}
