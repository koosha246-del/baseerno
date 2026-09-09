/**
 * i18n audit — enforces `en` parity with `fa` and tracks hard-coded strings.
 *
 * Why parity matters: `MessagePath` is derived from `messages.fa` only, so
 * TypeScript happily lets a component reference a path that has NO `en`
 * translation. `resolveMessage` then silently falls back to the Persian
 * string — so an English-locale render would quietly show Farsi. This script
 * makes that drift a build failure instead of a silent bug.
 *
 * Checks:
 *   1. (FAILING) every fa key exists in en, and vice-versa.
 *   2. (REPORT) count of Persian string literals living outside messages.ts,
 *      as a migration metric for future work (not enforced).
 *
 * Usage:  npm run i18n:audit
 */
import { messages } from "../src/lib/i18n/messages";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

type Tree = Record<string, unknown>;

/** Collect the dot-paths of all leaf (string) keys in a message tree. */
function leafPaths(node: Tree, prefix = ""): string[] {
  const out: string[] = [];
  for (const [key, value] of Object.entries(node)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.push(path);
    else if (value && typeof value === "object") out.push(...leafPaths(value as Tree, path));
  }
  return out;
}

const fa = leafPaths(messages.fa as Tree);
const en = leafPaths(messages.en as Tree);
const faSet = new Set(fa);
const enSet = new Set(en);

const missingInEn = fa.filter((p) => !enSet.has(p));
const extraInEn = en.filter((p) => !faSet.has(p));

let failed = false;

console.log("── i18n: fa/en key parity ──");
console.log(`  fa keys: ${fa.length}   en keys: ${en.length}`);

if (missingInEn.length) {
  failed = true;
  console.error(`  ✗ ${missingInEn.length} key(s) present in fa but MISSING in en:`);
  for (const p of missingInEn) console.error(`      - ${p}`);
}
if (extraInEn.length) {
  failed = true;
  console.error(`  ✗ ${extraInEn.length} key(s) present in en but MISSING in fa:`);
  for (const p of extraInEn) console.error(`      - ${p}`);
}
if (!missingInEn.length && !extraInEn.length) {
  console.log("  ✓ en and fa have identical key sets");
}

// ─── Soft metric: hard-coded Persian literals outside the message tree ────
// Arabic-script range (؀-ۿ) plus Persian-only letters. We only count string
// content in JSX/text, not imports or paths. This is informational — a large
// count is expected today; the goal is to shrink it over time.
const PERSIAN_RE = /[\u0600-\u06FF\uFB8E-\uFDFF]+/;

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (entry === "node_modules" || entry === ".next" || entry === "__tests__") continue;
    const st = statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else if (/\.tsx?$/.test(entry) && !full.endsWith("messages.ts")) acc.push(full);
  }
  return acc;
}

let hardCodedFiles = 0;
let hardCodedLines = 0;
for (const file of walk(join(process.cwd(), "src"))) {
  const lines = readFileSync(file, "utf8").split("\n");
  let fileHits = 0;
  for (const line of lines) {
    // Skip comment lines to reduce noise.
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) continue;
    if (PERSIAN_RE.test(line)) fileHits++;
  }
  if (fileHits) {
    hardCodedFiles++;
    hardCodedLines += fileHits;
  }
}

console.log("── i18n: hard-coded Persian literals (outside messages.ts) ──");
console.log(`  ~${hardCodedLines} line(s) across ${hardCodedFiles} file(s) still inline Persian text`);
console.log("  (informational metric — migrate to t() over time; not enforced)");

if (failed) {
  console.error("\ni18n audit FAILED: resolve en/fa key drift above.");
  process.exit(1);
}
console.log("\ni18n audit passed.");
