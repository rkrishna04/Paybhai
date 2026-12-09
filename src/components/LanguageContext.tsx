"use client";
import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import {
  Language,
  LANG_STORAGE_KEY,
  LANG_PROMPT_SESSION_KEY,
  translations,
  TranslationDict,
} from "@/lib/i18n";
import { Check, Languages } from "lucide-react";
import { BotanicalSprigSVG, VintageCoinSVG } from "@/components/VintageArtwork";

type LanguageContextValue = {
  lang: Language;
  t: TranslationDict;
  setLang: (next: Language) => void;
  showPopup: boolean;
  openPopup: () => void;
  selectLangFromPopup: (next: Language) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("en");
  const [showPopup, setShowPopup] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === "gu" || saved === "en") {
      setLangState(saved);
      document.documentElement.lang = saved;
    } else {
      document.documentElement.lang = "en";
    }
  }, []);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
      document.documentElement.lang = next;
    }
  }, []);

  const openPopup = useCallback(() => {
    setShowPopup(true);
  }, []);

  const selectLangFromPopup = useCallback(
    (next: Language) => {
      setLang(next);
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(LANG_PROMPT_SESSION_KEY);
      }
      setShowPopup(false);
    },
    [setLang]
  );

  return (
    <LanguageContext.Provider
      value={{
        lang,
        t: translations[lang] as TranslationDict,
        setLang,
        showPopup,
        openPopup,
        selectLangFromPopup,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}

export function triggerPostLoginLanguageCheck(): boolean {
  if (typeof window === "undefined") return false;
  const justLoggedIn = window.sessionStorage.getItem(LANG_PROMPT_SESSION_KEY) === "1";
  const hasSavedLang = Boolean(window.localStorage.getItem(LANG_STORAGE_KEY));
  return justLoggedIn || !hasSavedLang;
}

export function LanguageTogglePill() {
  const { lang, setLang, t } = useLanguage();
  return (
    <div
      className="inline-flex items-center rounded-lg border border-[#C9B796] bg-[#F5ECD9] p-0.5 shadow-inner"
      role="group"
      aria-label="Language switch"
    >
      <button
        type="button"
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
        className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-mono-type font-semibold transition ${
          lang === "en"
            ? "bg-[#1F4E5F] text-[#FAF5EA] shadow-sm"
            : "text-[#5E4B3B] hover:text-[#2B2118]"
        }`}
      >
        {t.langShortEn}
      </button>
      <button
        type="button"
        onClick={() => setLang("gu")}
        aria-pressed={lang === "gu"}
        className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold transition ${
          lang === "gu"
            ? "bg-[#1F4E5F] text-[#FAF5EA] shadow-sm"
            : "text-[#5E4B3B] hover:text-[#2B2118]"
        }`}
      >
        {t.langShortGu}
      </button>
    </div>
  );
}

export function LanguageChoiceModal() {
  const { lang, showPopup, selectLangFromPopup, t } = useLanguage();
  if (!showPopup) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2118]/60 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lang-popup-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border-2 border-[#C7B38E] bg-[#FAF5EA] shadow-[0_20px_50px_rgba(43,33,24,0.35)] overflow-hidden">
        {/* Decorative top manila binding strip */}
        <div className="h-2.5 bg-gradient-to-r from-[#D99B26] via-[#C65B3F] to-[#4A7C59]" />

        {/* Subtle botanical corner accent */}
        <div className="pointer-events-none absolute -top-2 -right-2 opacity-20">
          <BotanicalSprigSVG className="w-24 h-24 text-[#4A7C59]" />
        </div>

        <div className="p-6 sm:p-7 space-y-5 relative">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl border-2 border-dashed border-[#8E734A] bg-[#F3DFB8] flex items-center justify-center shrink-0">
              <VintageCoinSVG className="w-7 h-7 text-[#7A4B12]" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded border border-[#C9B796] bg-[#F3DFB8] font-mono-type text-[10px] font-bold tracking-wider text-[#5E4B3B]">
                <Languages className="w-3 h-3" />
                {t.langPopupBadge}
              </span>
              <h2
                id="lang-popup-title"
                className="font-serif-editorial text-xl sm:text-2xl font-bold text-[#2B2118] mt-1.5"
              >
                Choose Language · ભાષા પસંદ કરો
              </h2>
              <p className="text-xs sm:text-sm text-[#5E4B3B] mt-1 leading-relaxed">
                Tap once to open your ledger in English or Gujarati.
                <br />
                તમારી ખાતાવહી કઈ ભાષામાં જોવી છે તે પસંદ કરો.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <button
              type="button"
              onClick={() => selectLangFromPopup("en")}
              autoFocus
              className={`group text-left p-4 rounded-xl border-2 transition flex items-center justify-between gap-3 min-h-[72px] ${
                lang === "en"
                  ? "border-[#1F4E5F] bg-[#E7F0F2] shadow-sm"
                  : "border-[#D6C9B1] bg-[#FFFDF8] hover:border-[#8E734A] hover:bg-[#F7EFE0]"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-serif-editorial font-bold text-lg text-[#2B2118]">
                    English
                  </span>
                  <span className="font-mono-type text-[11px] px-2 py-0.5 rounded bg-[#F3DFB8] text-[#5E4B3B] border border-[#D4BD90]">
                    EN
                  </span>
                </div>
                <p className="text-xs text-[#5E4B3B] mt-1">
                  You Need to Pay · Mark Paid · Confirm Received
                </p>
              </div>
              <div
                className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  lang === "en"
                    ? "border-[#1F4E5F] bg-[#1F4E5F] text-white"
                    : "border-[#C7B38E] text-transparent group-hover:border-[#8E734A]"
                }`}
              >
                <Check className="w-4 h-4" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => selectLangFromPopup("gu")}
              className={`group text-left p-4 rounded-xl border-2 transition flex items-center justify-between gap-3 min-h-[72px] ${
                lang === "gu"
                  ? "border-[#1F4E5F] bg-[#E7F0F2] shadow-sm"
                  : "border-[#D6C9B1] bg-[#FFFDF8] hover:border-[#8E734A] hover:bg-[#F7EFE0]"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg text-[#2B2118]">
                    ગુજરાતી (Gujarati)
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-[#F3DFB8] text-[#5E4B3B] border border-[#D4BD90] font-semibold">
                    ગુજ
                  </span>
                </div>
                <p className="text-xs text-[#5E4B3B] mt-1">
                  તમારે ચૂકવવાના · મેં ચૂકવ્યા · મળ્યા ✓
                </p>
              </div>
              <div
                className={`w-7 h-7 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  lang === "gu"
                    ? "border-[#1F4E5F] bg-[#1F4E5F] text-white"
                    : "border-[#C7B38E] text-transparent group-hover:border-[#8E734A]"
                }`}
              >
                <Check className="w-4 h-4" />
              </div>
            </button>
          </div>

          <p className="text-[11px] text-center text-[#6E5A47] font-mono-type">
            {t.langPopupNote}
          </p>
        </div>
      </div>
    </div>
  );
}
