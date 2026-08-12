import * as React from "react";
/** Multi-line text entry — talk proposals, writeups, contact notes. */
export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
}
export declare function Textarea(props: TextareaProps): JSX.Element;
