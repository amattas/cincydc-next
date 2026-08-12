import React from "react";
import { IconButton } from "../core/IconButton.jsx";

export function Dialog({ open = true, title, footer, onClose, width = 480, contained, children, style, ...rest }) {
  if (!open) return null;
  return (
    <div style={{ position: contained ? "absolute" : "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
      background: "rgba(4,7,5,.78)", backdropFilter: "var(--blur-veil)", zIndex: 50 }} onClick={onClose}>
      <div role="dialog" onClick={e => e.stopPropagation()}
        style={{ width, maxWidth: "92%", background: "var(--surface-card)", border: "1px solid var(--border-default)",
          borderRadius: "var(--radius-2)", boxShadow: "var(--shadow-pop)", ...style }} {...rest}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)",
          padding: "var(--space-4) var(--space-4) var(--space-4) var(--space-5)", borderBottom: "1px solid var(--border-subtle)" }}>
          <span style={{ font: "var(--type-label)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", color: "var(--accent)" }}>{title}</span>
          {onClose && <IconButton name="x" label="Close" size="sm" onClick={onClose} />}
        </div>
        <div style={{ padding: "var(--space-5)", font: "var(--type-body)", fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>{children}</div>
        {footer && <div style={{ display: "flex", justifyContent: "flex-end", gap: "var(--space-3)", padding: "var(--space-4) var(--space-5)", borderTop: "1px solid var(--border-subtle)" }}>{footer}</div>}
      </div>
    </div>
  );
}
