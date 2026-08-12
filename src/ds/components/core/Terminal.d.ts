import * as React from "react";
export interface TerminalLine {
  text: string;
  /** Prompt glyph; pass false for output lines. */
  prompt?: string | false;
  tone?: "default" | "muted" | "accent" | "danger";
}
/**
 * Faux terminal block — the signature CincyDC hero/quote device.
 * @startingPoint section="Brand" subtitle="Terminal block with scanlines" viewport="700x300"
 */
export interface TerminalProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Title-bar path, e.g. "cincydc@ctf:~". */
  title?: string;
  lines?: (string | TerminalLine)[];
  caret?: boolean;
}
export declare function Terminal(props: TerminalProps): JSX.Element;
