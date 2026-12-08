import { useSyncExternalStore } from "react";
import { EN } from "./en";

export type Lang = "vi" | "en";

const KEY = "tagalong:lang";
// Server render and hydration always use Vietnamese; the stored choice is applied right after mount.
let lang: Lang = "vi";
const listeners = new Set<() => void>();

export function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "vi" || saved === "en") return saved;
  } catch {
    /* storage blocked */
  }
  const nav = typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "vi";
  return nav.startsWith("vi") ? "vi" : "en";
}

export function applyLang(next: Lang) {
  lang = next;
  if (typeof document !== "undefined") document.documentElement.lang = next;
  listeners.forEach((l) => l());
}

export function getLang(): Lang {
  return lang;
}

export function setLang(next: Lang) {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* storage blocked */
  }
  applyLang(next);
}

/** Fill `{name}` placeholders. */
function fill(s: string, vars?: Record<string, string | number>) {
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? "")) : s;
}

/**
 * Translate a Vietnamese UI string (gettext style: the Vietnamese text is the key).
 * Missing English entries fall back to Vietnamese; a unit test keeps the dictionary complete.
 */
export function tr(vi: string, vars?: Record<string, string | number>): string {
  return fill(lang === "en" ? (EN[vi] ?? vi) : vi, vars);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribe, getLang, () => "vi");
}
