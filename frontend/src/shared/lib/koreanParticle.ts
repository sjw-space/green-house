const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;
const FINALS = 28;
const RIEUL = 8;

const forms = {
  "와/과": (final: number) => (final ? "과" : "와"),
  "로/으로": (final: number) => (final && final !== RIEUL ? "으로" : "로"),
  "을/를": (final: number) => (final ? "을" : "를"),
  "은/는": (final: number) => (final ? "은" : "는"),
  "이/가": (final: number) => (final ? "이" : "가"),
};

const unknown = {
  "와/과": "와(과)",
  "로/으로": "(으)로",
  "을/를": "을(를)",
  "은/는": "은(는)",
  "이/가": "이(가)",
} satisfies Record<keyof typeof forms, string>;

/** Adds the particle that fits the last letter; both forms when it is not Hangul. */
export function withParticle(word: string, particle: keyof typeof forms) {
  const code = word.charCodeAt(word.length - 1);
  if (!(code >= HANGUL_FIRST && code <= HANGUL_LAST))
    return word + unknown[particle];
  return word + forms[particle]((code - HANGUL_FIRST) % FINALS);
}
