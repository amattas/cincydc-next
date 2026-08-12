import React from "react";

const PADS = { sm: "0 10px", md: "0 16px", lg: "0 22px" };
const HEIGHTS = { sm: "var(--control-h-sm)", md: "var(--control-h-md)", lg: "var(--control-h-lg)" };
const SIZES = { sm: "var(--text-2xs)", md: "var(--text-xs)", lg: "var(--text-sm)" };

export function Button({ variant = "primary", size = "md", disabled, block, prefix, suffix, children, style, ...rest }) {
  const [hover, setHover] = React.useState(false);
  const [down, setDown] = React.useState(false);
  const skins = {
    primary: {
      base: { background: "var(--accent)", color: "var(--text-inverse)", border: "1px solid var(--accent)" },
      hover: { background: "var(--accent-hover)", borderColor: "var(--accent-hover)", boxShadow: "var(--glow-accent-soft)" }
    },
    secondary: {
      base: { background: "transparent", color: "var(--accent)", border: "1px solid var(--accent-dim)" },
      hover: { background: "var(--accent-wash)", borderColor: "var(--accent)" }
    },
    ghost: {
      base: { background: "transparent", color: "var(--text-muted)", border: "1px solid transparent" },
      hover: { background: "var(--surface-raised)", color: "var(--text-body)" }
    },
    danger: {
      base: { background: "var(--danger-wash)", color: "var(--red-400)", border: "1px solid var(--red-600)" },
      hover: { background: "var(--red-400)", color: "var(--text-inverse)", borderColor: "var(--red-400)" }
    }
  };
  const skin = skins[variant] || skins.primary;
  return (
    <button
      disabled={disabled}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => { setHover(false); setDown(false); }}
      onMouseDown={() => setDown(true)}
      onMouseUp={() => setDown(false)}
      style={{
        display: block ? "flex" : "inline-flex", width: block ? "100%" : undefined,
        alignItems: "center", justifyContent: "center", gap: "var(--space-3)",
        height: HEIGHTS[size], padding: PADS[size], borderRadius: "var(--radius-1)",
        font: "var(--type-label)", fontSize: SIZES[size], fontFamily: "var(--font-mono)", fontWeight: "var(--weight-bold)",
        letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", whiteSpace: "nowrap",
        cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.4 : 1,
        transition: "var(--transition-control), transform var(--dur-1) var(--ease-out)",
        transform: down && !disabled ? "translateY(1px)" : "none",
        ...skin.base, ...(hover && !disabled ? skin.hover : null), ...style
      }}
      {...rest}
    >
      {prefix}{children}{suffix}
    </button>
  );
}
