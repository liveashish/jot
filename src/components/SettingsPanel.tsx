import { useEffect, useState } from "react";
import {
  getSettings,
  setHotkey,
  setAutostart,
  suspendHotkey,
  resumeHotkey,
  prettyHotkey,
  accelFromEvent,
} from "../lib/settings";

interface SettingsPanelProps {
  onClose: () => void;
}

export default function SettingsPanel({ onClose }: SettingsPanelProps) {
  const [hotkey, setHotkeyStr] = useState("Alt+N");
  const [launch, setLaunch] = useState(true);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getSettings().then((s) => {
      setHotkeyStr(s.hotkey);
      setLaunch(s.launch_at_login);
    });
  }, []);

  // Safety net: whatever happens, make sure the saved hotkey is active again
  // once the panel closes.
  useEffect(() => {
    return () => {
      void resumeHotkey();
    };
  }, []);

  // While recording, capture EVERY keystroke before any other handler sees it,
  // and keep the global hotkey suspended so the OS doesn't act on it.
  useEffect(() => {
    if (!recording) return;
    void suspendHotkey();

    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation(); // block app shortcuts (⌘W, Esc, ⌘N, …)

      if (e.key === "Escape") {
        setRecording(false);
        void resumeHotkey(); // cancel — restore the previous hotkey
        return;
      }
      const accel = accelFromEvent(e);
      if (!accel) return; // still waiting for a modifier + key
      setHotkey(accel)
        .then(() => {
          setHotkeyStr(accel);
          setError(null);
        })
        .catch((err) => setError(String(err)));
      setRecording(false);
    };

    window.addEventListener("keydown", onKey, true); // capture phase
    return () => window.removeEventListener("keydown", onKey, true);
  }, [recording]);

  const toggleLaunch = async () => {
    const next = !launch;
    setLaunch(next);
    try {
      await setAutostart(next);
    } catch (err) {
      setLaunch(!next); // revert on failure
      setError(String(err));
    }
  };

  return (
    <div className="palette-overlay" onMouseDown={onClose}>
      <div
        className="settings"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="settings-header">
          <span>Settings</span>
          <button className="settings-close" onClick={onClose} title="Close">
            ✕
          </button>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <div className="settings-title">Global hotkey</div>
            <div className="settings-sub">Show / hide Jot from anywhere</div>
          </div>
          <button
            className={"hotkey-record" + (recording ? " recording" : "")}
            onClick={() => {
              if (recording) {
                setRecording(false);
                void resumeHotkey();
              } else {
                setRecording(true);
              }
            }}
          >
            {recording ? "Press keys…" : prettyHotkey(hotkey)}
          </button>
        </div>

        <div className="settings-row">
          <div className="settings-label">
            <div className="settings-title">Launch at login</div>
            <div className="settings-sub">Start Jot automatically</div>
          </div>
          <button
            className={"toggle" + (launch ? " on" : "")}
            onClick={toggleLaunch}
            role="switch"
            aria-checked={launch}
          >
            <span className="toggle-knob" />
          </button>
        </div>

        {error && <div className="settings-error">{error}</div>}

        <div className="settings-hint">
          Tip: if the hotkey doesn’t work, enable Jot in System Settings →
          Privacy &amp; Security → Accessibility.
        </div>
      </div>
    </div>
  );
}
