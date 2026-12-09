"use client";
import { useEffect, useState, useRef } from "react";
import { Download, Share, PlusSquare, X, CheckCircle2, Smartphone, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

declare global {
  interface Window {
    __deferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export default function InstallAppButton({ variant = "card" }: { variant?: "card" | "header" }) {
  const { t, lang } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [hasApk, setHasApk] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [installedNow, setInstalledNow] = useState(false);
  const promptRef = useRef<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent || "";
    const iosDevice =
      /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIsIOS(iosDevice);

    const inApp = /FBAN|FBAV|Instagram|Line|WhatsApp|Snapchat|wv\)/i.test(ua);
    setIsInAppBrowser(inApp);

    if (window.__deferredInstallPrompt) {
      promptRef.current = window.__deferredInstallPrompt;
      setDeferredPrompt(window.__deferredInstallPrompt);
    }

    if (!iosDevice) {
      fetch("/Paybhai.apk", { method: "HEAD" })
        .then((res) => {
          const ct = res.headers.get("content-type") || "";
          if (res.ok && !ct.includes("text/html")) {
            setHasApk(true);
          }
        })
        .catch(() => {});
    }

    const syncPrompt = () => {
      if (window.__deferredInstallPrompt) {
        promptRef.current = window.__deferredInstallPrompt;
        setDeferredPrompt(window.__deferredInstallPrompt);
      }
    };

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      const evt = e as BeforeInstallPromptEvent;
      window.__deferredInstallPrompt = evt;
      promptRef.current = evt;
      setDeferredPrompt(evt);
    };

    const handleAppInstalled = () => {
      setInstalledNow(true);
      promptRef.current = null;
      window.__deferredInstallPrompt = null;
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("paybhai-install-ready", syncPrompt);
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    window.addEventListener("paybhai-app-installed", handleAppInstalled);

    return () => {
      window.removeEventListener("paybhai-install-ready", syncPrompt);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
      window.removeEventListener("paybhai-app-installed", handleAppInstalled);
    };
  }, []);

  if (isStandalone && !installedNow) return null;

  async function triggerNativePrompt(evt: BeforeInstallPromptEvent) {
    setInstalling(true);
    try {
      await evt.prompt();
      const choice = await evt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalledNow(true);
      }
      promptRef.current = null;
      window.__deferredInstallPrompt = null;
      setDeferredPrompt(null);
    } finally {
      setInstalling(false);
    }
  }

  async function handleInstallClick() {
    const readyPrompt = promptRef.current || window.__deferredInstallPrompt || deferredPrompt;
    if (readyPrompt) {
      await triggerNativePrompt(readyPrompt);
      return;
    }

    if (!isIOS && hasApk) {
      const a = document.createElement("a");
      a.href = "/Paybhai.apk";
      a.download = "Paybhai.apk";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    if (!isIOS && !isInAppBrowser) {
      setInstalling(true);
      const start = Date.now();
      while (Date.now() - start < 2000) {
        await new Promise((r) => setTimeout(r, 200));
        const latePrompt = promptRef.current || window.__deferredInstallPrompt;
        if (latePrompt) {
          await triggerNativePrompt(latePrompt);
          return;
        }
      }
      setInstalling(false);
    }

    setShowGuide(true);
  }

  if (installedNow) {
    return variant === "card" ? (
      <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-[#1F5436] bg-[#E5F2E9] border border-[#A8CFB5] rounded-xl py-2.5 px-3">
        <CheckCircle2 className="w-4 h-4" />
        <span>{lang === "gu" ? "Paybhai એપ ઇન્સ્ટોલ થઈ ગઈ ✓" : "Paybhai App Installing / Installed!"}</span>
      </div>
    ) : null;
  }

  const instantReady = Boolean(deferredPrompt || (!isIOS && hasApk));

  return (
    <>
      {variant === "header" ? (
        <button
          type="button"
          onClick={handleInstallClick}
          disabled={installing}
          className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 py-1.5 rounded-lg bg-[#1F4E5F] hover:bg-[#163B48] text-[#FAF5EA] font-medium text-xs transition shadow-sm disabled:opacity-60"
          title={t.installAppFull}
        >
          {installing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          <span className="hidden sm:inline">{installing ? "..." : t.installAppBtn}</span>
        </button>
      ) : (
        <div className="mt-5 pt-5 border-t border-dashed border-[#D5C6AB]">
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={installing}
            className="w-full min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#2B2118] hover:bg-[#3F3124] text-[#FAF5EA] text-sm font-medium transition shadow-sm disabled:opacity-60"
          >
            {installing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
            <span>
              {installing
                ? lang === "gu"
                  ? "ઇન્સ્ટોલ થાય છે..."
                  : "Starting Install..."
                : instantReady
                ? t.installAppFull
                : t.installAppFull}
            </span>
          </button>
          <p className="text-[11px] text-[#5E4B3B] text-center mt-2">{t.installReadyHint}</p>
        </div>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2B2118]/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t.installAppFull}
        >
          <div className="bg-[#FAF5EA] border-2 border-[#C7B38E] rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#D5C6AB] bg-[#F3DFB8]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#1F4E5F] text-[#FAF5EA] flex items-center justify-center font-bold font-mono-type">
                  ₹
                </div>
                <div>
                  <h3 className="font-serif-editorial font-bold text-[#2B2118] text-base">{t.installAppFull}</h3>
                  <p className="text-xs text-[#5E4B3B]">
                    {isIOS ? "iPhone / iPad (Safari)" : "Android Phone"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t.cancelBtn}
                className="p-2 text-[#5E4B3B] hover:text-[#2B2118] rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-[#2B2118]">
              {isIOS ? (
                <>
                  <p className="text-xs text-[#5E4B3B]">
                    {lang === "gu"
                      ? "iPhone માં Safari બ્રાઉઝરમાં ૨ ક્લિકમાં ઇન્સ્ટોલ કરો:"
                      : "Apple iPhone requires adding via Safari (2 taps, no extra permissions):"}
                  </p>
                  <div className="flex items-start gap-3 bg-[#FFFDF7] border border-[#D5C6AB] p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-[#F3DFB8] text-[#1F4E5F] flex items-center justify-center shrink-0">
                      <Share className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold">
                        {lang === "gu" ? "૧. Share બટન દબાવો" : "1. Tap the Share button"}
                      </div>
                      <div className="text-xs text-[#5E4B3B]">
                        {lang === "gu" ? "Safari માં નીચે વચ્ચે દેખાશે" : "Bottom center of Safari screen"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 bg-[#FFFDF7] border border-[#D5C6AB] p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-[#F3DFB8] text-[#1F4E5F] flex items-center justify-center shrink-0">
                      <PlusSquare className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold">
                        {lang === "gu" ? '૨. "Add to Home Screen" પસંદ કરો' : '2. Tap "Add to Home Screen"'}
                      </div>
                      <div className="text-xs text-[#5E4B3B]">
                        {lang === "gu" ? "હોમ સ્ક્રીન પર Paybhai આઇકોન આવી જશે" : "Paybhai icon appears on your home screen"}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-[#5E4B3B]">
                    {isInAppBrowser
                      ? lang === "gu"
                        ? "આ લિંક Google Chrome માં ખોલો:"
                        : "Open this link in Google Chrome for direct 1-tap install:"
                      : lang === "gu"
                      ? "Chrome માંથી ઇન્સ્ટોલ કરવાની સરળ રીત:"
                      : "Quick install from Chrome menu:"}
                  </p>
                  <div className="flex items-start gap-3 bg-[#FFFDF7] border border-[#D5C6AB] p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-[#F3DFB8] text-[#1F4E5F] flex items-center justify-center font-bold shrink-0">
                      ⋮
                    </div>
                    <div>
                      <div className="font-semibold">
                        {lang === "gu" ? "૧. ઉપર જમણે ⋮ મેનૂ દબાવો" : "1. Tap Chrome menu (⋮ top right)"}
                      </div>
                      <div className="text-xs text-[#5E4B3B]">
                        {lang === "gu" ? "સાદી વિન્ડોમાં ખોલેલું રાખો" : "Make sure you are not in Incognito mode"}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 bg-[#FFFDF7] border border-[#D5C6AB] p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-[#F3DFB8] text-[#1F4E5F] flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-semibold">
                        {lang === "gu" ? '૨. "Add to Home screen" → "Install"' : '2. Tap "Add to Home screen" → "Install"'}
                      </div>
                      <div className="text-xs text-[#5E4B3B]">
                        {lang === "gu" ? "મોબાઇલ એપની જેમ સીધું ઇન્સ્ટોલ થશે" : "Installs directly like an Android app"}
                      </div>
                    </div>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#1F4E5F] hover:bg-[#163B48] text-[#FAF5EA] font-semibold transition"
              >
                {lang === "gu" ? "સમજાયું" : "Got it"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
