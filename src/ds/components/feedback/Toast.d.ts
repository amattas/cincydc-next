import * as React from "react";
/** Transient status message. The one place a 2px colored left border is allowed. */
export interface ToastProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: "success" | "error" | "info" | "warn";
  title?: string;
  message?: string;
  onClose?: () => void;
}
export declare function Toast(props: ToastProps): JSX.Element;
