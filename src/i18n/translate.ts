import { EN } from "./en";

export type Lang = "vi" | "en";

/** Fill `{name}` placeholders. */
function fill(s: string, vars?: Record<string, string | number>) {
  return vars ? s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? "")) : s;
}

/** Translate for an explicit language. Safe on the server (no React); used by `tr` and by push messages. */
export function trIn(l: Lang, vi: string, vars?: Record<string, string | number>): string {
  return fill(l === "en" ? (EN[vi] ?? vi) : vi, vars);
}
