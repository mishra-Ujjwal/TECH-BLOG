import Image from "@tiptap/extension-image";
import StarterKit from "@tiptap/starter-kit";

/**
 * The TipTap extensions the studio's rich-text editor uses. Shared with the
 * round-trip check so it tests exactly what the editor saves. Markdown has no
 * underline, so it is left out rather than silently dropped on save.
 */
export function richTextExtensions() {
  return [
    StarterKit.configure({
      underline: false,
      link: { openOnClick: false, autolink: true },
    }),
    Image,
  ];
}

/**
 * The Markdown serializer writes "&", "<" and ">" in plain text as HTML entities.
 * The page renders them the same, but toPlainText (meta tags, JSON-LD) would show
 * "&amp;" literally, so put the characters back wherever that cannot change the
 * meaning: not a ">" that would start a quote, not an "&" that begins a real
 * entity, not a "<" that could open a tag. Code spans and blocks are left alone.
 */
export function tidyMarkdown(md: string): string {
  return md
    .split(/(```[\s\S]*?```|`[^`\n]*`)/)
    .map((part, i) =>
      i % 2
        ? part
        : part
            .replace(/(?<!^[ \t]*)&gt;/gm, ">")
            .replace(/&lt;(?=[\s\d=]|$)/gm, "<")
            .replace(/&amp;(?![a-zA-Z0-9#]+;)/g, "&"),
    )
    .join("");
}
