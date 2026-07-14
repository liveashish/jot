import { Editor } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState } from "react";

interface ToolbarProps {
  editor: Editor | null;
  onCollapse: () => void;
}

/* ---- line icons (stroke = currentColor) ---- */
const Icon = ({
  children,
  size = 19,
}: {
  children: React.ReactNode;
  size?: number;
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {children}
  </svg>
);

const icons = {
  chevron: (
    <Icon size={12}>
      <polyline points="6 9 12 15 18 9" />
    </Icon>
  ),
  code: (
    <Icon>
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </Icon>
  ),
  link: (
    <Icon>
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
    </Icon>
  ),
  quote: (
    <Icon>
      <path d="M3 21c3 0 7-1 7-8V5H3v11" />
      <path d="M14 21c3 0 7-1 7-8V5h-7v11" />
    </Icon>
  ),
  bullet: (
    <Icon>
      <line x1="9" y1="6" x2="20" y2="6" />
      <line x1="9" y1="12" x2="20" y2="12" />
      <line x1="9" y1="18" x2="20" y2="18" />
      <circle cx="4" cy="6" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="4" cy="12" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="4" cy="18" r="1.2" fill="currentColor" stroke="none" />
    </Icon>
  ),
  ordered: (
    <Icon>
      <line x1="10" y1="6" x2="21" y2="6" />
      <line x1="10" y1="12" x2="21" y2="12" />
      <line x1="10" y1="18" x2="21" y2="18" />
      <path d="M4 4v4M3 8h2" strokeWidth="1.4" />
      <path d="M3 14h2l-2 3h2" strokeWidth="1.4" />
    </Icon>
  ),
  task: (
    <Icon>
      <rect x="3" y="4" width="7" height="7" rx="1.6" />
      <polyline points="4.5 7.5 6 9 8.6 5.6" strokeWidth="1.4" />
      <line x1="13" y1="7.5" x2="21" y2="7.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.6" />
      <line x1="13" y1="17.5" x2="21" y2="17.5" />
    </Icon>
  ),
  check: (
    <Icon size={16}>
      <polyline points="20 6 9 17 4 12" />
    </Icon>
  ),
  trash: (
    <Icon size={16}>
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
      <path d="M10 11v6M14 11v6" />
      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </Icon>
  ),
  close: (
    <Icon>
      <line x1="6" y1="6" x2="18" y2="18" />
      <line x1="18" y1="6" x2="6" y2="18" />
    </Icon>
  ),
};

const HEADINGS = [
  { level: 0, label: "Text", keys: ["⌥", "⌘", "0"] },
  { level: 1, label: "Heading 1", keys: ["⌥", "⌘", "1"] },
  { level: 2, label: "Heading 2", keys: ["⌥", "⌘", "2"] },
  { level: 3, label: "Heading 3", keys: ["⌥", "⌘", "3"] },
] as const;

export default function Toolbar({ editor, onCollapse }: ToolbarProps) {
  const [menu, setMenu] = useState<null | "heading" | "link">(null);
  const [linkValue, setLinkValue] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);

  // Close any open popover when clicking outside the toolbar area.
  useEffect(() => {
    if (!menu) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenu(null);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [menu]);

  useEffect(() => {
    if (menu === "link") {
      linkInputRef.current?.focus();
      linkInputRef.current?.select();
    }
  }, [menu]);

  const openLink = useCallback(() => {
    if (!editor) return;
    const prev = (editor.getAttributes("link").href as string) ?? "";
    setLinkValue(prev);
    setMenu((m) => (m === "link" ? null : "link"));
  }, [editor]);

  const applyLink = useCallback(() => {
    if (!editor) return;
    const url = linkValue.trim();
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
    } else {
      const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      editor.chain().focus().extendMarkRange("link").setLink({ href }).run();
    }
    setMenu(null);
  }, [editor, linkValue]);

  const removeLink = useCallback(() => {
    if (!editor) return;
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setMenu(null);
  }, [editor]);

  const setHeading = useCallback(
    (level: number) => {
      if (!editor) return;
      if (level === 0) editor.chain().focus().setParagraph().run();
      else
        editor
          .chain()
          .focus()
          .toggleHeading({ level: level as 1 | 2 | 3 })
          .run();
      setMenu(null);
    },
    [editor]
  );

  if (!editor) return <div className="toolbar" />;

  const btn = (
    active: boolean,
    onClick: () => void,
    content: React.ReactNode,
    title: string
  ) => (
    <button
      type="button"
      className={active ? "tb-btn active" : "tb-btn"}
      title={title}
      onMouseDown={(e) => {
        e.preventDefault(); // keep the editor selection
        onClick();
      }}
    >
      {content}
    </button>
  );

  return (
    <div className="toolbar-wrap" ref={wrapRef}>
      {/* Heading dropdown */}
      {menu === "heading" && (
        <div className="popover heading-menu">
          {HEADINGS.map((h) => {
            const active =
              h.level === 0
                ? editor.isActive("paragraph")
                : editor.isActive("heading", { level: h.level });
            return (
              <button
                key={h.level}
                type="button"
                className={active ? "menu-item active" : "menu-item"}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setHeading(h.level);
                }}
              >
                <span className={`menu-label h${h.level}`}>{h.label}</span>
                <span className="menu-keys">
                  {h.keys.map((k, i) => (
                    <kbd key={i}>{k}</kbd>
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Inline link editor */}
      {menu === "link" && (
        <div className="popover link-box">
          <input
            ref={linkInputRef}
            className="link-input"
            placeholder="Enter link"
            value={linkValue}
            onChange={(e) => setLinkValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              } else if (e.key === "Escape") {
                e.preventDefault();
                setMenu(null);
              }
            }}
          />
          <div className="link-divider" />
          <button
            type="button"
            className="link-action"
            title="Apply link"
            onMouseDown={(e) => {
              e.preventDefault();
              applyLink();
            }}
          >
            {icons.check}
          </button>
          <button
            type="button"
            className="link-action danger"
            title="Remove link"
            onMouseDown={(e) => {
              e.preventDefault();
              removeLink();
            }}
          >
            {icons.trash}
          </button>
        </div>
      )}

      <div className="toolbar">
        {btn(
          editor.isActive("heading") || menu === "heading",
          () => setMenu((m) => (m === "heading" ? null : "heading")),
          <span className="tb-heading">
            H<span className="tb-chevron">{icons.chevron}</span>
          </span>,
          "Heading"
        )}
        {btn(
          editor.isActive("bold"),
          () => editor.chain().focus().toggleBold().run(),
          <b className="tb-letter">B</b>,
          "Bold (⌘B)"
        )}
        {btn(
          editor.isActive("italic"),
          () => editor.chain().focus().toggleItalic().run(),
          <i className="tb-letter">I</i>,
          "Italic (⌘I)"
        )}
        {btn(
          editor.isActive("strike"),
          () => editor.chain().focus().toggleStrike().run(),
          <span className="tb-letter tb-strike">S</span>,
          "Strikethrough"
        )}
        {btn(
          editor.isActive("underline"),
          () => editor.chain().focus().toggleUnderline().run(),
          <span className="tb-letter tb-underline">U</span>,
          "Underline (⌘U)"
        )}
        {btn(
          editor.isActive("code"),
          () => editor.chain().focus().toggleCode().run(),
          icons.code,
          "Inline code"
        )}
        {btn(
          editor.isActive("link") || menu === "link",
          openLink,
          icons.link,
          "Link"
        )}
        {btn(
          editor.isActive("blockquote"),
          () => editor.chain().focus().toggleBlockquote().run(),
          icons.quote,
          "Quote"
        )}
        {btn(
          editor.isActive("orderedList"),
          () => editor.chain().focus().toggleOrderedList().run(),
          icons.ordered,
          "Numbered list"
        )}
        {btn(
          editor.isActive("bulletList"),
          () => editor.chain().focus().toggleBulletList().run(),
          icons.bullet,
          "Bullet list"
        )}
        {btn(
          editor.isActive("taskList"),
          () => editor.chain().focus().toggleTaskList().run(),
          icons.task,
          "Checklist"
        )}
        <div className="tb-spacer" />
        <button
          type="button"
          className="tb-btn tb-close"
          title="Hide formatting toolbar"
          onMouseDown={(e) => {
            e.preventDefault();
            onCollapse();
          }}
        >
          {icons.close}
        </button>
      </div>
    </div>
  );
}
