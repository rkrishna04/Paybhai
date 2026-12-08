"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { Bell, BellRing, BellOff, X, CheckCircle2 } from "lucide-react";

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
    // Ignore on browsers requiring SW-only notifications
  }
}

export default function NotificationManager({
  userId,
  onRefresh,
}: {
  userId?: string;
  onRefresh?: () => void;
}) {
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
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      if (!("pushManager" in reg)) return false;

      let sub = await reg.pushManager.getSubscription();
      if (!sub && forceCreate) {
        const res = await fetch("/api/push/subscribe");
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

    if (Notification.permission === "granted" && !syncedRef.current) {
      syncedRef.current = true;
      syncSubscriptionWithServer(true);
    }
  }, [syncSubscriptionWithServer]);

  // Foreground / active polling fallback: pops top-bar system notification + slide-down banner for any new unread alert
  useEffect(() => {
    if (!userId || typeof window === "undefined") return;
    const storageKey = `paybhai_seen_alerts_${userId}`;

    async function checkNewAlerts() {
      try {
        const res = await fetch("/api/messages");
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
        // Ignore network poll failures
      }
    }

    const timer = setInterval(checkNewAlerts, 20000);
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
        setStatusMsg("Phone top-bar notifications enabled!");
        setTimeout(() => setStatusMsg(null), 4000);
      } else if (perm === "denied") {
        setStatusMsg("Blocked in browser. Enable notifications in Chrome Site Settings.");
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
        body: "Check your phone's top notification bar!",
      });
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      {/* Live Slide-Down Top Notification Banner (like SMS/System Popup) */}
      {bannerAlert && (
        <div className="fixed top-3 left-3 right-3 z-50 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-md bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 px-4 py-3.5 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shrink-0 font-bold text-base">
              ₹
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold leading-snug">{bannerAlert.title}</div>
              <div className="text-xs text-slate-300 mt-0.5 leading-snug">{bannerAlert.body}</div>
            </div>
            <button
              type="button"
              onClick={() => setBannerAlert(null)}
              className="text-slate-400 hover:text-white p-1 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Enable Prompt Banner (shown until enabled) */}
      {!dismissedPrompt && isIOSNotStandalone && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start justify-between gap-3 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <Bell className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>iPhone Phone Alerts:</strong> First tap <strong>Install App</strong> (Safari Share → Add to Home
              Screen), then open Paybhai from Home Screen to enable top-bar notifications.
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDismissedPrompt(true)}
            className="text-amber-500 hover:text-amber-800 p-0.5 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!dismissedPrompt && !isIOSNotStandalone && supported && permission === "default" && (
        <div className="bg-indigo-600 text-white rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing className="w-5 h-5 shrink-0" />
            <div className="text-xs sm:text-sm">
              <div className="font-semibold">Turn ON Phone Top-Bar Notifications</div>
              <div className="text-indigo-100 text-xs">
                Get instant SMS-style alerts when someone adds an expense or pays you
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleEnableNotifications}
              disabled={enabling}
              className="px-3.5 py-1.5 rounded-lg bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-bold transition disabled:opacity-60"
            >
              {enabling ? "Enabling..." : "Enable Alerts"}
            </button>
            <button
              type="button"
              onClick={() => setDismissedPrompt(true)}
              className="p-1 text-indigo-200 hover:text-white"
              title="Dismiss"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {!dismissedPrompt && !isIOSNotStandalone && permission === "denied" && (
        <div className="bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <BellOff className="w-4 h-4 text-slate-400 shrink-0" />
            <span>
              Phone notifications are blocked. Tap the lock/settings icon in browser address bar →{" "}
              <strong>Allow Notifications</strong>.
            </span>
          </div>
          <button type="button" onClick={() => setDismissedPrompt(true)} className="text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Subtle Active Status + 1-Tap Test Button */}
      {permission === "granted" && (
        <div className="flex items-center justify-between gap-2 bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3.5 py-2 text-xs text-emerald-800">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{statusMsg || "Phone top-bar notifications are ON"}</span>
          </div>
          <button
            type="button"
            onClick={handleTestAlert}
            disabled={testing}
            className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 hover:bg-emerald-100 text-emerald-700 font-semibold text-[11px] transition shrink-0"
          >
            {testing ? "Sending..." : "Test Alert"}
          </button>
        </div>
      )}
    </>
  );
}
