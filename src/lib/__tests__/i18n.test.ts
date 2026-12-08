import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { EN } from "@/i18n/en";
import { QUICK_REPLIES } from "@/lib/config";
import { DEMO_STOPS } from "@/lib/demo";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === "__tests__" || name === "i18n" ? [] : sourceFiles(p);
    return /\.tsx?$/.test(name) ? [p] : [];
  });
}

/** Every Vietnamese string passed to tr("…") or trIn(lang, "…") in the app. */
function keysInCode(): string[] {
  const keys = new Set<string>();
  for (const f of sourceFiles(join(__dirname, "..", ".."))) {
    for (const m of readFileSync(f, "utf8").matchAll(/\btr(?:In\([^,]+,\s*|\()"((?:[^"\\]|\\.)*)"/g)) keys.add(JSON.parse(`"${m[1]}"`));
  }
  return [...keys];
}

describe("English dictionary", () => {
  it("has a translation for every tr() string in the code", () => {
    const missing = keysInCode().filter((k) => !(k in EN));
    expect(missing).toEqual([]);
  });

  it("covers quick replies and demo stop notes, which are translated at runtime", () => {
    const runtime = [...QUICK_REPLIES, ...DEMO_STOPS.map((s) => s.note).filter((n): n is string => !!n)];
    expect(runtime.filter((k) => !(k in EN))).toEqual([]);
  });

  it("keeps the same {placeholders} in both languages", () => {
    const holes = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    const broken = Object.entries(EN).filter(([vi, en]) => holes(vi) !== holes(en)).map(([vi]) => vi);
    expect(broken).toEqual([]);
  });
});
