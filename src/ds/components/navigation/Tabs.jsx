import React from "react";

export function Tabs({ items = [], value, onChange, style, ...rest }) {
  const [hover, setHover] = React.useState(null);
  return (
    <div role="tablist" style={{ display: "flex", gap: "var(--space-6)", borderBottom: "1px solid var(--border-subtle)", ...style }} {...rest}>
      {items.map(it => {
        const tab = typeof it === "string" ? { value: it, label: it } : it;
        const active = tab.value === value;
        return (
          <button key={tab.value} role="tab" aria-selected={active} onClick={() => onChange && onChange(tab.value)}
            onMouseEnter={() => setHover(tab.value)} onMouseLeave={() => setHover(null)}
            style={{ background: "none", border: "none", padding: "0 0 10px", cursor: "pointer",
              font: "var(--type-label)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase",
              color: active ? "var(--accent)" : hover === tab.value ? "var(--text-body)" : "var(--text-faint)",
              borderBottom: "2px solid " + (active ? "var(--accent)" : "transparent"), marginBottom: -1,
              transition: "var(--transition-control)" }}>
            {tab.label}{tab.count != null && <span style={{ marginLeft: 6, color: "var(--text-faint)" }}>[{tab.count}]</span>}
          </button>
        );
      })}
    </div>
  );
}
