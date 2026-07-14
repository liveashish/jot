# Jot

A lightweight, always-available floating notes app for macOS — in the spirit of Raycast Notes and Catch Notes. Summon it with a global hotkey, jot markdown with checklists, and it stays out of your way in the menu bar.

Built with **Tauri v2** (Rust) + **React** + **TipTap**. Tiny footprint (~3 MB app), notes stored as plain `.md` files.

## Features

- **Floating panel** summoned by a global hotkey (default **⌥N**), lives in the menu bar with no Dock icon.
- **Markdown editor** (TipTap) — headings, bold/italic/strike/underline, code, links, quotes, lists.
- **Checklists** with a satisfying completion animation (wavy strike draws in → checkbox seals → chime).
- **Slash `/` menu** and markdown shortcuts (`# `, `- `, `[] `, `> `, ` ``` `).
- **Multiple notes** with full-text **⌘P search** (highlighted snippets) and **⌘1–9** jump-to-note.
- **Find in note** (**⌘F**) with match highlighting and navigation.
- **Recent-notes tray** — hold **⌥** to see your 5 most-recent notes (⌥1–5).
- **Shortcuts cheat-sheet** — hold **⌘** to see available shortcuts.
- **Settings** — configurable hotkey and launch-at-login.
- **Local-first** — notes are individual `.md` files in `~/Notes/`; point iCloud/Dropbox at it for free sync.

## Keyboard shortcuts

| Action | Shortcut |
|---|---|
| Show/hide window | ⌥N (configurable) |
| New note | ⌘N |
| Search notes | ⌘P |
| Jump to recent note | ⌘1–9 |
| Find in note | ⌘F |
| Recent-notes tray | hold ⌥ |
| Shortcuts cheat-sheet | hold ⌘ |
| Hide window | ⌘W / Esc |

## Development

Prerequisites: [Node.js](https://nodejs.org), [Rust](https://rustup.rs), Xcode command-line tools.

```bash
npm install
npm run tauri dev      # run in development
npm run tauri build    # build a release .app
```

The built app lands in `src-tauri/target/release/bundle/macos/Jot.app`. For a local unsigned build, ad-hoc sign it (`codesign --force --deep --sign - Jot.app`) or right-click → Open the first time.

To enable the **⌥N** global hotkey, grant **Jot** under System Settings → Privacy & Security → Accessibility.

## License

MIT
