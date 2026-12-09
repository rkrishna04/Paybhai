"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Eye, EyeOff, KeyRound, Trash2, UserPlus, Users } from "lucide-react";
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
type Member = { id: string; username: string; name: string; isAdmin: boolean };

export default function AdminPage() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [members, setMembers] = useState<Member[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);

  // Add person form
  const [newName, setNewName] = useState("");
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [addingMember, setAddingMember] = useState(false);

  // Password reset & remove state
  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [resetPwd, setResetPwd] = useState("");
  const [savingReset, setSavingReset] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  // Feedback message
  const [memberMsg, setMemberMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    async function load() {
      const [meRes, adminRes] = await Promise.all([
        fetch("/api/auth/me", { cache: "no-store" }),
        fetch("/api/admin", { cache: "no-store" }),
      ]);
      const me = await meRes.json().catch(() => ({}));
      if (!me.user) {
        router.replace("/login");
        return;
      }
      if (!me.user.isAdmin) {
        router.replace("/dashboard");
        return;
      }
      setCurrentUserId(me.user.userId);
      const res = await adminRes.json().catch(() => ({}));
      if (res.error) {
        router.replace("/dashboard");
        return;
      }
      setMembers(res.users || []);
      setSessions(res.sessions || []);
      setNotificationsEnabled(res.settings?.notificationsEnabled ?? true);
      setStorage(res.storage || null);
      setLoading(false);
    }
    load();
  }, [router]);

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    setMemberMsg(null);
    setAddingMember(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          username: newUsername.trim().toLowerCase(),
          password: newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMemberMsg({ type: "err", text: data.error || t.actionFailedErr });
        return;
      }
      setMembers(data.users || []);
      setMemberMsg({ type: "ok", text: t.memberAddedMsg(data.user?.name || newName.trim()) });
      setNewName("");
      setNewUsername("");
      setNewPassword("");
    } catch {
      setMemberMsg({ type: "err", text: t.networkError });
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(m: Member) {
    if (!confirm(t.removePersonConfirm(m.name, m.username))) return;
    setMemberMsg(null);
    setRemovingId(m.id);
    try {
      const res = await fetch(`/api/admin/users?id=${encodeURIComponent(m.id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMemberMsg({ type: "err", text: data.error || t.actionFailedErr });
        return;
      }
      setMembers(data.users || []);
      setMemberMsg({ type: "ok", text: t.memberRemovedMsg(m.name) });
    } catch {
      setMemberMsg({ type: "err", text: t.networkError });
    } finally {
      setRemovingId(null);
    }
  }

  async function handleSaveResetPassword(m: Member) {
    if (resetPwd.length < 4) return;
    setMemberMsg(null);
    setSavingReset(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: m.id, password: resetPwd }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMemberMsg({ type: "err", text: data.error || t.actionFailedErr });
        return;
      }
      setResetTargetId(null);
      setResetPwd("");
      setMemberMsg({ type: "ok", text: t.passwordUpdatedMsg(m.name) });
    } catch {
      setMemberMsg({ type: "err", text: t.networkError });
    } finally {
      setSavingReset(false);
    }
  }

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
              type="button"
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

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* MANAGE MEMBERS: ADD PERSON WITH PASSWORD / RESET PASSWORD / REMOVE */}
        <section className="ledger-card ledger-paper rounded-2xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#D5C6AB] bg-[#F3DFB8] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-serif-editorial font-bold text-[#2B2118]">
              <Users className="w-5 h-5 text-[#1F4E5F]" />
              <span>
                {t.manageMembersTitle} ({members.length})
              </span>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {memberMsg && (
              <div
                role="alert"
                className={`rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium ${
                  memberMsg.type === "ok"
                    ? "bg-[#E6F2EA] border-[#A8CFB5] text-[#1F5436]"
                    : "bg-[#FBEAE6] border-[#E7B9B0] text-[#9A2A1D]"
                }`}
              >
                {memberMsg.text}
              </div>
            )}

            <form
              onSubmit={handleAddMember}
              className="rounded-xl border border-[#D5C6AB] bg-[#FFFDF8] p-4 space-y-3"
            >
              <div className="flex items-center gap-2 font-serif-editorial font-bold text-sm text-[#2B2118]">
                <UserPlus className="w-4 h-4 text-[#1F4E5F]" />
                <span>{t.addPersonTitle}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="add-name" className="block text-xs font-semibold text-[#5E4B3B] mb-1">
                    {t.personNameLabel}
                  </label>
                  <input
                    id="add-name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={t.personNamePlaceholder}
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FAF5EA] text-sm text-[#2B2118] outline-none focus:border-[#1F4E5F]"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="add-username" className="block text-xs font-semibold text-[#5E4B3B] mb-1">
                    {t.personUsernameLabel}
                  </label>
                  <input
                    id="add-username"
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder={t.personUsernamePlaceholder}
                    autoCapitalize="none"
                    className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FAF5EA] font-mono-type text-sm text-[#2B2118] outline-none focus:border-[#1F4E5F]"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="add-password" className="block text-xs font-semibold text-[#5E4B3B] mb-1">
                    {t.personPasswordLabel}
                  </label>
                  <div className="relative">
                    <input
                      id="add-password"
                      type={showNewPassword ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={t.personPasswordPlaceholder}
                      minLength={4}
                      className="w-full min-h-[42px] pl-3 pr-10 py-2 rounded-xl border border-[#C7B38E] bg-[#FAF5EA] text-sm text-[#2B2118] outline-none focus:border-[#1F4E5F]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label="Toggle password visibility"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#5E4B3B] hover:text-[#2B2118]"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={addingMember}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1F4E5F] hover:bg-[#163B48] text-[#FAF5EA] text-xs sm:text-sm font-semibold transition disabled:opacity-60"
                >
                  {addingMember ? t.addingPersonBtn : t.addPersonBtn}
                </button>
              </div>
            </form>

            <div className="divide-y divide-[#E4D8C1] rounded-xl border border-[#D5C6AB] bg-[#FFFDF8] overflow-hidden">
              {members.map((m) => {
                const isSelf = m.id === currentUserId;
                const isResetting = resetTargetId === m.id;
                return (
                  <div key={m.id} className="px-4 py-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-sm text-[#2B2118]">{m.name}</span>
                          <StampedBadge tone={m.isAdmin ? "settled" : "neutral"}>
                            {m.isAdmin ? t.adminTag : "MEMBER"}
                          </StampedBadge>
                        </div>
                        <div className="font-mono-type text-xs text-[#5E4B3B] mt-0.5">
                          @{m.username}
                        </div>
                      </div>

                      {!isSelf && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setResetTargetId(isResetting ? null : m.id);
                              setResetPwd("");
                            }}
                            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C7B38E] bg-[#FAF5EA] hover:bg-[#F3DFB8] text-[#2B2118] text-xs font-semibold"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>{t.resetPasswordBtn}</span>
                          </button>
                          <button
                            type="button"
                            disabled={removingId === m.id}
                            onClick={() => handleRemoveMember(m)}
                            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7B9B0] bg-[#FBEAE6] hover:bg-[#F7D7D0] text-[#9A2A1D] text-xs font-semibold disabled:opacity-60"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{removingId === m.id ? t.removingPersonBtn : t.removePersonBtn}</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {isResetting && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={resetPwd}
                          onChange={(e) => setResetPwd(e.target.value)}
                          placeholder={t.newPasswordPlaceholder}
                          minLength={4}
                          className="flex-1 min-w-[160px] min-h-[38px] px-3 py-1.5 rounded-lg border border-[#C7B38E] bg-[#FAF5EA] text-xs text-[#2B2118] outline-none focus:border-[#1F4E5F]"
                        />
                        <button
                          type="button"
                          disabled={savingReset || resetPwd.length < 4}
                          onClick={() => handleSaveResetPassword(m)}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#246142] text-[#FAF5EA] text-xs font-semibold disabled:opacity-50"
                        >
                          {t.savePasswordBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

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
              type="button"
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
              type="button"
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
