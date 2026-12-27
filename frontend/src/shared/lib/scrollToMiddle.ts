/**
 * Scrolls only up and down to put the element in the middle. `scrollIntoView` would also shift a
 * carousel around it sideways, off its own position.
 */
export function scrollToMiddle(element: Element | null | undefined) {
  let parent = element?.parentElement ?? null;
  while (parent && !/auto|scroll/.test(getComputedStyle(parent).overflowY))
    parent = parent.parentElement;
  if (!element || !parent) return;
  const target = element.getBoundingClientRect();
  const view = parent.getBoundingClientRect();
  parent.scrollTop +=
    target.top + target.height / 2 - (view.top + view.height / 2);
}
