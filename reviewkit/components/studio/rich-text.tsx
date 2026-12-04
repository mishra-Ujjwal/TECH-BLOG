"use client";

import { Markdown, MarkdownManager } from "@tiptap/markdown";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { renderMarkdown } from "@/lib/markdown";
import { richTextExtensions, tidyMarkdown } from "@/lib/rich-text-extensions";

/**
 * A WordPress-style visual editor for a Markdown field. The writer edits formatted
 * text; the field still stores Markdown, so the page, the validator and JSON import
 * are unchanged. Markdown the editor cannot hold without loss (a GFM table, raw
 * HTML) opens in the Markdown view instead of being rewritten.
 */

const extensions = () => [...richTextExtensions(), Markdown];

let checker: MarkdownManager | null = null;
/** True when Markdown -> editor -> Markdown would render the same page. */
function survivesEditor(md: string): boolean {
  if (!md.trim()) return true;
  checker ??= new MarkdownManager({ extensions: richTextExtensions() });
  const norm = (h: string) => h.replace(/>\s+</g, "><").replace(/\s+/g, " ").trim();
  return norm(renderMarkdown(md)) === norm(renderMarkdown(tidyMarkdown(checker.serialize(checker.parse(md)))));
}

const tool =
  "flex h-8 min-w-8 items-center justify-center rounded-md px-2 text-small font-medium text-ink-2 hover:bg-paper-2 hover:text-ink disabled:opacity-40 aria-pressed:bg-paper-2 aria-pressed:text-ink";
const inputCls =
  "w-full rounded-lg border border-rule-strong bg-paper px-3 py-2 text-small text-ink placeholder:text-ink-3";

export function RichText({
  id,
  value,
  onChange,
  folder,
}: {
  id: string;
  value: string;
  onChange: (markdown: string) => void;
  /** Upload folder for images, usually the post slug. */
  folder: string;
}) {
  const safe = useMemo(() => survivesEditor(value), [value]);
  const [mode, setMode] = useState<"visual" | "markdown">(safe ? "visual" : "markdown");
  const lastEmitted = useRef(value);

  const editor = useEditor({
    extensions: extensions(),
    content: safe ? value : "",
    contentType: "markdown",
    immediatelyRender: false,
    editorProps: {
      attributes: {
        id,
        class: "prose min-h-[11rem] px-4 py-3 font-serif text-base leading-relaxed outline-none",
        "aria-multiline": "true",
        role: "textbox",
      },
    },
    onUpdate: ({ editor }) => {
      const md = tidyMarkdown(editor.getMarkdown());
      lastEmitted.current = md;
      onChange(md);
    },
  });

  // The value can change from outside: the JSON tab, or reordering sections.
  useEffect(() => {
    if (!editor || value === lastEmitted.current) return;
    lastEmitted.current = value;
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
  }, [editor, value]);

  const toMarkdown = () => setMode("markdown");
  const toVisual = () => {
    if (!editor || !safe) return;
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
    lastEmitted.current = value;
    setMode("visual");
  };

  return (
    <div className="rounded-lg border border-rule-strong bg-paper focus-within:border-accent">
      <div className="flex flex-wrap items-center gap-0.5 border-b border-rule px-1.5 py-1">
        {mode === "visual" && editor ? <Toolbar editor={editor} folder={folder} /> : null}
        <div className="ml-auto flex gap-0.5" role="group" aria-label="Editor view">
          <button type="button" className={tool} aria-pressed={mode === "visual"} disabled={!safe} onClick={toVisual}>
            Visual
          </button>
          <button type="button" className={tool} aria-pressed={mode === "markdown"} onClick={toMarkdown}>
            Markdown
          </button>
        </div>
      </div>
      {mode === "visual" ? (
        <EditorContent editor={editor} />
      ) : (
        <>
          {!safe && (
            <p className="border-b border-rule px-4 py-2 text-micro text-caution">
              This text has a table or HTML the visual editor would change, so it stays in Markdown.
            </p>
          )}
          <textarea
            id={id}
            className="block min-h-[11rem] w-full resize-y bg-transparent px-4 py-3 font-mono text-micro leading-relaxed text-ink outline-none"
            value={value}
            spellCheck
            onChange={(e) => {
              lastEmitted.current = e.target.value;
              onChange(e.target.value);
            }}
          />
        </>
      )}
    </div>
  );
}

function Toolbar({ editor, folder }: { editor: Editor; folder: string }) {
  const [panel, setPanel] = useState<"link" | "image" | null>(null);
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      h3: e.isActive("heading", { level: 3 }),
      h4: e.isActive("heading", { level: 4 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      link: e.isActive("link"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();

  return (
    <>
      <button type="button" className={tool} aria-pressed={s.bold} aria-label="Bold" title="Bold (Cmd+B)" onClick={() => chain().toggleBold().run()}>
        <b>B</b>
      </button>
      <button type="button" className={tool} aria-pressed={s.italic} aria-label="Italic" title="Italic (Cmd+I)" onClick={() => chain().toggleItalic().run()}>
        <i className="font-serif">I</i>
      </button>
      <span className="mx-1 h-5 w-px bg-rule" aria-hidden="true" />
      {/* The section heading is the H2, so bodies start at H3. */}
      <button type="button" className={tool} aria-pressed={s.h3} title="Subheading" onClick={() => chain().toggleHeading({ level: 3 }).run()}>
        H3
      </button>
      <button type="button" className={tool} aria-pressed={s.h4} title="Minor heading" onClick={() => chain().toggleHeading({ level: 4 }).run()}>
        H4
      </button>
      <span className="mx-1 h-5 w-px bg-rule" aria-hidden="true" />
      <button type="button" className={tool} aria-pressed={s.bullet} aria-label="Bulleted list" title="Bulleted list" onClick={() => chain().toggleBulletList().run()}>
        • List
      </button>
      <button type="button" className={tool} aria-pressed={s.ordered} aria-label="Numbered list" title="Numbered list" onClick={() => chain().toggleOrderedList().run()}>
        1. List
      </button>
      <button type="button" className={tool} aria-pressed={s.quote} aria-label="Quote" title="Quote" onClick={() => chain().toggleBlockquote().run()}>
        “ ”
      </button>
      <span className="mx-1 h-5 w-px bg-rule" aria-hidden="true" />
      <button type="button" className={tool} aria-pressed={s.link || panel === "link"} title="Link" onClick={() => setPanel(panel === "link" ? null : "link")}>
        Link
      </button>
      <button type="button" className={tool} aria-pressed={panel === "image"} title="Image" onClick={() => setPanel(panel === "image" ? null : "image")}>
        Image
      </button>
      <span className="mx-1 h-5 w-px bg-rule" aria-hidden="true" />
      <button type="button" className={tool} disabled={!s.canUndo} aria-label="Undo" title="Undo (Cmd+Z)" onClick={() => chain().undo().run()}>
        ↶
      </button>
      <button type="button" className={tool} disabled={!s.canRedo} aria-label="Redo" title="Redo (Cmd+Shift+Z)" onClick={() => chain().redo().run()}>
        ↷
      </button>
      {panel === "link" && <LinkPanel editor={editor} onDone={() => setPanel(null)} />}
      {panel === "image" && <ImagePanel editor={editor} folder={folder} onDone={() => setPanel(null)} />}
    </>
  );
}

function LinkPanel({ editor, onDone }: { editor: Editor; onDone: () => void }) {
  const [href, setHref] = useState<string>(editor.getAttributes("link").href ?? "");
  const apply = () => {
    const url = href.trim();
    const chain = editor.chain().focus().extendMarkRange("link");
    if (url) chain.setLink({ href: url }).run();
    else chain.unsetLink().run();
    onDone();
  };
  return (
    <div className="flex w-full flex-wrap items-center gap-2 border-t border-rule px-1 pb-1 pt-2">
      <input
        autoFocus
        className={`${inputCls} min-w-0 flex-1`}
        placeholder="/articles/slug for our own pages, or https://..."
        value={href}
        onChange={(e) => setHref(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            apply();
          }
          if (e.key === "Escape") onDone();
        }}
      />
      <button type="button" className={tool} onClick={apply}>
        {href.trim() ? "Apply" : "Remove link"}
      </button>
      <button type="button" className={tool} onClick={onDone}>
        Cancel
      </button>
    </div>
  );
}

function ImagePanel({ editor, folder, onDone }: { editor: Editor; folder: string; onDone: () => void }) {
  const [src, setSrc] = useState("");
  const [alt, setAlt] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function upload(file: File) {
    setBusy(true);
    setErr("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder || "uploads");
      const res = await fetch("/api/studio/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "upload failed");
      setSrc(data.src);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const insert = () => {
    editor.chain().focus().setImage({ src: src.trim(), alt: alt.trim() }).run();
    onDone();
  };

  return (
    <div className="w-full space-y-2 border-t border-rule px-1 pb-1 pt-2">
      <div className="flex flex-wrap items-center gap-2">
        <input className={`${inputCls} min-w-0 flex-1`} placeholder="/images/... or https://..." value={src} onChange={(e) => setSrc(e.target.value)} />
        <label className={`${tool} cursor-pointer border border-rule-strong`}>
          {busy ? "Uploading" : "Upload"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
            className="sr-only"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) upload(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <input className={inputCls} placeholder="Alt text: describe what the picture shows" value={alt} onChange={(e) => setAlt(e.target.value)} />
      {err && <p className="text-micro text-caution">{err}</p>}
      <div className="flex gap-2">
        <button type="button" className={`${tool} border border-rule-strong`} disabled={!src.trim() || alt.trim().length < 8} onClick={insert}>
          Insert image
        </button>
        <button type="button" className={tool} onClick={onDone}>
          Cancel
        </button>
        {src.trim() && alt.trim().length < 8 && <span className="self-center text-micro text-ink-3">Alt text needs at least 8 characters.</span>}
      </div>
    </div>
  );
}
