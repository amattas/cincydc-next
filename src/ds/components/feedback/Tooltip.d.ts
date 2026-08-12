import * as React from "react";
/** Hover hint. Mono, green text on near-black — reads like a terminal hint. */
export interface TooltipProps extends React.HTMLAttributes<HTMLSpanElement> {
  label: string;
  placement?: "top" | "bottom" | "left" | "right";
}
export declare function Tooltip(props: TooltipProps): JSX.Element;
