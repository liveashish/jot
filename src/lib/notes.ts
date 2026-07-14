import { invoke } from "@tauri-apps/api/core";

export interface NoteMeta {
  id: string;
  title: string;
  preview: string;
  updated_at: number; // unix seconds
  viewed_at: number; // unix seconds, last opened (0 if never)
  snippet: string; // match context, only set by searchNotes
}

export function listNotes(): Promise<NoteMeta[]> {
  return invoke<NoteMeta[]>("list_notes");
}

export function readNote(id: string): Promise<string> {
  return invoke<string>("read_note", { id });
}

export function writeNote(id: string, content: string): Promise<void> {
  return invoke("write_note", { id, content });
}

export function createNote(): Promise<NoteMeta> {
  return invoke<NoteMeta>("create_note");
}

export function deleteNote(id: string): Promise<void> {
  return invoke("delete_note", { id });
}

export function searchNotes(query: string): Promise<NoteMeta[]> {
  return invoke<NoteMeta[]>("search_notes", { query });
}

export function openExternal(url: string): Promise<void> {
  return invoke("open_external", { url });
}

export function markViewed(id: string): Promise<void> {
  return invoke("mark_viewed", { id });
}
