/** The stored text when it is one of the choices. Anything else is the fallback. */
export function parseStoredChoice<T extends string>(
  text: string | null,
  choices: readonly T[],
  fallback: T,
): T {
  return choices.find((choice) => choice === text) ?? fallback;
}
