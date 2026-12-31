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

/** A number is read out: 영, 일, 이, 삼, 사, 오, 육, 칠, 팔, 구. */
const DIGIT_FINALS = [21, RIEUL, 0, 16, 0, 0, 1, RIEUL, RIEUL, 0];

/** Adds the particle that fits the last letter; both forms when it is neither Hangul nor a digit. */
export function withParticle(word: string, particle: keyof typeof forms) {
  const last = word.at(-1) ?? "";
  if (last >= "0" && last <= "9")
    return word + forms[particle](DIGIT_FINALS[Number(last)]);
  const code = last.charCodeAt(0);
  if (!(code >= HANGUL_FIRST && code <= HANGUL_LAST))
    return word + unknown[particle];
  return word + forms[particle]((code - HANGUL_FIRST) % FINALS);
}
