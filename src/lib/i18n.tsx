"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { EN } from "./en";
import { getPrefs, setPrefs } from "./client";

type Lang = "ar" | "en";
interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (ar: string, vars?: Record<string, string | number>) => string;
}

const Ctx = createContext<I18n>({ lang: "ar", setLang: () => {}, t: (s) => s });

/** Arabic is the source language: t("نص") returns the English translation when English is selected. */
export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");
  useEffect(() => {
    const p = getPrefs();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only preference read after hydration
    if (p.lang === "en") setLangState("en");
  }, []);
  const setLang = useCallback((l: Lang) => {
    setPrefs({ lang: l });
    setLangState(l);
  }, []);
  const t = useCallback(
    (ar: string, vars?: Record<string, string | number>) => {
      let s = lang === "en" ? (EN[ar] ?? ar) : ar;
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    },
    [lang],
  );
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
