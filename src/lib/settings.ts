import { invoke } from "@tauri-apps/api/core";

export interface Settings {
  hotkey: string; // Tauri accelerator, e.g. "Alt+N"
  launch_at_login: boolean;
}

export function getSettings(): Promise<Settings> {
  return invoke<Settings>("get_settings");
}

export function setHotkey(accelerator: string): Promise<void> {
  return invoke("set_hotkey", { accelerator });
}

export function setAutostart(enabled: boolean): Promise<void> {
  return invoke("set_autostart", { enabled });
}

export function suspendHotkey(): Promise<void> {
  return invoke("suspend_hotkey");
}

export function resumeHotkey(): Promise<void> {
  return invoke("resume_hotkey");
}

/** Turn a Tauri accelerator ("Alt+Shift+N") into a display string ("⌥⇧N"). */
export function prettyHotkey(accel: string): string {
  if (!accel) return "—";
  const map: Record<string, string> = {
    Command: "⌘",
    Cmd: "⌘",
    Super: "⌘",
    Control: "⌃",
    Ctrl: "⌃",
    CommandOrControl: "⌘",
    CmdOrCtrl: "⌘",
    Alt: "⌥",
    Option: "⌥",
    Shift: "⇧",
  };
  return accel
    .split("+")
    .map((p) => map[p] ?? p)
    .join("");
}

/** Build a Tauri accelerator string from a keyboard event, or null if invalid. */
export function accelFromEvent(e: React.KeyboardEvent | KeyboardEvent): string | null {
  const mods: string[] = [];
  if (e.metaKey) mods.push("Command");
  if (e.ctrlKey) mods.push("Control");
  if (e.altKey) mods.push("Alt");
  if (e.shiftKey) mods.push("Shift");

  const code = (e as KeyboardEvent).code;
  let key: string | null = null;
  if (/^Key[A-Z]$/.test(code)) key = code.slice(3);
  else if (/^Digit[0-9]$/.test(code)) key = code.slice(5);
  else if (/^F[0-9]{1,2}$/.test(code)) key = code;
  else if (code === "Space") key = "Space";
  else if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(code))
    key = code.replace("Arrow", "");

  if (!key || mods.length === 0) return null; // require at least one modifier
  return [...mods, key].join("+");
}
