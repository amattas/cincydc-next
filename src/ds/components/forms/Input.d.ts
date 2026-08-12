import * as React from "react";
/** Single-line text input. Inset near-black field, green border + glow on focus. */
export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Lucide icon name shown inside the field. */
  icon?: string;
  invalid?: boolean;
  size?: "sm" | "md" | "lg";
}
export declare function Input(props: InputProps): JSX.Element;
