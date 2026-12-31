import type { NavigationItem } from "./navigation";

/**
 * Drops development-only entries and children the user may not open. A section left with a single
 * child shows no sub navigation, because there is nothing to choose between.
 */
export function getVisibleNavigation(
  items: readonly NavigationItem[],
  options: {
    developmentMode: boolean;
    canManageOperations: boolean;
    hasProfile: boolean;
  },
): NavigationItem[] {
  return items
    .filter((item) => !item.developmentOnly || options.developmentMode)
    .map((item) => {
      if (!item.children) return item;
      const children = item.children.filter(
        (child) =>
          (!child.adminOnly || options.canManageOperations) &&
          (!child.profileOnly || options.hasProfile),
      );
      return { ...item, children: children.length > 1 ? children : undefined };
    });
}
