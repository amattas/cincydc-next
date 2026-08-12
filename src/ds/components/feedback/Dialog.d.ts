import * as React from "react";
/** Modal over a blurred near-black veil. Title is uppercase green mono. */
export interface DialogProps extends React.HTMLAttributes<HTMLDivElement> {
  open?: boolean;
  title?: string;
  footer?: React.ReactNode;
  onClose?: () => void;
  width?: number;
  /** Pin the overlay to the nearest positioned ancestor instead of the viewport. Demo/preview use only. */
  contained?: boolean;
}
export declare function Dialog(props: DialogProps): JSX.Element;
