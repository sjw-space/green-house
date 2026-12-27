// Size of the fixed reading instructions, compared with a git revision:
//   node scripts/instruction-size.mjs [revision]
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const revision = process.argv[2] ?? "HEAD";
const root = fileURLToPath(new URL("..", import.meta.url));
const read = (source) => {
  const match = /export const instructions = `([\s\S]*?)`;/.exec(source);
  if (!match) throw new Error("instructions not found");
  return match[1].replace(/\\([`$\\])/g, "$1");
};
const measure = (text) => ({
  characters: [...text].length,
  lines: text.split("\n").length,
  bullets: text.split("\n").filter((line) => line.startsWith("- ")).length,
});

const now = read(readFileSync(join(root, "src/contracts.ts"), "utf8"));
const before = read(
  execFileSync("git", ["show", `${revision}:./src/contracts.ts`], {
    cwd: root,
    encoding: "utf8",
  }),
);
const directory = mkdtempSync(join(tmpdir(), "instruction-size-"));
let added = 0;
let removed = 0;
try {
  writeFileSync(join(directory, "a"), before + "\n");
  writeFileSync(join(directory, "b"), now + "\n");
  let diff = "";
  try {
    execFileSync("diff", ["a", "b"], { cwd: directory });
  } catch (error) {
    if (error.status !== 1) throw error;
    diff = error.stdout.toString();
  }
  for (const line of diff.split("\n")) {
    if (line.startsWith("> ")) added++;
    if (line.startsWith("< ")) removed++;
  }
} finally {
  rmSync(directory, { recursive: true });
}
const from = measure(before);
const to = measure(now);
const change = to.characters - from.characters;
console.log(
  JSON.stringify(
    {
      revision,
      before: from,
      after: to,
      addedLines: added,
      removedLines: removed,
      characterChange: change,
      characterChangePercent: Number(
        ((change / from.characters) * 100).toFixed(1),
      ),
    },
    null,
    2,
  ),
);
