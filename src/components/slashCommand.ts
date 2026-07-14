import { Extension, type Editor, type Range } from "@tiptap/core";
import Suggestion from "@tiptap/suggestion";
import { ReactRenderer } from "@tiptap/react";
import SlashMenu, { type SlashMenuRef } from "./SlashMenu";

export interface SlashItem {
  title: string;
  subtitle?: string;
  icon: string;
  keywords?: string[];
  command: (props: { editor: Editor; range: Range }) => void;
}

const ITEMS: SlashItem[] = [
  {
    title: "Text",
    subtitle: "Plain paragraph",
    icon: "¶",
    keywords: ["paragraph", "body"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setParagraph().run(),
  },
  {
    title: "Heading 1",
    subtitle: "Big section title",
    icon: "H1",
    keywords: ["h1", "title", "heading"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode("heading", { level: 1 }).run(),
  },
  {
    title: "Heading 2",
    subtitle: "Medium heading",
    icon: "H2",
    keywords: ["h2", "heading"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode("heading", { level: 2 }).run(),
  },
  {
    title: "Heading 3",
    subtitle: "Small heading",
    icon: "H3",
    keywords: ["h3", "heading"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setNode("heading", { level: 3 }).run(),
  },
  {
    title: "Checklist",
    subtitle: "To-do with checkboxes",
    icon: "☑",
    keywords: ["todo", "task", "check", "checkbox"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleTaskList().run(),
  },
  {
    title: "Bullet List",
    subtitle: "Simple bulleted list",
    icon: "•",
    keywords: ["unordered", "bullet", "list"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleBulletList().run(),
  },
  {
    title: "Numbered List",
    subtitle: "Ordered list",
    icon: "1.",
    keywords: ["ordered", "number", "list"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleOrderedList().run(),
  },
  {
    title: "Quote",
    subtitle: "Block quote",
    icon: "❝",
    keywords: ["blockquote", "citation"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleBlockquote().run(),
  },
  {
    title: "Code Block",
    subtitle: "Monospace code",
    icon: "<>",
    keywords: ["code", "snippet", "pre"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).toggleCodeBlock().run(),
  },
  {
    title: "Divider",
    subtitle: "Horizontal rule",
    icon: "—",
    keywords: ["divider", "hr", "rule", "separator"],
    command: ({ editor, range }) =>
      editor.chain().focus().deleteRange(range).setHorizontalRule().run(),
  },
];

function filterItems(query: string): SlashItem[] {
  const q = query.toLowerCase().trim();
  if (!q) return ITEMS;
  return ITEMS.filter((i) => {
    const hay = [i.title, i.subtitle ?? "", ...(i.keywords ?? [])]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

function placePopup(el: HTMLElement, rect: DOMRect | null) {
  if (!rect) return;
  const margin = 8;
  const menuH = el.offsetHeight || 280;
  // Prefer below the caret; flip above if it would overflow the viewport.
  const below = rect.bottom + 6;
  const top =
    below + menuH + margin > window.innerHeight
      ? Math.max(margin, rect.top - menuH - 6)
      : below;
  const left = Math.min(rect.left, window.innerWidth - el.offsetWidth - margin);
  el.style.top = `${top}px`;
  el.style.left = `${Math.max(margin, left)}px`;
}

export const SlashCommand = Extension.create({
  name: "slashCommand",

  addProseMirrorPlugins() {
    return [
      Suggestion<SlashItem>({
        editor: this.editor,
        char: "/",
        startOfLine: false,
        allowSpaces: false,
        items: ({ query }) => filterItems(query),
        command: ({ editor, range, props }) => {
          props.command({ editor, range });
        },
        render: () => {
          let component: ReactRenderer<SlashMenuRef> | null = null;
          let el: HTMLElement | null = null;

          return {
            onStart: (props) => {
              component = new ReactRenderer(SlashMenu, {
                props,
                editor: props.editor,
              });
              el = component.element as HTMLElement;
              el.classList.add("slash-popup");
              document.body.appendChild(el);
              placePopup(el, props.clientRect?.() ?? null);
            },
            onUpdate: (props) => {
              component?.updateProps(props);
              if (el) placePopup(el, props.clientRect?.() ?? null);
            },
            onKeyDown: (props) => {
              if (props.event.key === "Escape") {
                el?.remove();
                return true;
              }
              return component?.ref?.onKeyDown({ event: props.event }) ?? false;
            },
            onExit: () => {
              el?.remove();
              el = null;
              component?.destroy();
              component = null;
            },
          };
        },
      }),
    ];
  },
});
