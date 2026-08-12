import * as React from "react";
export interface SelectOption { value: string; label: string }
/** Native select with brand skin and a Lucide chevron. */
export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  options?: (string | SelectOption)[];
  invalid?: boolean;
  size?: "sm" | "md" | "lg";
}
export declare function Select(props: SelectProps): JSX.Element;
