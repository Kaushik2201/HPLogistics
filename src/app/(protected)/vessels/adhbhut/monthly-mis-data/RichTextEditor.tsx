"use client";

import { useEditor, EditorContent, type JSONContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { FontSize, TextStyle } from "@tiptap/extension-text-style";

const sizes = ["12px", "14px", "16px", "18px", "24px", "32px"];

export default function RichTextEditor({
  value,
  onChange,
  readOnly = false,
}: {
  value: JSONContent;
  onChange?: (value: JSONContent) => void;
  readOnly?: boolean;
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        blockquote: false,
        codeBlock: false,
        heading: false,
        horizontalRule: false,
        orderedList: false,
        strike: false,
        code: false,
      }),
      TextStyle,
      FontSize,
    ],
    content: value,
    editable: !readOnly,
    immediatelyRender: false,
    onUpdate: ({ editor: current }) => onChange?.(current.getJSON()),
  });

  if (!editor) return <div className="min-h-32 border p-3" />;

  return (
    <div className="border border-slate-300 bg-white">
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2 border-b p-2">
          <button type="button" onClick={() => editor.chain().focus().toggleBold().run()}
            className="border px-3 py-1 font-bold" aria-label="Bold">B</button>
          <button type="button" onClick={() => editor.chain().focus().toggleItalic().run()}
            className="border px-3 py-1 italic" aria-label="Italic">I</button>
          <button type="button" onClick={() => editor.chain().focus().toggleBulletList().run()}
            className="border px-3 py-1" aria-label="Bullet list">• List</button>
          <select
            aria-label="Font size"
            defaultValue="16px"
            onChange={(event) =>
              editor.chain().focus().setFontSize(event.target.value).run()
            }
            className="min-h-9 border px-2"
          >
            {sizes.map((size) => <option key={size} value={size}>{size}</option>)}
          </select>
        </div>
      )}
      <EditorContent editor={editor} className="prose max-w-none min-h-32 p-3" />
    </div>
  );
}