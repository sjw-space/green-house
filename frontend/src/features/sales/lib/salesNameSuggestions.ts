type SuggestedOption = { value: string };
export type SuggestedGroup<Option> = { label: string; options: Option[] };

/** Names close to the one on the photo come first and are not listed again below. */
export function withSuggestedGroup<Option extends SuggestedOption>(
  suggested: Option[],
  others: Option[],
  othersLabel: string,
): (Option | SuggestedGroup<Option>)[] {
  if (!suggested.length) return others;
  const listed = new Set(suggested.map((option) => option.value));
  return [
    { label: "사진과 비슷한 이름", options: suggested },
    {
      label: othersLabel,
      options: others.filter((option) => !listed.has(option.value)),
    },
  ];
}

const PINNED_ROWS = 3;

/** Closes the list with its own heading. A short group stays in sight below the list. */
export function withLastGroup<Option extends SuggestedOption>(
  options: (Option | SuggestedGroup<Option>)[],
  label: string,
  last: Option[],
): (Option | (SuggestedGroup<Option> & { pinned?: boolean }))[] {
  const listed = new Set(
    options.flatMap((option) =>
      "options" in option
        ? option.options.map((inner) => inner.value)
        : option.value,
    ),
  );
  const rest = last.filter((option) => !listed.has(option.value));
  return rest.length
    ? [...options, { label, options: rest, pinned: rest.length <= PINNED_ROWS }]
    : options;
}

export function isSameName(left: string, right: string) {
  const plain = (name: string) => name.replace(/\s+/g, "").toLowerCase();
  return plain(left) === plain(right);
}

/**
 * The name to offer for registration: what was typed, or else the name on the photo.
 *
 * @returns null when there is no name or it is registered already
 */
export function nameToRegister(
  typed: string,
  written: string,
  registered: string[],
) {
  const name = typed.trim() || written.trim();
  return name && !registered.some((other) => isSameName(other, name))
    ? name
    : null;
}
