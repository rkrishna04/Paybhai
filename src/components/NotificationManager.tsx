"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { Bell, BellRing, BellOff, X, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";

type IncomingAlert = {
  id: string;
  title: string;
  body: string;
};

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function showSystemNotification(title: string, body: string, tag?: string) {
  if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") {
    return;
  }
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, {
        body,
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: tag || `paybhai-${Date.now()}`,
        data: { url: "/dashboard" },
      });
      return;
    }
  } catch {
    // Fallback to window Notification
  }
  try {
    new Notification(title, { body, icon: "/icon-192.png" });
  } catch {
    // Ignore
  }
}

export default function NotificationManager({
  userId,
  onRefresh,
}: {
  userId?: string;
  onRefresh?: () => void;
}) {
  const { t, lang } = useLanguage();
  const [supported, setSupported] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [isIOSNotStandalone, setIsIOSNotStandalone] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [bannerAlert, setBannerAlert] = useState<IncomingAlert | null>(null);
  const [dismissedPrompt, setDismissedPrompt] = useState(false);
  const syncedRef = useRef(false);

  const syncSubscriptionWithServer = useCallback(async (forceCreate = false) => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return false;
    if (!forceCreate && window.sessionStorage.getItem("paybhai_push_synced") === "1") {
      return true;
    }
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      if (!("pushManager" in reg)) return false;

      let sub = await reg.pushManager.getSubscription();
      if (!sub && forceCreate) {
        const res = await fetch("/api/push/subscribe", { cache: "no-store" });
        if (!res.ok) return false;
        const { publicKey } = await res.json();
        if (!publicKey) return false;
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource,
        });
      }

      if (sub) {
        const json = sub.toJSON();
        if (json.endpoint && json.keys?.p256dh && json.keys?.auth) {
          await fetch("/api/push/subscribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              endpoint: json.endpoint,
              keys: json.keys,
            }),
          });
          window.sessionStorage.setItem("paybhai_push_synced", "1");
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const ua = window.navigator.userAgent || "";
    const isIOS =
      /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isIOS && !standalone) {
      setIsIOSNotStandalone(true);
    }

    if (!("Notification" in window)) {
      setSupported(false);
      setPermission("unsupported");
      return;
    }

    setPermission(Notification.permission);

    if (
      Notification.permission === "granted" &&
      !syncedRef.current &&
      window.sessionStorage.getItem("paybhai_push_synced") !== "1"
    ) {
      syncedRef.current = true;
      syncSubscriptionWithServer(true);
    }
  }, [syncSubscriptionWithServer]);

  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    const storageKey = `paybhai_seen_alerts_${userId}`;

    async function checkNewAlerts() {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/messages", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        const msgs: { id: string; title: string; body: string; readBy: string[] }[] = data.messages || [];
        const unread = msgs.filter((m) => !m.readBy.includes(userId!));

        let seenIds: string[] = [];
        try {
          seenIds = JSON.parse(localStorage.getItem(storageKey) || "[]");
        } catch {
          seenIds = [];
        }

        const fresh = unread.filter((m) => !seenIds.includes(m.id));
        if (fresh.length > 0) {
          const newest = fresh[0];
          const updatedSeen = Array.from(new Set([...seenIds, ...fresh.map((m) => m.id)])).slice(-100);
          localStorage.setItem(storageKey, JSON.stringify(updatedSeen));

          setBannerAlert({ id: newest.id, title: newest.title, body: newest.body });
          if (Notification.permission === "granted") {
            await showSystemNotification(newest.title, newest.body, `msg-${newest.id}`);
          }
          onRefresh?.();
        }
      } catch {
        // Ignore
      }
    }

    const timer = setInterval(checkNewAlerts, 30000);
    return () => clearInterval(timer);
  }, [userId, onRefresh]);

  async function handleEnableNotifications() {
    if (!("Notification" in window)) return;
    setEnabling(true);
    setStatusMsg(null);
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm === "granted") {
        await syncSubscriptionWithServer(true);
        await showSystemNotification(
          "Paybhai Phone Alerts ON ✓",
          "Now you will get instant top-bar notifications whenever expenses or payments change.",
          "paybhai-welcome"
        );
        setStatusMsg(t.alertsActiveText);
        setTimeout(() => setStatusMsg(null), 4000);
      } else if (perm === "denied") {
        setStatusMsg(
          lang === "gu"
            ? "બ્રાઉઝરમાં બ્લોક છે — સાઇટ સેટિંગ્સમાંથી ચાલુ કરો."
            : "Blocked in browser. Enable notifications in Site Settings."
        );
      }
    } finally {
      setEnabling(false);
    }
  }

  async function handleTestAlert() {
    setTesting(true);
    try {
      await syncSubscriptionWithServer(true);
      const res = await fetch("/api/push/test", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!data.sent) {
        await showSystemNotification(
          "Paybhai Test Notification ✓",
          "Top-bar notification is working on your phone!",
          "paybhai-local-test"
        );
      }
      setBannerAlert({
        id: "test-" + Date.now(),
        title: "Paybhai Test Notification ✓",
        body: lang === "gu" ? "તમારા ફોનના નોટિફિકેશન બારમાં તપાસો!" : "Check your phone's top notification bar!",
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      {bannerAlert && (
        <div className="fixed top-3 left-3 right-3 z-50 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-md bg-[#2B2118] text-[#FAF5EA] rounded-xl shadow-2xl border-2 border-[#C7B38E] px-4 py-3.5 flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#D99B26] text-[#2B2118] flex items-center justify-center shrink-0 font-bold font-mono-type text-base">
              ₹
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold leading-snug">{bannerAlert.title}</div>
              <div className="text-xs text-[#E7D8BE] mt-0.5 leading-snug">{bannerAlert.body}</div>
            </div>
            <button
              type="button"
              onClick={() => setBannerAlert(null)}
              aria-label={t.dismissBtn}
              className="text-[#E7D8BE] hover:text-white p-1 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {!dismissedPrompt && isIOSNotStandalone && (
        <div className="bg-[#FEF3C7] border border-[#D99B26] rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-xs text-[#5E3A00]">
          <div className="flex items-start gap-2.5">
            <Bell className="w-4 h-4 text-[#9A5B00] shrink-0 mt-0.5" />
            <div>
              <strong>iPhone Alerts:</strong>{" "}
              {lang === "gu"
                ? "પહેલા Install App દબાવો (Safari Share → Add to Home Screen), પછી હોમ સ્ક્રીન પરથી ખોલો."
                : "First tap Install App (Safari Share → Add to Home Screen), then open from Home Screen."}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissedPrompt(true)}
            aria-label={t.dismissBtn}
            className="text-[#8A5200] hover:text-[#2B2118] p-1 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!dismissedPrompt && !isIOSNotStandalone && supported && permission === "default" && (
        <div className="bg-[#F3DFB8] border border-[#C7A972] text-[#2B2118] rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing className="w-5 h-5 text-[#1F4E5F] shrink-0" />
            <div className="text-xs sm:text-sm">
              <div className="font-semibold">{t.enableAlertsTitle}</div>
              <div className="text-[#5E4B3B] text-xs">{t.enableAlertsSub}</div>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleEnableNotifications}
              disabled={enabling}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#1F4E5F] text-[#FAF5EA] hover:bg-[#163B48] text-xs font-semibold transition disabled:opacity-60"
            >
              {enabling ? "..." : t.enableAlertsBtn}
            </button>
            <button
              type="button"
              onClick={() => setDismissedPrompt(true)}
              aria-label={t.dismissBtn}
              className="p-1.5 text-[#5E4B3B] hover:text-[#2B2118]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {!dismissedPrompt && !isIOSNotStandalone && permission === "denied" && (
        <div className="bg-[#F5ECD9] border border-[#D5C6AB] rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-[#5E4B3B]">
          <div className="flex items-center gap-2">
            <BellOff className="w-4 h-4 text-[#8E7A5F] shrink-0" />
            <span>
              {lang === "gu"
                ? "ફોન નોટિફિકેશન બંધ છે — બ્રાઉઝર સેટિંગ્સમાંથી Allow કરો."
                : "Notifications are blocked. Tap the lock icon in browser address bar → Allow Notifications."}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedPrompt(true)}
            aria-label={t.dismissBtn}
            className="text-[#5E4B3B] p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {permission === "granted" && (
        <div className="flex items-center justify-between gap-2 bg-[#E6F2EA] border border-[#A8CFB5] rounded-xl px-3.5 py-2 text-xs text-[#1F5436]">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#246142] shrink-0" />
            <span className="font-medium">{statusMsg || t.alertsActiveText}</span>
          </div>
          <button
            type="button"
            onClick={handleTestAlert}
            disabled={testing}
            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#FFFDF7] border border-[#A8CFB5] hover:bg-[#D7E3D2] text-[#1F5436] font-semibold text-[11px] transition shrink-0"
          >
            {testing ? "..." : t.testAlertBtn}
          </button>
        </div>
      )}
    </>
  );
}
