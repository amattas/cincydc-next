import * as React from "react";
export interface TabItem { value: string; label: string; count?: number }
/** Underlined uppercase tab strip for switching views within a page. */
export interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  items?: (string | TabItem)[];
  value?: string;
  onChange?: (value: string) => void;
}
export declare function Tabs(props: TabsProps): JSX.Element;
