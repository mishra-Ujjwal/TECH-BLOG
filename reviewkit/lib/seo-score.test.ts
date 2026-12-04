import assert from "node:assert/strict";
import { test } from "node:test";
import { countPhrase, scoreSeo } from "./seo-score";

const ok = (doc: Record<string, unknown>, id: string) =>
  scoreSeo(doc).checks.find((c) => c.id === id)?.ok;

const base = {
  title: "Galaxy Quick Share with iPhone: how to turn it on",
  slug: "galaxy-quick-share-iphone",
  metaDescription:
    "Galaxy Quick Share now works with iPhone after One UI 9. Here is how to switch it on, which phones get it, and how to fix it when it fails.",
  answer: "Galaxy Quick Share works with iPhone once you update to One UI 9.\n\nSecond paragraph.",
  sections: [{ heading: "Why Galaxy Quick Share fails", body: "See [our guide](/articles/x)." }],
  seo: { focusKeyword: "Galaxy Quick Share" },
};

test("phrase matching ignores case, accents and punctuation, and needs whole words", () => {
  assert.equal(countPhrase("Wi-Fi 7 and wi fi 7", "wi-fi 7"), 2);
  assert.equal(countPhrase("Café crème", "cafe"), 1);
  assert.equal(countPhrase("sharepoint", "share"), 0);
});

test("a post that uses its keyword everywhere passes the keyword checks", () => {
  for (const id of ["kw-title", "kw-title-start", "kw-meta", "kw-slug", "kw-intro", "kw-heading"]) {
    assert.equal(ok(base, id), true, id);
  }
  assert.equal(ok(base, "internal-links"), true);
});

test("the search title replaces the headline when it is set", () => {
  const doc = { ...base, seo: { ...base.seo, searchTitle: "How to share files from a Samsung phone" } };
  assert.equal(ok(doc, "kw-title"), false);
});

test("the first paragraph check only looks at the opening paragraph", () => {
  const doc = { ...base, answer: "Update your phone first.\n\nGalaxy Quick Share then works." };
  assert.equal(ok(doc, "kw-intro"), false);
});

test("without a keyword only the general checks run, plus a prompt to set one", () => {
  const { checks } = scoreSeo({ ...base, seo: {} });
  assert.equal(checks[0].id, "keyword");
  assert.ok(!checks.some((c) => c.id.startsWith("kw-")));
});

test("an image in the text with empty alt fails the alt check", () => {
  const doc = { ...base, sections: [{ heading: "x", body: "![](/i.png)" }] };
  assert.equal(ok(doc, "alt"), false);
});

test("score runs from 0 to 100", () => {
  const { score } = scoreSeo(base);
  assert.ok(score > 0 && score <= 100);
  assert.equal(scoreSeo({}).score, 0);
});
