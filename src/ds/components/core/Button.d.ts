import * as React from "react";
/**
 * Primary action control. Uppercase mono label, 2px radius, phosphor-green fill.
 * @startingPoint section="Core" subtitle="Buttons in every variant and size" viewport="700x220"
 */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual weight. Use exactly one primary per view. */
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  block?: boolean;
  /** Leading node, usually an <Icon />. */
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
}
export declare function Button(props: ButtonProps): JSX.Element;
