import { useCallback, useEffect, useRef, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
import Editor from "./components/Editor";
import NoteList from "./components/NoteList";
import SettingsPanel from "./components/SettingsPanel";
import RecentTray from "./components/RecentTray";
import ShortcutSheet, { type ShortcutAction } from "./components/ShortcutSheet";
import {
  listNotes,
  readNote,
  writeNote,
  createNote,
  deleteNote,
  markViewed,
  type NoteMeta,
} from "./lib/notes";

const appWindow = getCurrentWindow();

export default function App() {
  const [notes, setNotes] = useState<NoteMeta[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [recentOpen, setRecentOpen] = useState(false);
  const [recents, setRecents] = useState<NoteMeta[]>([]);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const draftRef = useRef<string>("");
  const lastSavedRef = useRef<string>("");
  const saveTimer = useRef<number | null>(null);
  const didInit = useRef(false);

  const refreshList = useCallback(async () => {
    const list = await listNotes();
    setNotes(list);
    return list;
  }, []);

  // Initial load: pick the most recent note, or create the first one.
  // Guarded so React StrictMode's double-invoke can't create two notes.
  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    (async () => {
      let list = await listNotes();
      if (list.length === 0) {
        const meta = await createNote();
        list = [meta];
      }
      setNotes(list);
      const first = list[0];
      setActiveId(first.id);
      const body = await readNote(first.id);
      draftRef.current = body;
      lastSavedRef.current = body;
      setContent(body);
      setReady(true);
      await markViewed(first.id);
      refreshList();
    })();
  }, [refreshList]);

  const flushSave = useCallback(async () => {
    if (!activeId) return;
    // Skip writes that wouldn't change anything (e.g. the load echo) so merely
    // opening a note can never rewrite/reformat it.
    if (draftRef.current === lastSavedRef.current) return;
    const toSave = draftRef.current;
    await writeNote(activeId, toSave);
    lastSavedRef.current = toSave;
    await refreshList();
  }, [activeId, refreshList]);

  const onEditorChange = useCallback(
    (md: string) => {
      draftRef.current = md;
      if (md === lastSavedRef.current) return; // no real change
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(() => {
        flushSave();
      }, 500);
    },
    [flushSave]
  );

  const selectNote = useCallback(
    async (id: string) => {
      const body = await readNote(id);
      draftRef.current = body;
      lastSavedRef.current = body;
      setContent(body);
      setActiveId(id);
      await markViewed(id);
      refreshList();
    },
    [refreshList]
  );

  const handleCreate = useCallback(async () => {
    const meta = await createNote();
    draftRef.current = "";
    lastSavedRef.current = "";
    setContent("");
    setActiveId(meta.id);
    await markViewed(meta.id);
    refreshList();
  }, [refreshList]);

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteNote(id);
      const list = await refreshList();
      if (id === activeId) {
        if (list.length > 0) {
          selectNote(list[0].id);
        } else {
          handleCreate();
        }
      }
    },
    [activeId, refreshList, selectNote, handleCreate]
  );

  // Keep fresh values available to the imperative key listeners below.
  const notesRef = useRef(notes);
  notesRef.current = notes;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const selectRef = useRef(selectNote);
  selectRef.current = selectNote;

  // The 5 most-recent notes excluding the one currently open.
  const computeRecents = useCallback(
    () => notesRef.current.filter((n) => n.id !== activeIdRef.current).slice(0, 5),
    []
  );

  // Whether any other overlay is open (used to suppress the ⌘ cheat-sheet).
  const overlayOpenRef = useRef(false);
  overlayOpenRef.current = paletteOpen || settingsOpen || recentOpen;

  const onShortcutAction = useCallback(
    (a: ShortcutAction) => {
      setShortcutsOpen(false);
      if (a === "new") handleCreate();
      else if (a === "search") setPaletteOpen(true);
      else if (a === "find") window.dispatchEvent(new CustomEvent("jot:find"));
      else if (a === "hide") flushSave().finally(() => appWindow.hide());
    },
    [handleCreate, flushSave]
  );

  // Hold ⌥ (Option) to reveal the recent-notes tray; ⌥1–⌥5 jump instantly.
  useEffect(() => {
    let altDown = false;
    let combo = false;
    let timer: number | null = null;
    const clearTimer = () => {
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
    };
    const isAlt = (e: KeyboardEvent) =>
      e.code === "AltLeft" || e.code === "AltRight" || e.key === "Alt";

    const onDown = (e: KeyboardEvent) => {
      if (isAlt(e)) {
        if (altDown) return; // ignore auto-repeat
        altDown = true;
        combo = false;
        clearTimer();
        timer = window.setTimeout(() => {
          if (altDown && !combo) {
            const r = computeRecents();
            if (r.length) {
              setRecents(r);
              setRecentOpen(true);
            }
          }
        }, 180);
        return;
      }
      // ⌥1–⌥5 jump straight to a recent note (works even before the tray shows).
      if (altDown && /^Digit[1-5]$/.test(e.code)) {
        e.preventDefault();
        combo = true;
        clearTimer();
        setRecentOpen(false);
        const idx = parseInt(e.code.slice(5), 10) - 1;
        const target = computeRecents()[idx];
        if (target) selectRef.current(target.id);
        return;
      }
      // Any other key while ⌥ is held means it's a combo — don't pop the tray.
      if (altDown) {
        combo = true;
        clearTimer();
      }
    };

    const onUp = (e: KeyboardEvent) => {
      if (isAlt(e)) {
        altDown = false;
        combo = false;
        clearTimer();
        setRecentOpen(false);
      }
    };

    const reset = () => {
      altDown = false;
      combo = false;
      clearTimer();
      setRecentOpen(false);
    };

    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", reset);
      clearTimer();
    };
  }, [computeRecents]);

  // Hold ⌘ (Cmd) alone to reveal the shortcuts cheat-sheet.
  useEffect(() => {
    let cmdDown = false;
    let combo = false;
    let timer: number | null = null;
    const clearTimer = () => {
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
    };
    const isCmd = (e: KeyboardEvent) =>
      e.code === "MetaLeft" || e.code === "MetaRight" || e.key === "Meta";

    const onDown = (e: KeyboardEvent) => {
      if (isCmd(e)) {
        if (cmdDown) return; // ignore auto-repeat
        cmdDown = true;
        combo = false;
        clearTimer();
        timer = window.setTimeout(() => {
          if (cmdDown && !combo && !overlayOpenRef.current) {
            setShortcutsOpen(true);
          }
        }, 450);
        return;
      }
      // Any other key while ⌘ is held is a combo (⌘N, ⌘C, …) — never flash.
      if (cmdDown) {
        combo = true;
        clearTimer();
        setShortcutsOpen(false);
      }
    };

    const onUp = (e: KeyboardEvent) => {
      if (isCmd(e)) {
        cmdDown = false;
        combo = false;
        clearTimer();
        setShortcutsOpen(false);
      }
    };

    const reset = () => {
      cmdDown = false;
      combo = false;
      clearTimer();
      setShortcutsOpen(false);
    };

    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", reset);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", reset);
      clearTimer();
    };
  }, []);

  // Global keyboard shortcuts within the window.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === "n") {
        e.preventDefault();
        handleCreate();
      } else if (meta && e.key.toLowerCase() === "w") {
        // Cmd+W hides the floating window (keeps app resident in the menu bar).
        e.preventDefault();
        setPaletteOpen(false);
        flushSave().finally(() => appWindow.hide());
      } else if (meta && (e.key.toLowerCase() === "p" || e.key.toLowerCase() === "o")) {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (meta && !paletteOpen && e.key >= "1" && e.key <= "9") {
        // ⌘1–⌘9 jump straight to the Nth most-recent note (palette handles its
        // own ⌘1–9 when open, so we skip here to avoid double-handling).
        e.preventDefault();
        const target = notes[parseInt(e.key, 10) - 1];
        if (target) selectNote(target.id);
      } else if (e.key === "Escape") {
        // Always consume Escape so the native webview/AppKit layer can't also
        // act on it (an un-consumed Esc triggers a native window close → hide).
        e.preventDefault();
        // overlayOpenRef is always current (unlike the captured paletteOpen),
        // so Escape reliably closes an open overlay and never hides the window
        // while one is showing.
        if (overlayOpenRef.current) {
          setPaletteOpen(false);
          setSettingsOpen(false);
          setRecentOpen(false);
        } else {
          // Flush the current note, then hide the floating window.
          flushSave().finally(() => appWindow.hide());
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paletteOpen, handleCreate, flushSave, notes, selectNote]);

  // Tray "New Note" menu item emits this event.
  const createRef = useRef(handleCreate);
  createRef.current = handleCreate;
  useEffect(() => {
    const un = listen("new-note", () => createRef.current());
    return () => {
      un.then((f) => f());
    };
  }, []);

  const activeMeta = notes.find((n) => n.id === activeId);

  return (
    <div className="app">
      <div className="titlebar" data-tauri-drag-region>
        <div className="titlebar-left">
          <button
            type="button"
            className="win-close"
            title="Close (Esc)"
            onClick={() => appWindow.hide()}
          >
            <svg width="7" height="7" viewBox="0 0 12 12" aria-hidden="true">
              <path
                d="M2 2 L10 10 M10 2 L2 10"
                stroke="rgba(0,0,0,0.55)"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        <span className="titlebar-title" data-tauri-drag-region>
          {activeMeta?.title || "New note"}
        </span>
        <div className="titlebar-actions">
          <button
            type="button"
            className="tb-icon"
            title="Search notes (⌘P)"
            onClick={() => setPaletteOpen(true)}
          >
            ⌘
          </button>
          <button
            type="button"
            className="tb-icon"
            title="All notes (⌘P)"
            onClick={() => setPaletteOpen(true)}
          >
            ☰
          </button>
          <button
            type="button"
            className="tb-icon"
            title="Settings"
            onClick={() => setSettingsOpen(true)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          <button
            type="button"
            className="tb-icon"
            title="New note (⌘N)"
            onClick={handleCreate}
          >
            +
          </button>
        </div>
      </div>

      {ready && activeId && (
        <Editor
          noteId={activeId}
          initialContent={content}
          onChange={onEditorChange}
        />
      )}

      {recentOpen && (
        <RecentTray
          recents={recents}
          onPick={(id) => {
            setRecentOpen(false);
            selectNote(id);
          }}
        />
      )}

      {shortcutsOpen && <ShortcutSheet onAction={onShortcutAction} />}

      {settingsOpen && <SettingsPanel onClose={() => setSettingsOpen(false)} />}

      {paletteOpen && (
        <NoteList
          notes={notes}
          activeId={activeId}
          onSelect={selectNote}
          onCreate={handleCreate}
          onDelete={handleDelete}
          onClose={() => setPaletteOpen(false)}
        />
      )}
    </div>
  );
}
