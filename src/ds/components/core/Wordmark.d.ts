import * as React from "react";
/**
 * Typographic brand mark — CincyDC ships no drawn logo, so this is the mark.
 * @startingPoint section="Brand" subtitle="Wordmark with blinking caret" viewport="700x180"
 */
export interface WordmarkProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Cap height in px. Nav uses 20, hero uses 64+. */
  size?: number;
  /** Blinking block caret after the mark. Off for dense UI. */
  showCaret?: boolean;
  /** Small uppercase line under the mark, e.g. "DEF CON GROUP · CINCINNATI". */
  tagline?: string;
}
export declare function Wordmark(props: WordmarkProps): JSX.Element;
