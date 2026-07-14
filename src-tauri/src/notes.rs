use serde::Serialize;
use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::time::{SystemTime, UNIX_EPOCH};

#[derive(Serialize)]
pub struct NoteMeta {
    id: String,
    title: String,
    preview: String,
    updated_at: u64,
    /// Last time the note was opened (0 if never); tracked separately from edits.
    viewed_at: u64,
    /// Context around the matched text; only set by `search_notes`.
    snippet: String,
}

fn now_secs() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

fn views_path() -> PathBuf {
    let dir = dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("com.ashish.jot");
    let _ = fs::create_dir_all(&dir);
    dir.join("views.json")
}

fn load_views() -> HashMap<String, u64> {
    fs::read_to_string(views_path())
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

fn save_views(v: &HashMap<String, u64>) {
    if let Ok(json) = serde_json::to_string(v) {
        let _ = fs::write(views_path(), json);
    }
}

/// Record that a note was just opened/viewed.
#[tauri::command]
pub fn mark_viewed(id: String) {
    let mut v = load_views();
    v.insert(id, now_secs());
    save_views(&v);
}

fn notes_dir() -> PathBuf {
    let home = dirs::home_dir().unwrap_or_else(|| PathBuf::from("."));
    let dir = home.join("Notes");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn trash_dir() -> PathBuf {
    let dir = notes_dir().join(".trash");
    let _ = fs::create_dir_all(&dir);
    dir
}

fn note_path(id: &str) -> PathBuf {
    notes_dir().join(format!("{id}.md"))
}

fn mtime(path: &PathBuf) -> u64 {
    fs::metadata(path)
        .and_then(|m| m.modified())
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0)
}

/// Title = first non-empty line (markdown markers stripped); preview = next line.
fn derive_meta(id: String, content: &str, updated_at: u64) -> NoteMeta {
    let mut title = String::new();
    let mut preview = String::new();
    for line in content.lines() {
        let t = line
            .trim_start_matches('#')
            .trim_start_matches("- [ ]")
            .trim_start_matches("- [x]")
            .trim_start_matches(['-', '*', '>'])
            .trim();
        if t.is_empty() {
            continue;
        }
        if title.is_empty() {
            title = t.chars().take(80).collect();
        } else {
            preview = t.chars().take(120).collect();
            break;
        }
    }
    NoteMeta {
        id,
        title,
        preview,
        updated_at,
        viewed_at: 0,
        snippet: String::new(),
    }
}

/// Build a short context window around the first case-insensitive match of `q`.
fn make_snippet(content: &str, q: &str) -> String {
    let content_lower = content.to_lowercase();
    let q_lower = q.to_lowercase();
    let byte_idx = match content_lower.find(&q_lower) {
        Some(i) => i,
        None => return String::new(),
    };
    let char_idx = content_lower[..byte_idx].chars().count();
    let chars: Vec<char> = content.chars().collect();
    let start = char_idx.saturating_sub(38);
    let end = (char_idx + q.chars().count() + 60).min(chars.len());
    let body: String = chars[start..end].iter().collect();
    let body = body.replace('\n', " ");
    let body = body.split_whitespace().collect::<Vec<_>>().join(" ");
    let mut out = String::new();
    if start > 0 {
        out.push('…');
    }
    out.push_str(&body);
    if end < chars.len() {
        out.push('…');
    }
    out
}

#[tauri::command]
pub fn list_notes() -> Vec<NoteMeta> {
    let dir = notes_dir();
    let views = load_views();
    let mut out = Vec::new();
    if let Ok(entries) = fs::read_dir(&dir) {
        for e in entries.flatten() {
            let path = e.path();
            if path.extension().and_then(|x| x.to_str()) != Some("md") {
                continue;
            }
            let id = match path.file_stem().and_then(|s| s.to_str()) {
                Some(s) if !s.is_empty() => s.to_string(),
                _ => continue,
            };
            let content = fs::read_to_string(&path).unwrap_or_default();
            let mut meta = derive_meta(id, &content, mtime(&path));
            meta.viewed_at = views.get(&meta.id).copied().unwrap_or(0);
            out.push(meta);
        }
    }
    // Order by most-recent activity: last viewed OR last edited, newest first.
    out.sort_by(|a, b| {
        a.viewed_at
            .max(a.updated_at)
            .cmp(&b.viewed_at.max(b.updated_at))
            .reverse()
    });
    out
}

#[tauri::command]
pub fn read_note(id: String) -> String {
    fs::read_to_string(note_path(&id)).unwrap_or_default()
}

#[tauri::command]
pub fn write_note(id: String, content: String) -> Result<(), String> {
    // Always end with a single trailing newline — a missing final newline makes
    // the last list item parse unreliably on reload.
    let mut content = content;
    if !content.ends_with('\n') {
        content.push('\n');
    }
    fs::write(note_path(&id), content).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_note() -> NoteMeta {
    let id = uuid::Uuid::new_v4().to_string();
    let _ = fs::write(note_path(&id), "");
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    derive_meta(id, "", now)
}

#[tauri::command]
pub fn delete_note(id: String) -> Result<(), String> {
    let src = note_path(&id);
    let dst = trash_dir().join(format!("{id}.md"));
    fs::rename(&src, &dst).map_err(|e| e.to_string())
}

/// Open a web/mail URL in the user's default browser (via macOS `open`).
#[tauri::command]
pub fn open_external(url: String) -> Result<(), String> {
    let lower = url.trim().to_lowercase();
    let allowed = ["http://", "https://", "mailto:"]
        .iter()
        .any(|p| lower.starts_with(p));
    if !allowed {
        return Err(format!("blocked scheme: {url}"));
    }
    std::process::Command::new("open")
        .arg(url.trim())
        .spawn()
        .map(|_| ())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn search_notes(query: String) -> Vec<NoteMeta> {
    let q = query.trim();
    if q.is_empty() {
        return list_notes();
    }
    let ql = q.to_lowercase();
    list_notes()
        .into_iter()
        .filter_map(|mut n| {
            let content = fs::read_to_string(note_path(&n.id)).unwrap_or_default();
            let in_title = n.title.to_lowercase().contains(&ql);
            let in_body = content.to_lowercase().contains(&ql);
            if !in_title && !in_body {
                return None;
            }
            n.snippet = make_snippet(&content, q);
            Some(n)
        })
        .collect()
}
