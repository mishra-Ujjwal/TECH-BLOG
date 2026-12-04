/**
 * Round-trip every Markdown field in content/ through the studio's rich-text editor
 * (Markdown -> TipTap -> Markdown) and check the page would render the same HTML.
 * If this fails, opening and saving a post in the studio would change it.
 *
 *   npm run content:check-rich-text
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { MarkdownManager } from "@tiptap/markdown";
import { renderMarkdown, toPlainText } from "../lib/markdown";
import { richTextExtensions, tidyMarkdown } from "../lib/rich-text-extensions";

const MARKDOWN_KEYS = new Set(["body", "answer", "summary", "about"]);
const manager = new MarkdownManager({ extensions: richTextExtensions() });

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (name.startsWith(".")) return [];
    return statSync(p).isDirectory() ? files(p) : name.endsWith(".json") ? [p] : [];
  });
}

function fields(value: unknown, path: string, out: { path: string; md: string }[]) {
  if (Array.isArray(value)) value.forEach((v, i) => fields(v, `${path}.${i}`, out));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      if (MARKDOWN_KEYS.has(k) && typeof v === "string") out.push({ path: `${path}.${k}`, md: v });
      else fields(v, `${path}.${k}`, out);
    }
  }
  return out;
}

/** Compare rendered HTML, ignoring whitespace between tags and quote style. */
const norm = (html: string) =>
  html
    .replace(/>\s+</g, "><")
    .replace(/\s+/g, " ")
    .replace(/&quot;|&#34;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();

export function roundTrip(md: string): string {
  return tidyMarkdown(manager.serialize(manager.parse(md)));
}

let checked = 0;
const failures: { file: string; path: string; before: string; after: string }[] = [];
for (const file of files("content")) {
  const doc = JSON.parse(readFileSync(file, "utf8"));
  for (const f of fields(doc, "", [])) {
    checked++;
    const out = roundTrip(f.md);
    const before = norm(renderMarkdown(f.md));
    const after = norm(renderMarkdown(out));
    if (before !== after) failures.push({ file, path: f.path.slice(1), before, after });
    // Meta tags and JSON-LD use the plain text, so it has to survive as well.
    else if (toPlainText(f.md) !== toPlainText(out)) {
      failures.push({ file, path: f.path.slice(1), before: toPlainText(f.md), after: toPlainText(out) });
    }
  }
}

for (const f of failures.slice(0, 15)) {
  const i = [...f.before].findIndex((c, k) => c !== f.after[k]);
  console.log(`\n${f.file} ${f.path}`);
  console.log(`  before: ...${f.before.slice(Math.max(0, i - 60), i + 100)}`);
  console.log(`  after:  ...${f.after.slice(Math.max(0, i - 60), i + 100)}`);
}
console.log(`\n${checked} Markdown fields checked, ${failures.length} would change.`);
if (failures.length > 0) process.exit(1);
