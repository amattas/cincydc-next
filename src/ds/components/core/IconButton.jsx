import React from "react";
import { Icon } from "./Icon.jsx";

const HEIGHTS = { sm: 28, md: 36, lg: 46 };

export function IconButton({ name, label, size = "md", variant = "ghost", disabled, style, ...rest }) {
  const [hover, setHover] = React.useState(false);
  const skins = {
    ghost: { color: "var(--text-muted)", background: "transparent", border: "1px solid transparent" },
    outline: { color: "var(--accent)", background: "transparent", border: "1px solid var(--border-control)" },
    solid: { color: "var(--text-inverse)", background: "var(--accent)", border: "1px solid var(--accent)" }
  };
  const hovers = {
    ghost: { color: "var(--accent)", background: "var(--surface-raised)" },
    outline: { borderColor: "var(--accent)", background: "var(--accent-wash)" },
    solid: { background: "var(--accent-hover)", boxShadow: "var(--glow-accent-soft)" }
  };
  const d = HEIGHTS[size];
  return (
    <button aria-label={label} title={label} disabled={disabled}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: d, height: d,
        borderRadius: "var(--radius-1)", cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.4 : 1,
        transition: "var(--transition-control)", ...skins[variant], ...(hover && !disabled ? hovers[variant] : null), ...style }}
      {...rest}>
      <Icon name={name} size={size === "sm" ? 14 : size === "lg" ? 20 : 16} />
    </button>
  );
}
