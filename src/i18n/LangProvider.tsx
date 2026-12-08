"use client";
import { Fragment, useEffect } from "react";
import { applyLang, detectLang, getLang, useLang } from "./index";

let resolved = false;

/** Re-renders the whole app when the language changes, so every `tr()` call picks it up. */
export function LangProvider({ children }: { children: React.ReactNode }) {
  const current = useLang();
  useEffect(() => {
    if (resolved) return;
    resolved = true;
    const detected = detectLang();
    if (detected !== getLang()) applyLang(detected);
    else document.documentElement.lang = detected;
  }, []);
  return <Fragment key={current}>{children}</Fragment>;
}
