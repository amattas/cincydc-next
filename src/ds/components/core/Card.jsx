import React from "react";

export function Card({ variant = "default", interactive, header, footer, children, style, ...rest }) {
  const [hover, setHover] = React.useState(false);
  const variants = {
    default: { background: "var(--surface-card)", border: "1px solid var(--border-subtle)" },
    inset: { background: "var(--surface-inset)", border: "1px solid var(--border-subtle)" },
    accent: { background: "var(--surface-card)", border: "1px solid var(--accent-dim)" }
  };
  return (
    <div onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ display: "flex", flexDirection: "column", borderRadius: "var(--radius-2)", position: "relative",
        transition: "var(--transition-control)", cursor: interactive ? "pointer" : undefined,
        ...variants[variant],
        ...(interactive && hover ? { borderColor: "var(--accent)", boxShadow: "var(--glow-accent-soft)" } : null), ...style }} {...rest}>
      {header && <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)",
        padding: "var(--space-4) var(--space-5)", borderBottom: "1px solid var(--border-subtle)",
        font: "var(--type-label)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", color: "var(--text-faint)" }}>{header}</div>}
      <div style={{ padding: "var(--space-5)" }}>{children}</div>
      {footer && <div style={{ padding: "var(--space-4) var(--space-5)", borderTop: "1px solid var(--border-subtle)", color: "var(--text-muted)", font: "var(--type-small)" }}>{footer}</div>}
    </div>
  );
}
