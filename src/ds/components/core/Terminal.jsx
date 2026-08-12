import React from "react";

/** Faux terminal block — the brand's hero/quote device. */
export function Terminal({ title = "cincydc@ctf:~", lines = [], caret = true, style, ...rest }) {
  return (
    <div style={{ background: "var(--surface-inset)", border: "1px solid var(--border-default)", borderRadius: "var(--radius-2)",
      overflow: "hidden", boxShadow: "var(--shadow-2)", ...style }} {...rest}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "8px 12px",
        background: "var(--surface-raised)", borderBottom: "1px solid var(--border-subtle)",
        font: "var(--type-label)", fontSize: "var(--text-2xs)", letterSpacing: "var(--tracking-caps)", color: "var(--text-faint)" }}>
        <span style={{ width: 7, height: 7, background: "var(--accent)", borderRadius: "var(--radius-full)" }} />
        {title}
      </div>
      <div style={{ padding: "var(--space-5)", font: "var(--type-terminal)", color: "var(--fg-1)",
        backgroundImage: "var(--texture-scanlines)" }}>
        {lines.map((l, i) => {
          const line = typeof l === "string" ? { text: l } : l;
          return (
            <div key={i} style={{ whiteSpace: "pre-wrap", color: line.tone === "muted" ? "var(--text-muted)" : line.tone === "danger" ? "var(--red-400)" : line.tone === "accent" ? "var(--accent)" : "var(--fg-1)" }}>
              {line.prompt !== false && <span style={{ color: "var(--accent-text)", marginRight: 8 }}>{line.prompt || "$"}</span>}
              {line.text}
            </div>
          );
        })}
        {caret && <span style={{ display: "inline-block", width: 9, height: 16, background: "var(--accent)", verticalAlign: "-3px", animation: "cdc-caret 1.1s steps(1,end) infinite" }} />}
      </div>
    </div>
  );
}
