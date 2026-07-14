import { useEffect, useMemo, useRef, useState } from "react";
import { searchNotes, type NoteMeta } from "../lib/notes";

interface NoteListProps {
  notes: NoteMeta[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

/** Split text into fragments, wrapping case-insensitive matches of `q` in <mark>. */
function highlight(text: string, q: string) {
  if (!q) return text;
  const lower = text.toLowerCase();
  const ql = q.toLowerCase();
  const out: (string | JSX.Element)[] = [];
  let i = 0;
  let n = 0;
  while (i <= text.length) {
    const j = lower.indexOf(ql, i);
    if (j < 0) {
      out.push(text.slice(i));
      break;
    }
    if (j > i) out.push(text.slice(i, j));
    out.push(<mark key={n++}>{text.slice(j, j + q.length)}</mark>);
    i = j + q.length;
  }
  return out;
}

export default function NoteList({
  notes,
  activeId,
  onSelect,
  onCreate,
  onDelete,
  onClose,
}: NoteListProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NoteMeta[]>(notes);
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Full-text search via the Rust backend (debounced); empty query = all notes.
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults(notes);
      return;
    }
    let alive = true;
    const t = window.setTimeout(() => {
      searchNotes(q).then((r) => {
        if (alive) setResults(r);
      });
    }, 90);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [query, notes]);

  useEffect(() => {
    setCursor(0);
  }, [results]);

  const q = query.trim();
  const list = results;

  const choose = (id: string) => {
    onSelect(id);
    onClose();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key >= "1" && e.key <= "9") {
      // ⌘1–⌘9 jump straight to the Nth visible note.
      e.preventDefault();
      const target = list[parseInt(e.key, 10) - 1];
      if (target) choose(target.id);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, list.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = list[cursor];
      if (target) choose(target.id);
    }
  };

  const rows = useMemo(() => list, [list]);

  return (
    <div className="palette-overlay" onMouseDown={onClose}>
      <div className="palette" onMouseDown={(e) => e.stopPropagation()}>
        <div className="palette-header">
          <input
            ref={inputRef}
            className="palette-input"
            placeholder="Search notes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />
          <button
            type="button"
            className="palette-new"
            title="New note (⌘N)"
            onClick={() => {
              onCreate();
              onClose();
            }}
          >
            + New
          </button>
        </div>
        <div className="palette-list">
          {rows.length === 0 && (
            <div className="palette-empty">No notes found</div>
          )}
          {rows.map((n, i) => (
            <div
              key={n.id}
              className={
                "palette-item" +
                (i === cursor ? " cursor" : "") +
                (n.id === activeId ? " active" : "")
              }
              onMouseEnter={() => setCursor(i)}
              onMouseDown={() => choose(n.id)}
            >
              <div className="palette-item-main">
                <div className="palette-item-title">
                  {highlight(n.title || "Untitled", q)}
                </div>
                <div className="palette-item-preview">
                  {q && n.snippet ? highlight(n.snippet, q) : n.preview}
                </div>
              </div>
              <div className="palette-item-right">
                {i < 9 && <span className="palette-item-kbd">⌘{i + 1}</span>}
                <button
                  type="button"
                  className="palette-item-del"
                  title="Delete note"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    onDelete(n.id);
                  }}
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
