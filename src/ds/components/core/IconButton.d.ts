import * as React from "react";
/** Square icon-only control for toolbars, cards and nav. Always pass a label for a11y. */
export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Lucide icon name, e.g. "terminal", "github", "calendar". */
  name: string;
  /** Accessible label + tooltip text. */
  label: string;
  size?: "sm" | "md" | "lg";
  variant?: "ghost" | "outline" | "solid";
}
export declare function IconButton(props: IconButtonProps): JSX.Element;
