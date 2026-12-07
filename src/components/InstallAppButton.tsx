"use client";
import { useEffect, useState } from "react";
import { Download, Share, PlusSquare, X, CheckCircle2, Smartphone } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function InstallAppButton({ variant = "card" }: { variant?: "card" | "header" }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [installedNow, setInstalledNow] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register Service Worker so Android Chrome enables instant 1-tap install
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent;
    const iosDevice = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    setIsIOS(iosDevice);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalledNow(true);
      setDeferredPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isStandalone && !installedNow) return null;

  async function handleInstallClick() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalledNow(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setShowGuide(true);
  }

  if (installedNow) {
    return variant === "card" ? (
      <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-emerald-600 bg-emerald-50 border border-emerald-200 rounded-xl py-2.5 px-3">
        <CheckCircle2 className="w-4 h-4" />
        <span>Paybhai App Installed!</span>
      </div>
    ) : null;
  }

  return (
    <>
      {variant === "header" ? (
        <button
          type="button"
          onClick={handleInstallClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-medium text-xs sm:text-sm transition"
          title="Install Paybhai App"
        >
          <Download className="w-4 h-4" />
          <span>Install App</span>
        </button>
      ) : (
        <div className="mt-5 pt-5 border-t border-slate-100">
          <button
            type="button"
            onClick={handleInstallClick}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium transition shadow-sm"
          >
            <Smartphone className="w-4 h-4" />
            <span>Install Mobile App (Android &amp; iOS)</span>
          </button>
          <p className="text-[11px] text-slate-400 text-center mt-2">
            No extra permissions needed · Works like a native app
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
                  <p className="text-xs text-slate-500">{isIOS ? "For iPhone / iPad (Apple)" : "For Android Phone"}</p>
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
                    Open this site in <strong>Safari</strong> browser on your iPhone/iPad, then follow 2 quick steps:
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
                      <div className="text-xs text-slate-500">Then tap &quot;Add&quot; — Paybhai icon appears on your home screen</div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-500">
                    If the instant install popup didn&apos;t open automatically, open this link in <strong>Google Chrome</strong>:
                  </p>
                  <div className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center font-bold shrink-0">
                      ⋮
                    </div>
                    <div>
                      <div className="font-medium text-slate-800">1. Tap 3 dots menu (top right)</div>
                      <div className="text-xs text-slate-500">In Google Chrome browser</div>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 bg-slate-50 p-3 rounded-xl">
                    <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-medium text-slate-800">2. Tap &quot;Install app&quot; or &quot;Add to Home screen&quot;</div>
                      <div className="text-xs text-slate-500">Installs instantly with zero extra permissions</div>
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
