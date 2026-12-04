"use client";

import { useMemo } from "react";
import { META_IDEAL, SEO_TITLE_MAX, scoreSeo, seoTitleOf } from "@/lib/seo-score";

/**
 * The SEO box beside the editor, like Yoast or Rank Math: focus keyword, a Google
 * result preview, the SEO fields, a share card preview and on-page checks. The
 * checks are advice; publishing is still decided by the content schema alone.
 * Fields are drawn by the editor's own Field component (renderField), so they keep
 * their counters, validation messages and the ids the "Before you can publish"
 * list jumps to.
 */

type Doc = Record<string, unknown>;

const PREFIX: Record<string, string> = {
  review: "/reviews/",
  article: "/articles/",
  pillar: "/guides/",
  page: "/",
};

function cut(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

export function SeoPanel({
  doc,
  siteName,
  siteUrl,
  renderField,
}: {
  doc: Doc;
  siteName: string;
  siteUrl: string;
  renderField: (path: string[]) => React.ReactNode;
}) {
  const { checks, score, words } = useMemo(() => scoreSeo(doc), [doc]);
  const seo = (doc.seo ?? {}) as Doc;
  const title = seoTitleOf(doc) || "Your SEO title appears here";
  const meta = String(doc.metaDescription ?? "") || "Your meta description appears here.";
  const path = `${PREFIX[String(doc.type)] ?? "/"}${String(doc.slug ?? "")}`;
  const host = siteUrl.replace(/^https?:\/\//, "");
  const shareImage = String(seo.ogImage ?? "") || firstImage(doc);
  const failing = checks.filter((c) => !c.ok);
  const grade = score >= 80 ? "Good" : score >= 50 ? "OK" : "Needs work";

  return (
    <section aria-labelledby="seo-panel" className="rounded-[10px] border border-rule p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="seo-panel" className="text-small font-semibold">
          SEO
        </h2>
        <span className="num text-micro text-ink-2" title={`${failing.length} check${failing.length === 1 ? "" : "s"} to look at`}>
          {grade}, {score}/100
        </span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-paper-2" aria-hidden="true">
        <div className={`h-full rounded-full ${score >= 50 ? "bg-accent" : "bg-caution"}`} style={{ width: `${score}%` }} />
      </div>

      <div className="mt-4">{renderField(["seo", "focusKeyword"])}</div>

      <h3 className="mt-5 text-micro font-semibold uppercase tracking-wide text-ink-3">Google preview</h3>
      <div className="mt-2 rounded-lg border border-rule bg-paper px-3 py-2.5 font-sans" aria-label="Search result preview">
        <p className="truncate text-micro text-ink-2">
          {siteName} <span className="text-ink-3">› {host}{cut(path, 40)}</span>
        </p>
        <p className="mt-0.5 text-small font-medium leading-snug text-accent">{cut(title, SEO_TITLE_MAX)}</p>
        <p className="mt-0.5 text-micro leading-snug text-ink-2">{cut(meta, META_IDEAL.max)}</p>
      </div>

      <div className="mt-2">
        {renderField(["seo", "searchTitle"])}
        {renderField(["slug"])}
        {renderField(["metaDescription"])}
      </div>

      <details className="group mt-5 border-t border-rule pt-3">
        <summary className="cursor-pointer text-small font-medium">Social share, canonical and indexing</summary>
        <div className="mt-3">
          {renderField(["seo", "ogImage"])}
          <div className="mt-3 overflow-hidden rounded-lg border border-rule" aria-label="Share card preview">
            {shareImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={shareImage} alt="" className="aspect-[1.91/1] w-full object-cover" />
            ) : (
              <div className="flex aspect-[1.91/1] items-center justify-center bg-paper-2 text-micro text-ink-3">
                Site default card
              </div>
            )}
            <div className="border-t border-rule px-3 py-2">
              <p className="text-micro uppercase text-ink-3">{host}</p>
              <p className="truncate text-small font-medium">{String(doc.title ?? "")}</p>
            </div>
          </div>
          {renderField(["tags"])}
          {renderField(["seo", "canonical"])}
          {renderField(["seo", "noindex"])}
        </div>
      </details>

      <h3 className="mt-5 text-micro font-semibold uppercase tracking-wide text-ink-3">
        Checks <span className="num font-normal normal-case">({words} words)</span>
      </h3>
      <ul className="mt-2 space-y-1.5 text-micro">
        {[...failing, ...checks.filter((c) => c.ok)].map((c) => (
          <li key={c.id} className="flex gap-2">
            <span aria-hidden="true" className={c.ok ? "text-ink-3" : c.level === "warn" ? "text-caution" : "text-ink-2"}>
              {c.ok ? "✓" : c.level === "warn" ? "✗" : "○"}
            </span>
            <span className={c.ok ? "text-ink-3" : "text-ink-2"}>
              <span className="sr-only">{c.ok ? "Done: " : "To do: "}</span>
              {c.label}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The image a share card falls back to: the first one on the post. */
function firstImage(doc: Doc): string {
  for (const key of ["media", "sections", "steps"]) {
    const found = JSON.stringify(doc[key] ?? []).match(/"src":"([^"]+)"/);
    if (found) return found[1];
  }
  const product = (doc.product ?? {}) as Doc;
  return String(((product.image ?? {}) as Doc).src ?? "");
}
