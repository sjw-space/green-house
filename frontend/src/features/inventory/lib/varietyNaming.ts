type Named = { id: number; genus: string; name: string };

const plain = (name: string) => name.replace(/\s+/g, "").toLowerCase();

/** The variety that already has the name about to be given; an unchanged name is not checked. */
export function findTakenName<Variety extends Named>(
  current: Named,
  form: { genus: string; name: string },
  varieties: Variety[],
): Variety | null {
  const genus = form.genus.trim();
  const name = form.name.trim();
  if (!name || (genus === current.genus && name === current.name)) return null;
  return (
    varieties.find(
      (variety) =>
        variety.id !== current.id &&
        variety.genus === genus &&
        plain(variety.name) === plain(name),
    ) ?? null
  );
}

/**
 * What giving a numbered variety its name changes, and what it does not.
 *
 * @param number the number with its topic particle
 */
export function namingNote(number: string, groupCount: number) {
  return [
    `저장하면 ${number} 별칭으로 남습니다.`,
    groupCount
      ? `난 묶음 ${groupCount.toLocaleString()}개는 새 이름으로 바뀌고, 지난 전표에 적힌 이름은 그대로입니다.`
      : "지난 전표에 적힌 이름은 그대로입니다.",
  ].join(" ");
}
