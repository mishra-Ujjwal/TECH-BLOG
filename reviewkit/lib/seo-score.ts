import { toPlainText } from "./markdown";
import { slugify } from "./studio-shared";

/**
 * On-page SEO checks for the studio's SEO panel, in the spirit of Yoast or Rank Math.
 * Advice only: nothing here blocks publishing, which stays with the content schema.
 * Pure, so it runs in the browser on every keystroke and can be tested on its own.
 */

export type SeoCheck = {
  id: string;
  ok: boolean;
  /** "warn" checks are worth fixing; "info" ones are nice to have. */
  level: "warn" | "info";
  label: string;
};

type Doc = Record<string, unknown>;

export const SEO_TITLE_MAX = 60;
export const META_IDEAL = { min: 120, max: 160 };
const DENSITY = { min: 0.5, max: 2.5 };
const MIN_WORDS = 300;

const str = (v: unknown) => (typeof v === "string" ? v : "");
const list = (v: unknown) => (Array.isArray(v) ? (v as Doc[]) : []);

/** Lower case, accents off, punctuation to spaces, so "Wi-Fi 7" matches "wi fi 7". */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Whole-phrase matches of the keyword in the text. */
export function countPhrase(text: string, keyword: string): number {
  const k = normalise(keyword);
  if (!k) return 0;
  const hay = ` ${normalise(text)} `;
  let n = 0;
  for (let i = hay.indexOf(` ${k} `); i !== -1; i = hay.indexOf(` ${k} `, i + k.length + 1)) n++;
  return n;
}

const has = (text: string, keyword: string) => countPhrase(text, keyword) > 0;

/** Every Markdown body on the post, in reading order. */
export function bodyMarkdown(doc: Doc): string[] {
  const verdict = (doc.verdict ?? {}) as Doc;
  return [
    str(doc.answer),
    str(verdict.summary),
    str(doc.about),
    ...list(doc.steps).map((s) => str(s.body)),
    ...list(doc.sections).map((s) => str(s.body)),
  ].filter(Boolean);
}

/** The opening paragraph a reader and a search engine see first. */
function firstParagraph(doc: Doc): string {
  const first = bodyMarkdown(doc)[0] ?? str(doc.excerpt);
  return toPlainText(first.split(/\n\s*\n/)[0] ?? "");
}

/** Every image on the post: structured media plus any written into Markdown. */
function images(doc: Doc): { alt: string }[] {
  const out: { alt: string }[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      const o = v as Doc;
      if (typeof o.src === "string" && "alt" in o) out.push({ alt: str(o.alt) });
      Object.values(o).forEach(walk);
    }
  };
  walk(doc.media);
  walk(doc.sections);
  walk(doc.steps);
  for (const md of bodyMarkdown(doc)) {
    for (const m of md.matchAll(/!\[([^\]]*)\]\([^)]*\)/g)) out.push({ alt: m[1] });
  }
  return out;
}

export function seoTitleOf(doc: Doc): string {
  const seo = (doc.seo ?? {}) as Doc;
  return str(seo.searchTitle) || str(doc.title);
}

export function scoreSeo(doc: Doc): { checks: SeoCheck[]; score: number; words: number } {
  const seo = (doc.seo ?? {}) as Doc;
  const kw = str(seo.focusKeyword).trim();
  const title = seoTitleOf(doc);
  const meta = str(doc.metaDescription);
  const bodies = bodyMarkdown(doc);
  const text = bodies.map(toPlainText).join(" ");
  const words = text ? text.split(/\s+/).length : 0;
  const headings = list(doc.sections).map((s) => str(s.heading));
  const links = bodies.join("\n").match(/\]\((\/[^)]*)\)/g) ?? [];
  const pics = images(doc);
  const kwWords = normalise(kw).split(" ").filter(Boolean).length || 1;
  const density = words ? ((countPhrase(text, kw) * kwWords) / words) * 100 : 0;

  const checks: SeoCheck[] = [];
  const add = (id: string, ok: boolean, label: string, level: SeoCheck["level"] = "warn") =>
    checks.push({ id, ok, level, label });

  if (!kw) {
    add("keyword", false, "Set a focus keyword to check the post against it");
  } else {
    add("kw-title", has(title, kw), "Focus keyword in the SEO title");
    add("kw-title-start", normalise(title).startsWith(normalise(kw)), "SEO title starts with the focus keyword", "info");
    add("kw-meta", has(meta, kw), "Focus keyword in the meta description");
    add("kw-slug", ` ${str(doc.slug).replace(/-/g, " ")} `.includes(` ${slugify(kw).replace(/-/g, " ")} `), "Focus keyword in the URL slug");
    add("kw-intro", has(firstParagraph(doc), kw), "Focus keyword in the first paragraph");
    add("kw-heading", headings.some((h) => has(h, kw)), "Focus keyword in at least one section heading");
    add(
      "kw-density",
      density >= DENSITY.min && density <= DENSITY.max,
      `Keyword density ${density.toFixed(1)}% (aim for ${DENSITY.min} to ${DENSITY.max}%)`,
      "info",
    );
  }
  add("title-length", title.length > 0 && title.length <= SEO_TITLE_MAX, `SEO title ${title.length} of ${SEO_TITLE_MAX} characters`);
  add(
    "meta-length",
    meta.length >= META_IDEAL.min && meta.length <= META_IDEAL.max,
    `Meta description ${meta.length} characters (aim for ${META_IDEAL.min} to ${META_IDEAL.max})`,
  );
  add("words", words >= MIN_WORDS, `${words} words of body text (aim for ${MIN_WORDS} or more)`);
  add("internal-links", links.length > 0, `${links.length} internal link${links.length === 1 ? "" : "s"} in the text`);
  add(
    "alt",
    pics.every((p) => p.alt.trim().length > 0),
    pics.length === 0 ? "No images yet" : `Alt text on ${pics.filter((p) => p.alt.trim()).length} of ${pics.length} images`,
  );
  if (pics.length === 0) checks[checks.length - 1].ok = false;

  const weight = (c: SeoCheck) => (c.level === "warn" ? 2 : 1);
  const total = checks.reduce((n, c) => n + weight(c), 0);
  const got = checks.filter((c) => c.ok).reduce((n, c) => n + weight(c), 0);
  return { checks, score: Math.round((got / total) * 100), words };
}
