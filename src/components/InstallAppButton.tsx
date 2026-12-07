"use client";
import { useEffect, useState, useRef } from "react";
import { Download, Share, PlusSquare, X, CheckCircle2, Smartphone, Loader2 } from "lucide-react";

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

    // Check if early <head> script already captured the native install prompt
    if (window.__deferredInstallPrompt) {
      promptRef.current = window.__deferredInstallPrompt;
      setDeferredPrompt(window.__deferredInstallPrompt);
    }

    // Check if a hosted Android APK file exists in /public/Paybhai.apk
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
    // 1. If native browser 1-tap PWA install prompt is ready, trigger it IMMEDIATELY
    const readyPrompt = promptRef.current || window.__deferredInstallPrompt || deferredPrompt;
    if (readyPrompt) {
      await triggerNativePrompt(readyPrompt);
      return;
    }

    // 2. If Android & a real Paybhai.apk is hosted in /public, start direct APK download immediately
    if (!isIOS && hasApk) {
      const a = document.createElement("a");
      a.href = "/Paybhai.apk";
      a.download = "Paybhai.apk";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    // 3. On Android Chrome, wait briefly (up to 2s) in case Service Worker just finished activating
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

    // 4. Fallback guide (iOS Safari or Chrome when prompt was previously dismissed/in-app browser)
    setShowGuide(true);
  }

  if (installedNow) {
    return variant === "card" ? (
      <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-3">
        <CheckCircle2 className="w-4 h-4" />
        <span>Paybhai App Installing / Installed!</span>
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs sm:text-sm transition shadow-sm disabled:opacity-60"
          title="Install Paybhai App"
        >
          {installing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          <span>{installing ? "Installing..." : "Install App"}</span>
        </button>
      ) : (
        <div className="mt-5 pt-5 border-t border-slate-100">
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={installing}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition shadow-sm disabled:opacity-60"
          >
            {installing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Smartphone className="w-4 h-4" />
            )}
            <span>
              {installing
                ? "Starting Install..."
                : instantReady
                ? "Install Paybhai App (1-Tap)"
                : "Install Mobile App (Android & iOS)"}
            </span>
          </button>
          <p className="text-[11px] text-slate-400 text-center mt-2">
            {instantReady
              ? "Ready for direct 1-tap install · No extra permissions needed"
              : isIOS
              ? "Works on iPhone & iPad via Safari · No App Store needed"
              : "Direct mobile app install · Open in Chrome for 1-tap install"}
          </p>
        </div>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold">
                  ₹
                </div>
                <div>
                  <h3 className="font-semibold text-slate-800 text-base">Install Paybhai App</h3>
                  <p className="text-xs text-slate-500">
                    {isIOS ? "For iPhone / iPad (Apple)" : "For Android Phone"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-slate-700">
              {isIOS ? (
                <>
                  <p className="text-xs text-slate-500">
                    Apple iPhone requires adding via <strong>Safari</strong> (2 taps, no permissions needed):
                  </p>
                  <div className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                      <Share className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-medium text-slate-800">1. Tap the Share button</div>
                      <div className="text-xs text-slate-500">Bottom center of Safari screen</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                      <PlusSquare className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-medium text-slate-800">2. Tap &quot;Add to Home Screen&quot;</div>
                      <div className="text-xs text-slate-500">Paybhai app icon appears on your home screen</div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-500">
                    {isInAppBrowser
                      ? "You are inside an in-app browser. Open this link in Google Chrome for direct 1-tap install:"
                      : "Chrome temporarily hid the auto-install popup (this happens if already installed or dismissed once). Quick install:"}
                  </p>
                  <div className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold shrink-0">
                      ⋮
                    </div>
                    <div>
                      <div className="font-medium text-slate-800">1. Tap Chrome menu (⋮ top right)</div>
                      <div className="text-xs text-slate-500">Make sure you are not in Incognito mode</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-medium text-slate-800">2. Tap &quot;Add to Home screen&quot; → &quot;Install&quot;</div>
                      <div className="text-xs text-slate-500">Installs directly like an Android app</div>
                    </div>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold transition"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
