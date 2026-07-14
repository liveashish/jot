export type ShortcutAction = "new" | "search" | "find" | "hide";

interface ShortcutSheetProps {
  onAction: (a: ShortcutAction) => void;
}

interface Row {
  label: string;
  keys: string[];
  action?: ShortcutAction;
  hint?: boolean;
}

const ROWS: Row[] = [
  { label: "New note", keys: ["⌘", "N"], action: "new" },
  { label: "Search notes", keys: ["⌘", "P"], action: "search" },
  { label: "Find in note", keys: ["⌘", "F"], action: "find" },
  { label: "Hide window", keys: ["⌘", "W"], action: "hide" },
  { label: "Recent notes", keys: ["hold ⌥", "1–5"], hint: true },
];

export default function ShortcutSheet({ onAction }: ShortcutSheetProps) {
  return (
    <div className="shortcut-sheet">
      <div className="shortcut-header">Shortcuts</div>
      {ROWS.map((r) => (
        <button
          key={r.label}
          type="button"
          className={"shortcut-row" + (r.hint ? " hint" : "")}
          disabled={r.hint}
          onMouseDown={(e) => {
            e.preventDefault();
            if (r.action) onAction(r.action);
          }}
        >
          <span className="shortcut-label">{r.label}</span>
          <span className="shortcut-keys">
            {r.keys.map((k, i) => (
              <kbd key={i}>{k}</kbd>
            ))}
          </span>
        </button>
      ))}
    </div>
  );
}
