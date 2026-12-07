"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import InstallAppButton from "@/components/InstallAppButton";

type User = { id: string; name: string; username: string; isAdmin: boolean };
type Expense = { id: string; date: string; description: string; amount: number; paidById: string; participantIds: string[]; createdAt: string };
type Totals = Record<string, { paid: number; share: number; net: number; name: string }>;
type Settlement = { fromId: string; fromName: string; toId: string; toName: string; amount: number };
type Message = { id: string; title: string; body: string; createdAt: string; readBy: string[] };

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ userId: string; name: string; isAdmin: boolean } | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [totals, setTotals] = useState<Totals>({});
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [showMessages, setShowMessages] = useState(false);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidById, setPaidById] = useState("");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const me = await fetch("/api/auth/me").then((r) => r.json());
      if (!me.user) { router.replace("/login"); return; }
      setUser(me.user);
      const [expRes, msgRes] = await Promise.all([
        fetch("/api/expenses").then((r) => r.json()),
        fetch("/api/messages").then((r) => r.json()),
      ]);
      setExpenses(expRes.expenses || []);
      setUsers(expRes.users || []);
      setTotals(expRes.totals || {});
      setSettlements(expRes.settlements || []);
      setMessages(msgRes.messages || []);
      if (!paidById && me.user) setPaidById(me.user.userId);
    } catch { router.replace("/login"); }
    finally { setLoading(false); }
  }, [router, paidById]);

  useEffect(() => { load(); }, [load]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  function toggleParticipant(id: string) {
    setParticipantIds((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  }

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!participantIds.length) { alert("Select at least one person who will share this cost"); return; }
    setSaving(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, description, amount: Number(amount), paidById, participantIds }),
      });
      if (res.ok) {
        setShowAdd(false); setDescription(""); setAmount(""); setParticipantIds([]);
        await load();
      } else {
        const d = await res.json(); alert(d.error || "Failed");
      }
    } finally { setSaving(false); }
  }

  const unreadCount = messages.filter((m) => user && !m.readBy.includes(user.userId)).length;

  async function openMessages() {
    setShowMessages(true);
    for (const m of messages) {
      if (user && !m.readBy.includes(user.userId)) {
        await fetch("/api/messages", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messageId: m.id }) });
      }
    }
    await load();
  }

  function getName(id: string) { return users.find((u) => u.id === id)?.name || id; }

  const byDate: Record<string, Expense[]> = {};
  for (const e of expenses) { if (!byDate[e.date]) byDate[e.date] = []; byDate[e.date].push(e); }
  const sortedDates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));

  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
  const myNet = user && totals[user.userId] ? totals[user.userId].net : 0;

  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading...</div>;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="font-bold text-lg text-slate-800">Paybhai</h1>
            <p className="text-xs text-slate-500">Hi, {user?.name}{user?.isAdmin && <span className="ml-1 text-indigo-600 font-medium">(Admin)</span>}</p>
          </div>
          <div className="flex items-center gap-2">
            <InstallAppButton variant="header" />
            <button onClick={openMessages} className="relative px-3 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-sm">
              🔔 {unreadCount > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">{unreadCount}</span>}
            </button>
            {user?.isAdmin && <button onClick={() => router.push("/admin")} className="px-3 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-sm">Admin</button>}
            <button onClick={handleLogout} className="px-3 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-sm">Logout</button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        {/* Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="text-slate-500 text-sm mb-1">Total spent</div>
            <div className="text-2xl font-bold">₹{totalSpent.toLocaleString("en-IN")}</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="text-slate-500 text-sm mb-1">People</div>
            <div className="text-2xl font-bold">{users.length}</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
            <div className="text-slate-500 text-sm mb-1">Your net</div>
            <div className={`text-2xl font-bold ${myNet >= 0 ? "text-emerald-600" : "text-red-600"}`}>
              {myNet === 0 ? "Settled ✓" : `₹${Math.abs(myNet).toLocaleString("en-IN")} ${myNet > 0 ? "to receive" : "to pay"}`}
            </div>
          </div>
        </div>

        {/* SMART SETTLEMENTS - Who pays whom */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700 bg-indigo-50">
            💸 Who should pay whom (Final settlement)
          </div>
          {settlements.length === 0 ? (
            <div className="p-6 text-center text-emerald-600 font-medium">
              ✓ All settled! No one needs to pay anyone.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {settlements.map((s, idx) => (
                <div key={idx} className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-800">{s.fromName}</span>
                    <span className="text-slate-400">→</span>
                    <span className="font-semibold text-slate-800">{s.toName}</span>
                  </div>
                  <div className="font-bold text-indigo-600 text-lg whitespace-nowrap">
                    ₹{s.amount.toLocaleString("en-IN")}
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="px-4 py-2 bg-slate-50 text-xs text-slate-500 border-t border-slate-100">
            After these payments everything becomes zero. No extra calculation needed.
          </div>
        </section>

        {/* Net balances per person */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700">Person-wise balance</div>
          <div className="divide-y divide-slate-100">
            {Object.entries(totals)
              .sort((a, b) => b[1].net - a[1].net)
              .map(([id, t]) => (
                <div key={id} className="px-4 py-3 flex items-center justify-between text-sm">
                  <div>
                    <span className="font-medium text-slate-800">{t.name}</span>
                    <span className="text-slate-400 ml-2 text-xs">paid ₹{t.paid} · share ₹{t.share}</span>
                  </div>
                  <div className={`font-semibold ${t.net > 0.5 ? "text-emerald-600" : t.net < -0.5 ? "text-red-600" : "text-slate-400"}`}>
                    {t.net > 0.5 ? `+₹${t.net} (to receive)` : t.net < -0.5 ? `−₹${Math.abs(t.net)} (to pay)` : "Settled"}
                  </div>
                </div>
              ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button onClick={() => setShowAdd(true)} className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium shadow-sm">
            + Add Expense
          </button>
        </div>

        {/* Expenses list */}
        <section className="space-y-4">
          <h2 className="font-semibold text-slate-700">All Expenses</h2>
          {sortedDates.length === 0 && <div className="text-center text-slate-400 py-10">No expenses yet</div>}
          {sortedDates.map((d) => (
            <div key={d} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 font-medium text-slate-600 text-sm">
                {format(new Date(d + "T12:00:00"), "EEE, d MMM yyyy")}
              </div>
              <div className="divide-y divide-slate-100">
                {byDate[d].map((e) => (
                  <div key={e.id} className="px-4 py-3 flex items-start justify-between gap-3">
                    <div>
                      <div className="font-medium text-slate-800">{e.description}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Paid by <span className="text-indigo-600 font-medium">{getName(e.paidById)}</span>
                        {" · "}Shared by: {e.participantIds.map((id) => getName(id)).join(", ")}
                        <span className="text-slate-400"> (₹{(e.amount / e.participantIds.length).toFixed(0)} each)</span>
                      </div>
                    </div>
                    <div className="font-bold text-slate-800 whitespace-nowrap">₹{e.amount.toLocaleString("en-IN")}</div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      </main>

      {/* Add Expense Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-lg">Add Expense</h3>
              <button onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-600 text-xl">×</button>
            </div>
            <form onSubmit={handleAddExpense} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Cab / Train / Riksha" className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Amount (₹)</label>
                <input type="number" min="1" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none" required />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Who paid?</label>
                <select value={paidById} onChange={(e) => setPaidById(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none" required>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Who will share this cost? (select all who sat / used)</label>
                <div className="grid grid-cols-2 gap-2">
                  {users.map((u) => (
                    <label key={u.id} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer ${participantIds.includes(u.id) ? "border-indigo-500 bg-indigo-50" : "border-slate-200"}`}>
                      <input type="checkbox" checked={participantIds.includes(u.id)} onChange={() => toggleParticipant(u.id)} />
                      <span className="text-sm">{u.name}</span>
                    </label>
                  ))}
                </div>
              </div>
              <button type="submit" disabled={saving} className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-60">
                {saving ? "Saving..." : "Add Expense"}
              </button>
            </form>
          </div>
        </div>
      )}

      {showMessages && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-lg">Notifications</h3>
              <button onClick={() => setShowMessages(false)} className="text-slate-400 hover:text-slate-600 text-xl">×</button>
            </div>
            <div className="overflow-y-auto flex-1 p-4 space-y-3">
              {messages.length === 0 && <div className="text-center text-slate-400 py-8">No messages</div>}
              {messages.map((m) => (
                <div key={m.id} className="bg-slate-50 rounded-xl p-3 border border-slate-100">
                  <div className="font-medium text-slate-800 text-sm">{m.title}</div>
                  <div className="text-sm text-slate-600 mt-1">{m.body}</div>
                  <div className="text-xs text-slate-400 mt-2">{format(new Date(m.createdAt), "d MMM, h:mm a")}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
