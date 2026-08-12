import * as React from "react";
/**
 * Surface container: event listings, CTF panels, member info.
 * @startingPoint section="Core" subtitle="Card surfaces with header and footer" viewport="700x300"
 */
export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "inset" | "accent";
  /** Adds green border + glow on hover; use when the whole card is a link. */
  interactive?: boolean;
  /** Uppercase mono strip at the top — treat like a window title bar. */
  header?: React.ReactNode;
  footer?: React.ReactNode;
}
export declare function Card(props: CardProps): JSX.Element;
