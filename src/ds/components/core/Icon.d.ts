import * as React from "react";
/** Lucide glyph wrapper, bundled via the lucide-react npm package. */
export interface IconProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** kebab-case Lucide name, e.g. "shield-alert". */
  name: string;
  size?: number;
  /** Default 1.75 — CincyDC runs Lucide slightly lighter than stock. */
  strokeWidth?: number;
  color?: string;
}
export declare function Icon(props: IconProps): JSX.Element;
