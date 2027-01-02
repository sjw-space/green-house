import { Children, isValidElement } from "react";
import {
  components,
  type CSSObjectWithLabel,
  type GroupBase,
  type GroupProps,
  type MenuListProps,
} from "react-select";

/** Headings of the suggested names and of the rest of the list. */
export const suggestedGroupStyles = {
  group: (base: CSSObjectWithLabel) => ({ ...base, padding: 0 }),
  groupHeading: (base: CSSObjectWithLabel) => ({
    ...base,
    margin: 0,
    padding: "8px 12px 4px",
    color: "var(--muted-foreground)",
    fontSize: 12,
    fontWeight: 600,
    textTransform: "none" as const,
  }),
};

/** A group that screen readers announce with its heading. */
export function SuggestedGroup<
  Option,
  Multi extends boolean,
  Group extends GroupBase<Option>,
>(props: GroupProps<Option, Multi, Group>) {
  return (
    <components.Group
      {...props}
      innerProps={{
        ...props.innerProps,
        role: "group",
        "aria-labelledby": props.headingProps.id,
      }}
    />
  );
}

const PINNED_HEADING_HEIGHT = 30;
const PINNED_ROW_HEIGHT = 37;

/** Keeps a short last group marked `pinned` in sight below the scrolling list. */
export function PinnedGroupMenuList<
  Option,
  Multi extends boolean,
  Group extends GroupBase<Option>,
>({
  children,
  innerProps,
  innerRef,
  maxHeight,
}: MenuListProps<Option, Multi, Group>) {
  const rows = Children.toArray(children);
  const last = rows.at(-1);
  const group =
    isValidElement<{ data?: { pinned?: boolean; options?: unknown[] } }>(
      last,
    ) && last.props.data?.pinned
      ? last
      : null;
  const groupHeight =
    PINNED_HEADING_HEIGHT +
    PINNED_ROW_HEIGHT * (group?.props.data?.options?.length ?? 0);
  // On a short screen the group scrolls with the others instead of hiding them.
  const pinned =
    group && maxHeight - groupHeight >= PINNED_ROW_HEIGHT * 2 ? group : null;
  const listed = pinned ? rows.slice(0, -1) : rows;
  return (
    <div {...innerProps}>
      <div
        ref={innerRef}
        className="relative overflow-y-auto"
        style={{ maxHeight: maxHeight - (pinned ? groupHeight : 0) }}
      >
        {listed}
      </div>
      {pinned ? (
        <div className={listed.length ? "border-t border-border" : undefined}>
          {pinned}
        </div>
      ) : null}
    </div>
  );
}

const CREATE_ROW_HEIGHT = 45;

/** Keeps the option that registers a new name in sight below the scrolling list. */
export function CreatableMenuList<
  Option,
  Multi extends boolean,
  Group extends GroupBase<Option>,
>({
  children,
  innerProps,
  innerRef,
  maxHeight,
}: MenuListProps<Option, Multi, Group>) {
  const rows = Children.toArray(children);
  const last = rows.at(-1);
  const create =
    isValidElement<{ data?: { __isNew__?: boolean } }>(last) &&
    last.props.data?.__isNew__
      ? last
      : null;
  const listed = create ? rows.slice(0, -1) : rows;
  return (
    <div {...innerProps}>
      <div
        ref={innerRef}
        className="relative overflow-y-auto"
        style={{ maxHeight: maxHeight - (create ? CREATE_ROW_HEIGHT : 0) }}
      >
        {listed.length ? (
          listed
        ) : (
          <p className="px-3 py-2 text-sm text-muted-foreground">
            검색 결과가 없습니다.
          </p>
        )}
      </div>
      {create ? (
        <div className="border-t border-border font-semibold">{create}</div>
      ) : null}
    </div>
  );
}
