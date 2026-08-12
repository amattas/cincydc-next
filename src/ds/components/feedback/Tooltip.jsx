import React from "react";

export function Tooltip({ label, placement = "top", children, style, ...rest }) {
  const [show, setShow] = React.useState(false);
  const pos = {
    top: { bottom: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)" },
    bottom: { top: "calc(100% + 6px)", left: "50%", transform: "translateX(-50%)" },
    left: { right: "calc(100% + 6px)", top: "50%", transform: "translateY(-50%)" },
    right: { left: "calc(100% + 6px)", top: "50%", transform: "translateY(-50%)" }
  }[placement];
  return (
    <span style={{ position: "relative", display: "inline-flex", ...style }}
      onMouseEnter={() => setShow(true)} onMouseLeave={() => setShow(false)} {...rest}>
      {children}
      {show && <span style={{ position: "absolute", ...pos, zIndex: 40, whiteSpace: "nowrap",
        padding: "4px 8px", background: "var(--ink-1000)", color: "var(--green-300)",
        border: "1px solid var(--border-default)", borderRadius: "var(--radius-1)",
        font: "var(--type-label)", fontSize: "var(--text-2xs)", letterSpacing: "var(--tracking-wide)" }}>{label}</span>}
    </span>
  );
}
