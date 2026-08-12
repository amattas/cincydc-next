import React from "react";
import { icons } from "lucide-react";

/** Thin wrapper over the Lucide icon set (bundled via the pinned lucide-react package). */
export function Icon({ name, size = 16, strokeWidth = 1.75, color = "currentColor", style, ...rest }) {
  const key = name.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
  const LucideIcon = icons[key];
  return (
    <span aria-hidden="true" style={{ display: "inline-flex", width: size, height: size, color, flex: "0 0 auto", ...style }} {...rest}>
      {LucideIcon ? <LucideIcon size={size} strokeWidth={strokeWidth} /> : null}
    </span>
  );
}
