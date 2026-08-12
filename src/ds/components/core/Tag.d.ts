import * as React from "react";
/** Topic label with a leading #. Used on talks, CTF categories, blog posts. */
export interface TagProps extends React.HTMLAttributes<HTMLSpanElement> {
  /** Adds hover affordance for filter chips. */
  interactive?: boolean;
  onRemove?: (e: React.MouseEvent) => void;
}
export declare function Tag(props: TagProps): JSX.Element;
