import * as React from "react";
/** Status pill: event state, CTF difficulty, "members only". Uppercase, 2px radius. */
export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: "accent" | "danger" | "warn" | "info" | "neutral";
  /** Glowing status dot — use for live/now states. */
  dot?: boolean;
}
export declare function Badge(props: BadgeProps): JSX.Element;
