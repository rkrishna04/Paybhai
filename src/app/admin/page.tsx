"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { LanguageTogglePill, useLanguage } from "@/components/LanguageContext";
import { StampedBadge } from "@/components/VintageArtwork";

type Session = {
  id: string;
  userId: string;
  username: string;
  name: string;
  loginAt: string;
  logoutAt?: string;
  durationSeconds?: number;
  userAgent?: string;
};
type StorageInfo = { mode: "neon" | "temporary"; label: string };

export default function AdminPage() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    async function load() {
      const me = await fetch("/api/auth/me").then((r) => r.json());
      if (!me.user) {
        router.replace("/login");
        return;
      }
      if (!me.user.isAdmin) {
        router.replace("/dashboard");
        return;
      }
      const res = await fetch("/api/admin").then((r) => r.json());
      if (res.error) {
        router.replace("/dashboard");
        return;
      }
      setSessions(res.sessions || []);
      setNotificationsEnabled(res.settings?.notificationsEnabled ?? true);
      setStorage(res.storage || null);
      setLoading(false);
    }
    load();
  }, [router]);

  async function toggleNotifications() {
    setSaving(true);
    const next = !notificationsEnabled;
    await fetch("/api/admin", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationsEnabled: next }),
    });
    setNotificationsEnabled(next);
    setSaving(false);
  }

  async function handleClearAllData() {
    const confirmMsg =
      lang === "gu"
        ? "બધા જૂના ખર્ચ, ચૂકવણીઓ અને નોટિફિકેશન કાઢી નાખવા છે? યુઝર્સ રહેશે."
        : "Delete ALL expenses, payments, and notifications? Users will stay intact.";
    if (!confirm(confirmMsg)) return;
    setClearing(true);
    try {
      const res = await fetch("/api/admin", { method: "DELETE" });
      if (res.ok) {
        router.push("/dashboard");
      }
    } finally {
      setClearing(false);
    }
  }

  function formatDuration(sec?: number) {
    if (sec === undefined || sec === null) return lang === "gu" ? "ચાલુ છે" : "Active now";
    if (sec < 60) return `${sec}s`;
    if (sec < 3600) return `${Math.floor(sec / 60)}m ${sec % 60}s`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h}h ${m}m`;
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-[#5E4B3B] font-serif-editorial">
        {t.loadingLedger}
      </div>
    );
  }

  return (
    <div className="min-h-screen pb-12">
      <header className="bg-[#FAF5EA]/95 backdrop-blur-sm border-b border-[#C7B38E] sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push("/dashboard")}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#C7B38E] bg-[#F3DFB8] hover:bg-[#EAD09F] text-[#2B2118] text-sm font-medium transition"
            >
              {t.backToLedger}
            </button>
            <div>
              <h1 className="font-serif-editorial font-bold text-lg text-[#2B2118]">
                {t.adminSettingsTitle}
              </h1>
              <p className="text-xs text-[#5E4B3B] font-mono-type">{t.adminOnlySub}</p>
            </div>
          </div>
          <LanguageTogglePill />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        {storage && (
          <section
            className={`rounded-2xl border-2 p-5 shadow-sm ${
              storage.mode === "neon"
                ? "bg-[#E6F2EA] border-[#A8CFB5]"
                : "bg-[#FEF3C7] border-[#D99B26]"
            }`}
          >
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="font-serif-editorial font-bold text-[#2B2118]">
                  {lang === "gu" ? "ડેટાબેઝ સ્થિતિ" : "Database Status"}
                </div>
                <div className="text-sm text-[#5E4B3B] mt-0.5">{storage.label}</div>
                {storage.mode !== "neon" && (
                  <div className="text-xs text-[#854D0E] mt-1.5">
                    Add <strong>DATABASE_URL</strong> from Neon in Vercel → Settings → Environment Variables for permanent storage.
                  </div>
                )}
              </div>
              <StampedBadge tone={storage.mode === "neon" ? "settled" : "pending"}>
                {storage.mode === "neon" ? "PERMANENT" : "TEMPORARY"}
              </StampedBadge>
            </div>
          </section>
        )}

        <section className="ledger-card rounded-2xl p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-[#2B2118]">
                {lang === "gu"
                  ? "ગ્રુપ નોટિફિકેશન અને ફોન એલર્ટ"
                  : "Contribution messages & phone alerts"}
              </div>
              <div className="text-sm text-[#5E4B3B]">
                {lang === "gu"
                  ? "જ્યારે કોઈ ખર્ચ કે ચૂકવણી ઉમેરે ત્યારે બધાને ફોનમાં મેસેજ જશે"
                  : "When someone adds an expense or marks paid, participants get a push alert"}
              </div>
            </div>
            <button
              onClick={toggleNotifications}
              disabled={saving}
              aria-label="Toggle notifications"
              className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition ${
                notificationsEnabled
                  ? "bg-[#1F4E5F] border-[#163B48]"
                  : "bg-[#D5C6AB] border-[#B6A382]"
              }`}
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-[#FAF5EA] shadow transition ${
                  notificationsEnabled ? "translate-x-7" : "translate-x-1"
                }`}
              />
            </button>
          </div>
        </section>

        <section className="ledger-card rounded-2xl border-[#E7B9B0] bg-[#FBEAE6]/60 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-[#9A2A1D]">
                {lang === "gu"
                  ? "બધા જૂના ખર્ચ અને ચૂકવણી સાફ કરો"
                  : "Reset All Expenses & Payments"}
              </div>
              <div className="text-sm text-[#5E4B3B]">
                {lang === "gu"
                  ? "બધો ખર્ચ અને ચૂકવણીનો ઇતિહાસ સાફ થશે (યુઝર એકાઉન્ટ રહેશે)"
                  : "Clears all expenses and payment history (keeps user accounts)"}
              </div>
            </div>
            <button
              onClick={handleClearAllData}
              disabled={clearing}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B33A2B] hover:bg-[#942D20] text-[#FAF5EA] text-sm font-semibold transition disabled:opacity-60 whitespace-nowrap"
            >
              {clearing
                ? lang === "gu"
                  ? "સાફ થાય છે..."
                  : "Clearing..."
                : lang === "gu"
                ? "બધો ડેટા સાફ કરો"
                : "Clear All Data"}
            </button>
          </div>
        </section>

        <section className="ledger-card ledger-paper rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#D5C6AB] bg-[#F3DFB8]/70 font-serif-editorial font-bold text-[#2B2118]">
            {lang === "gu" ? "લૉગિન ઇતિહાસ અને સમય" : "Login history & stay time"}
          </div>
          {sessions.length === 0 ? (
            <div className="p-8 text-center text-[#5E4B3B]">
              {lang === "gu" ? "હજુ સુધી કોઈ લૉગિન નથી" : "No logins yet"}
            </div>
          ) : (
            <div className="divide-y divide-[#E4D8C1]">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm"
                >
                  <div>
                    <span className="font-semibold text-[#2B2118]">{s.name}</span>
                    <span className="text-[#5E4B3B] font-mono-type text-xs ml-2">@{s.username}</span>
                  </div>
                  <div className="sm:text-right">
                    <div className="text-[#5E4B3B] font-mono-type text-xs">
                      {format(new Date(s.loginAt), "d MMM yyyy, h:mm a")}
                    </div>
                    <div
                      className={`font-semibold text-xs ${
                        s.logoutAt ? "text-[#5E4B3B]" : "text-[#246142]"
                      }`}
                    >
                      {s.logoutAt
                        ? `${lang === "gu" ? "સમય" : "Stayed"} ${formatDuration(s.durationSeconds)}`
                        : `● ${lang === "gu" ? "હાલ એક્ટિવ" : "Active now"}`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
