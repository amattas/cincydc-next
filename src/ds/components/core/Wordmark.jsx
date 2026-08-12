import React from "react";

/** Typographic brand mark. CincyDC has no drawn logo — the wordmark IS the mark. */
export function Wordmark({ size = 24, showCaret = true, tagline, style, ...rest }) {
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 4, ...style }} {...rest}>
      <span style={{ display: "inline-flex", alignItems: "baseline", gap: 0, fontFamily: "var(--font-display)", fontWeight: "var(--weight-bold)", fontSize: size, letterSpacing: "var(--tracking-tight)", lineHeight: 1, color: "var(--text-body)" }}>
        <span style={{ color: "var(--accent)" }}>Cincy</span>
        <span>DC</span>
        {showCaret && <span style={{ width: size * 0.5, height: size * 0.9, marginLeft: size * 0.16, background: "var(--accent)", animation: "cdc-caret 1.1s steps(1,end) infinite" }} />}
      </span>
      {tagline && <span style={{ font: "var(--type-label)", fontSize: Math.max(9, size * 0.34), letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", color: "var(--text-faint)" }}>{tagline}</span>}
    </span>
  );
}
