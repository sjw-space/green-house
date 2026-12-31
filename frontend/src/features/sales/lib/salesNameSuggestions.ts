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
