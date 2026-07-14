import { useCallback, useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, Editor as TipTapEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Link from "@tiptap/extension-link";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import { SearchAndReplace } from "@sereneinserenade/tiptap-search-and-replace";
import { Markdown } from "tiptap-markdown";
import { openExternal } from "../lib/notes";
import { SlashCommand } from "./slashCommand";
import Toolbar from "./Toolbar";
import FindBar from "./FindBar";
import completeSound from "../assets/complete.mp3";

interface EditorProps {
  noteId: string;
  initialContent: string;
  onChange: (markdown: string) => void;
}

export default function Editor({ noteId, initialContent, onChange }: EditorProps) {
  const [findOpen, setFindOpen] = useState(false);
  const [toolbarOpen, setToolbarOpen] = useState(true);
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
      Placeholder.configure({ placeholder: "Start writing…" }),
      SearchAndReplace.configure({ disableRegex: true }),
      SlashCommand,
      // html:false keeps the Markdown serializer from mangling loose lists.
      // Underline still works in-session; it just isn't persisted to .md.
      Markdown.configure({ html: false, tightLists: false, transformPastedText: true }),
    ],
    content: initialContent,
    autofocus: "end",
    editorProps: {
      attributes: { class: "jot-prose" },
    },
    onUpdate: ({ editor }) => {
      const md = (editor.storage as any).markdown.getMarkdown() as string;
      onChange(md);
    },
  });

  // When the active note changes, swap the editor content without emitting a save.
  useEffect(() => {
    if (!editor) return;
    const current = (editor.storage as any).markdown.getMarkdown() as string;
    if (current !== initialContent) {
      editor.commands.setContent(initialContent, false);
    }
    editor.commands.focus("end");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [noteId, editor]);

  // ⌘F (or the "jot:find" bridge from the shortcuts sheet) opens find-in-note.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFindOpen(true);
      }
    };
    const onFind = () => setFindOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener("jot:find", onFind);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("jot:find", onFind);
    };
  }, []);

  const closeFind = useCallback(() => {
    setFindOpen(false);
    editor?.commands.focus();
  }, [editor]);

  // Preloaded completion chime.
  const audioRef = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    const a = new Audio(completeSound);
    a.preload = "auto";
    a.volume = 0.55;
    audioRef.current = a;
  }, []);

  // Chime + celebratory animation whenever a checklist item is checked.
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom as HTMLElement;
    const onCheckboxChange = (e: Event) => {
      const t = e.target as HTMLElement;
      if (!(t instanceof HTMLInputElement) || t.type !== "checkbox" || !t.checked) {
        return;
      }
      // Play the chime AFTER the wave + checkbox animation finishes (~1.05s).
      // Do NOT mutate the <li> — it's ProseMirror-managed, and touching its DOM
      // makes PM's MutationObserver revert the toggle. Animation is pure CSS.
      const base = audioRef.current;
      if (base) {
        window.setTimeout(() => {
          const clip = base.cloneNode(true) as HTMLAudioElement; // allow overlap
          clip.volume = 0.55;
          clip.play().catch(() => {});
        }, 1050);
      }
    };
    dom.addEventListener("change", onCheckboxChange, true); // capture phase
    return () => dom.removeEventListener("change", onCheckboxChange, true);
  }, [editor]);

  // Open links (Cmd/Ctrl-click, or plain click) in the system browser.
  const onEditorClick = useCallback((e: React.MouseEvent) => {
    const a = (e.target as HTMLElement)?.closest?.("a");
    const href = a?.getAttribute("href");
    if (href) {
      e.preventDefault();
      void openExternal(href);
    }
  }, []);

  return (
    <div className="editor-wrap">
      {findOpen && editor && <FindBar editor={editor} onClose={closeFind} />}
      <div className="editor-scroll" onClick={onEditorClick}>
        <EditorContent editor={editor} />
      </div>
      {toolbarOpen ? (
        <Toolbar
          editor={editor as TipTapEditor | null}
          onCollapse={() => setToolbarOpen(false)}
        />
      ) : (
        <div className="toolbar collapsed">
          <span className="collapse-spacer" />
          <span className="char-count">
            {editor ? editor.state.doc.textContent.length : 0} characters
          </span>
          <button
            type="button"
            className="tb-btn"
            title="Show formatting toolbar"
            onMouseDown={(e) => {
              e.preventDefault();
              setToolbarOpen(true);
            }}
          >
            <span className="tb-letter">T</span>
          </button>
        </div>
      )}
    </div>
  );
}
