"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";

type Session = {
  id: string; userId: string; username: string; name: string;
  loginAt: string; logoutAt?: string; durationSeconds?: number; userAgent?: string;
};
type StorageInfo = { mode: "neon" | "temporary"; label: string };

export default function AdminPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    async function load() {
      const me = await fetch("/api/auth/me").then((r) => r.json());
      if (!me.user) { router.replace("/login"); return; }
      if (!me.user.isAdmin) { router.replace("/dashboard"); return; }
      const res = await fetch("/api/admin").then((r) => r.json());
      if (res.error) { router.replace("/dashboard"); return; }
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
    if (!confirm("Delete ALL expenses, payments, and notifications? Users will stay intact.")) return;
    setClearing(true);
    try {
      const res = await fetch("/api/admin", { method: "DELETE" });
      if (res.ok) {
        alert("All old expenses and payments cleared!");
        router.push("/dashboard");
      }
    } finally {
      setClearing(false);
    }
  }

  function formatDuration(sec?: number) {
    if (sec === undefined || sec === null) return "Active now";
    if (sec < 60) return `${sec}s`;
    if (sec < 3600) return `${Math.floor(sec / 60)}m ${sec % 60}s`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h}h ${m}m`;
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading admin...</div>;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-3">
          <button onClick={() => router.push("/dashboard")} className="px-3 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-sm">← Back</button>
          <div>
            <h1 className="font-bold text-lg text-slate-800">Admin Settings</h1>
            <p className="text-xs text-slate-500">Krishna only</p>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {storage && (
          <section
            className={`rounded-xl border shadow-sm p-5 ${
              storage.mode === "neon"
                ? "bg-emerald-50 border-emerald-200"
                : "bg-amber-50 border-amber-200"
            }`}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-slate-800 flex items-center gap-2">
                  <span>{storage.mode === "neon" ? "🟢" : "🟡"} Database Status</span>
                </div>
                <div className="text-sm text-slate-600 mt-0.5">{storage.label}</div>
                {storage.mode !== "neon" && (
                  <div className="text-xs text-amber-800 mt-1.5">
                    Add <strong>DATABASE_URL</strong> from Neon in Vercel → Settings → Environment Variables, then Redeploy for 100% permanent storage.
                  </div>
                )}
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                  storage.mode === "neon"
                    ? "bg-emerald-600 text-white"
                    : "bg-amber-200 text-amber-900"
                }`}
              >
                {storage.mode === "neon" ? "PERMANENT" : "TEMPORARY"}
              </span>
            </div>
          </section>
        )}

        <section className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-800">Contribution messages &amp; phone alerts</div>
              <div className="text-sm text-slate-500">When someone adds an expense, participants get a push alert</div>
            </div>
            <button onClick={toggleNotifications} disabled={saving}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${notificationsEnabled ? "bg-indigo-600" : "bg-slate-300"}`}>
              <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${notificationsEnabled ? "translate-x-6" : "translate-x-1"}`} />
            </button>
          </div>
        </section>

        <section className="bg-white rounded-xl border border-red-200 shadow-sm p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-red-700">Reset All Expenses &amp; Payments</div>
              <div className="text-sm text-slate-500">Clears all expenses and payment history (keeps user accounts)</div>
            </div>
            <button
              onClick={handleClearAllData}
              disabled={clearing}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition disabled:opacity-60 whitespace-nowrap"
            >
              {clearing ? "Clearing..." : "Clear All Data"}
            </button>
          </div>
        </section>

        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700">Login history &amp; stay time</div>
          {sessions.length === 0 ? (
            <div className="p-8 text-center text-slate-400">No logins yet</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {sessions.map((s) => (
                <div key={s.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-sm">
                  <div>
                    <span className="font-medium text-slate-800">{s.name}</span>
                    <span className="text-slate-400 ml-2">@{s.username}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-slate-600">{format(new Date(s.loginAt), "d MMM yyyy, h:mm a")}</div>
                    <div className={`font-medium ${s.logoutAt ? "text-slate-500" : "text-emerald-600"}`}>
                      {s.logoutAt ? `Stayed ${formatDuration(s.durationSeconds)}` : "● Active now"}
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
