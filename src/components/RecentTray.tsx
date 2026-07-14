import type { NoteMeta } from "../lib/notes";

interface RecentTrayProps {
  recents: NoteMeta[];
  onPick: (id: string) => void;
}

export default function RecentTray({ recents, onPick }: RecentTrayProps) {
  return (
    <div className="recent-tray">
      {recents.length === 0 ? (
        <div className="recent-empty">No other recent notes</div>
      ) : (
        recents.map((n, i) => (
          <button
            key={n.id}
            type="button"
            className="recent-card"
            onMouseDown={(e) => {
              e.preventDefault();
              onPick(n.id);
            }}
          >
            <span className="recent-kbd">⌥{i + 1}</span>
            <span className="recent-title">{n.title || "Untitled"}</span>
          </button>
        ))
      )}
    </div>
  );
}
