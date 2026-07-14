import { Editor } from "@tiptap/react";
import { useCallback, useEffect, useRef, useState } from "react";

interface FindBarProps {
  editor: Editor;
  onClose: () => void;
}

const IconBtn = ({
  onClick,
  title,
  disabled,
  children,
}: {
  onClick: () => void;
  title: string;
  disabled?: boolean;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    className="find-btn"
    title={title}
    disabled={disabled}
    onMouseDown={(e) => {
      e.preventDefault();
      if (!disabled) onClick();
    }}
  >
    {children}
  </button>
);

export default function FindBar({ editor, onClose }: FindBarProps) {
  const [query, setQuery] = useState("");
  const [info, setInfo] = useState({ index: 0, total: 0 });
  const inputRef = useRef<HTMLInputElement>(null);

  const readInfo = useCallback(() => {
    requestAnimationFrame(() => {
      const s = (editor.storage as any).searchAndReplace;
      const total = s?.results?.length ?? 0;
      const index = total ? (s?.resultIndex ?? 0) : 0;
      setInfo({ index, total });
      // Bring the active match into view.
      const el = document.querySelector(".search-result-current");
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }, [editor]);

  // Prefill with the current selection (like most editors) and focus.
  useEffect(() => {
    const { from, to } = editor.state.selection;
    const selected = from !== to ? editor.state.doc.textBetween(from, to, " ") : "";
    const initial = selected.slice(0, 80);
    setQuery(initial);
    editor.commands.setSearchTerm(initial);
    readInfo();
    inputRef.current?.focus();
    inputRef.current?.select();
    // Clear the search highlight when the bar unmounts.
    return () => {
      editor.commands.setSearchTerm("");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChange = (v: string) => {
    setQuery(v);
    editor.commands.setSearchTerm(v);
    readInfo();
  };

  const next = () => {
    editor.commands.nextSearchResult();
    readInfo();
  };
  const prev = () => {
    editor.commands.previousSearchResult();
    readInfo();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      e.shiftKey ? prev() : next();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation(); // don't let the window-level Esc hide the note
      onClose();
    }
  };

  const counter = info.total ? `${info.index + 1}/${info.total}` : "0/0";

  return (
    <div className="findbar">
      <span className="find-chevron">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </span>
      <input
        ref={inputRef}
        className="find-input"
        placeholder="Find in note"
        value={query}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <span className={"find-count" + (query && !info.total ? " none" : "")}>
        {counter}
      </span>
      <IconBtn onClick={prev} title="Previous (⇧⏎)" disabled={!info.total}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="19" y1="12" x2="5" y2="12" />
          <polyline points="12 19 5 12 12 5" />
        </svg>
      </IconBtn>
      <IconBtn onClick={next} title="Next (⏎)" disabled={!info.total}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="12 5 19 12 12 19" />
        </svg>
      </IconBtn>
      <div className="find-divider" />
      <IconBtn onClick={onClose} title="Close (Esc)">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="6" y1="6" x2="18" y2="18" />
          <line x1="18" y1="6" x2="6" y2="18" />
        </svg>
      </IconBtn>
    </div>
  );
}
