import { Children, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";

export function findElement<P>(
  tree: ReactNode,
  matches: (element: ReactElement<P>) => boolean,
): ReactElement<P> | undefined {
  for (const child of Children.toArray(tree)) {
    if (!isValidElement<P & { children?: ReactNode }>(child)) continue;
    if (matches(child)) return child;
    const descendant = findElement(child.props.children, matches);
    if (descendant) return descendant;
  }
}
