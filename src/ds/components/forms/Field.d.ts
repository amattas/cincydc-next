import * as React from "react";
/** Label + hint/error wrapper for any form control. Labels are uppercase mono. */
export interface FieldProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: string;
  hint?: string;
  /** Renders in red, prefixed with "!". Replaces hint. */
  error?: string;
  required?: boolean;
  htmlFor?: string;
}
export declare function Field(props: FieldProps): JSX.Element;
