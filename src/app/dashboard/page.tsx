"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Pencil, Trash2, CheckCircle2, Plus, ArrowRight, IndianRupee, X } from "lucide-react";
import InstallAppButton from "@/components/InstallAppButton";

type User = { id: string; name: string; username: string; isAdmin: boolean };
type Expense = {
  id: string;
  date: string;
  description: string;
  amount: number;
  paidById: string;
  participantIds: string[];
  createdAt: string;
};
type Payment = {
  id: string;
  date: string;
  fromId: string;
  toId: string;
  amount: number;
  note?: string;
  createdAt: string;
};
type Totals = Record<
  string,
  { paid: number; share: number; sent: number; received: number; net: number; name: string }
>;
type Settlement = { fromId: string; fromName: string; toId: string; toName: string; amount: number };
type Message = { id: string; title: string; body: string; createdAt: string; readBy: string[] };

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ userId: string; name: string; isAdmin: boolean } | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [totals, setTotals] = useState<Totals>({});
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);

  // Add / Edit Expense modal state
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidById, setPaidById] = useState("");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [savingExpense, setSavingExpense] = useState(false);

  // Record Payment (Mark Paid) modal state
  const [showPayModal, setShowPayModal] = useState(false);
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payFromId, setPayFromId] = useState("");
  const [payToId, setPayToId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);

  // Delete confirmation modal state
  const [confirmDelete, setConfirmDelete] = useState<{
    type: "expense" | "payment";
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Notifications modal
  const [showMessages, setShowMessages] = useState(false);

  const load = useCallback(async () => {
    try {
      const me = await fetch("/api/auth/me").then((r) => r.json());
      if (!me.user) {
        router.replace("/login");
        return;
      }
      setUser(me.user);
      const [expRes, msgRes] = await Promise.all([
        fetch("/api/expenses").then((r) => r.json()),
        fetch("/api/messages").then((r) => r.json()),
      ]);
      setExpenses(expRes.expenses || []);
      setPayments(expRes.payments || []);
      setUsers(expRes.users || []);
      setTotals(expRes.totals || {});
      setSettlements(expRes.settlements || []);
      setMessages(msgRes.messages || []);
    } catch {
      router.replace("/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  function openAddExpense() {
    setEditingExpenseId(null);
    setDate(new Date().toISOString().slice(0, 10));
    setDescription("");
    setAmount("");
    setPaidById(user?.userId || users[0]?.id || "");
    setParticipantIds([]);
    setShowExpenseModal(true);
  }

  function openEditExpense(exp: Expense) {
    setEditingExpenseId(exp.id);
    setDate(exp.date);
    setDescription(exp.description);
    setAmount(String(exp.amount));
    setPaidById(exp.paidById);
    setParticipantIds([...exp.participantIds]);
    setShowExpenseModal(true);
  }

  function toggleParticipant(id: string) {
    setParticipantIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    if (!participantIds.length) {
      alert("Select at least one person who will share this cost");
      return;
    }
    setSavingExpense(true);
    try {
      const url = editingExpenseId ? `/api/expenses/${editingExpenseId}` : "/api/expenses";
      const method = editingExpenseId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date,
          description,
          amount: Number(amount),
          paidById,
          participantIds,
        }),
      });
      if (res.ok) {
        setShowExpenseModal(false);
        setEditingExpenseId(null);
        await load();
      } else {
        const d = await res.json();
        alert(d.error || "Failed to save expense");
      }
    } finally {
      setSavingExpense(false);
    }
  }

  function openMarkPaid(fromId?: string, toId?: string, amt?: number) {
    const defaultFrom = fromId || users.find((u) => u.id !== user?.userId)?.id || users[0]?.id || "";
    const defaultTo = toId || user?.userId || users[0]?.id || "";
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayFromId(defaultFrom);
    setPayToId(defaultTo);
    setPayAmount(amt ? String(amt) : "");
    setPayNote("UPI / Cash");
    setShowPayModal(true);
  }

  async function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    if (payFromId === payToId) {
      alert("Payer and receiver cannot be the same person");
      return;
    }
    setSavingPayment(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          date: payDate,
          fromId: payFromId,
          toId: payToId,
          amount: Number(payAmount),
          note: payNote,
        }),
      });
      if (res.ok) {
        setShowPayModal(false);
        await load();
      } else {
        const d = await res.json();
        alert(d.error || "Failed to record payment");
      }
    } finally {
      setSavingPayment(false);
    }
  }

  async function executeDelete() {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      const url =
        confirmDelete.type === "expense"
          ? `/api/expenses/${confirmDelete.id}`
          : `/api/payments/${confirmDelete.id}`;
      const res = await fetch(url, { method: "DELETE" });
      if (res.ok) {
        setConfirmDelete(null);
        await load();
      } else {
        const d = await res.json();
        alert(d.error || "Delete failed");
      }
    } finally {
      setDeleting(false);
    }
  }

  const unreadCount = messages.filter((m) => user && !m.readBy.includes(user.userId)).length;

  async function openMessages() {
    setShowMessages(true);
    for (const m of messages) {
      if (user && !m.readBy.includes(user.userId)) {
        await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messageId: m.id }),
        });
      }
    }
    await load();
  }

  function getName(id: string) {
    return users.find((u) => u.id === id)?.name || id;
  }

  const byDate: Record<string, Expense[]> = {};
  for (const e of expenses) {
    if (!byDate[e.date]) byDate[e.date] = [];
    byDate[e.date].push(e);
  }
  const sortedDates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));

  const totalSpent = expenses.reduce((s, e) => s + e.amount, 0);
  const myNet = user && totals[user.userId] ? totals[user.userId].net : 0;

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-10">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <h1 className="font-bold text-lg text-slate-800">Paybhai</h1>
            <p className="text-xs text-slate-500">
              Hi, {user?.name}
              {user?.isAdmin && <span className="ml-1 text-indigo-600 font-medium">(Admin)</span>}
            </p>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end">
            <InstallAppButton variant="header" />
            <button
              onClick={openMessages}
              className="relative px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-sm"
              title="Notifications"
            >
              🔔
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 text-white text-[10px] rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            {user?.isAdmin && (
              <button
                onClick={() => router.push("/admin")}
                className="px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-sm"
              >
                Admin
              </button>
            )}
            <button
              onClick={handleLogout}
              className="px-2.5 py-1.5 rounded-lg hover:bg-slate-100 text-slate-600 text-sm"
            >
              Logout
            </button>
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
            <div
              className={`text-2xl font-bold ${
                myNet > 0.5 ? "text-emerald-600" : myNet < -0.5 ? "text-red-600" : "text-emerald-600"
              }`}
            >
              {Math.abs(myNet) <= 0.5
                ? "Settled ✓"
                : `₹${Math.abs(myNet).toLocaleString("en-IN")} ${myNet > 0 ? "to receive" : "to pay"}`}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={() => openMarkPaid()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-medium shadow-sm text-sm transition"
          >
            <IndianRupee className="w-4 h-4" />
            <span>Record Payment</span>
          </button>
          <button
            onClick={openAddExpense}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-medium shadow-sm text-sm transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add Expense</span>
          </button>
        </div>

        {/* SMART SETTLEMENTS - Who pays whom + 1-Tap Mark Paid */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700 bg-indigo-50 flex items-center justify-between">
            <span>💸 Who should pay whom (Pending settlement)</span>
          </div>
          {settlements.length === 0 ? (
            <div className="p-6 text-center text-emerald-600 font-medium">
              ✓ All settled! No one needs to pay anyone.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {settlements.map((s, idx) => (
                <div key={idx} className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-800">{s.fromName}</span>
                    <ArrowRight className="w-4 h-4 text-slate-400" />
                    <span className="font-semibold text-slate-800">{s.toName}</span>
                  </div>
                  <div className="flex items-center gap-3 ml-auto">
                    <div className="font-bold text-indigo-600 text-lg whitespace-nowrap">
                      ₹{s.amount.toLocaleString("en-IN")}
                    </div>
                    <button
                      onClick={() => openMarkPaid(s.fromId, s.toId, s.amount)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark Paid</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="px-4 py-2 bg-slate-50 text-xs text-slate-500 border-t border-slate-100">
            When someone pays you, click <strong>Mark Paid</strong> to clear their balance automatically.
          </div>
        </section>

        {/* SETTLED PAYMENTS HISTORY */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700 bg-emerald-50 flex items-center justify-between">
            <span>✅ Paid / Settled History ({payments.length})</span>
          </div>
          {payments.length === 0 ? (
            <div className="p-5 text-center text-slate-400 text-sm">
              No payments recorded yet. Click &quot;Mark Paid&quot; when someone settles up.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {payments.map((p) => (
                <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-semibold">
                        PAID ✓
                      </span>
                      <span className="font-semibold text-slate-800">{getName(p.fromId)}</span>
                      <span className="text-slate-400">paid</span>
                      <span className="font-semibold text-slate-800">{getName(p.toId)}</span>
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {format(new Date(p.date + "T12:00:00"), "d MMM yyyy")}
                      {p.note && <span className="text-slate-400"> · {p.note}</span>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-bold text-emerald-600">₹{p.amount.toLocaleString("en-IN")}</span>
                    <button
                      onClick={() =>
                        setConfirmDelete({
                          type: "payment",
                          id: p.id,
                          label: `payment of ₹${p.amount} (${getName(p.fromId)} → ${getName(p.toId)})`,
                        })
                      }
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      title="Delete / Undo payment"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Net balances per person */}
        <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700">Person-wise balance</div>
          <div className="divide-y divide-slate-100">
            {Object.entries(totals)
              .sort((a, b) => b[1].net - a[1].net)
              .map(([id, t]) => (
                <div key={id} className="px-4 py-3 flex items-center justify-between gap-2 text-sm">
                  <div>
                    <div className="font-medium text-slate-800">{t.name}</div>
                    <div className="text-slate-400 text-xs mt-0.5">
                      paid ₹{t.paid} · share ₹{t.share}
                      {t.sent > 0 && <span className="text-emerald-600"> · settled paid ₹{t.sent}</span>}
                      {t.received > 0 && <span className="text-indigo-600"> · received ₹{t.received}</span>}
                    </div>
                  </div>
                  <div
                    className={`font-semibold text-right whitespace-nowrap ${
                      t.net > 0.5 ? "text-emerald-600" : t.net < -0.5 ? "text-red-600" : "text-slate-400"
                    }`}
                  >
                    {t.net > 0.5
                      ? `+₹${t.net} (to receive)`
                      : t.net < -0.5
                      ? `−₹${Math.abs(t.net)} (to pay)`
                      : "Settled ✓"}
                  </div>
                </div>
              ))}
          </div>
        </section>

        {/* Expenses list with Edit & Delete (Full CRUD) */}
        <section className="space-y-4">
          <h2 className="font-semibold text-slate-700">All Expenses ({expenses.length})</h2>
          {sortedDates.length === 0 && <div className="text-center text-slate-400 py-10">No expenses yet</div>}
          {sortedDates.map((d) => (
            <div key={d} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-100 font-medium text-slate-600 text-sm">
                {format(new Date(d + "T12:00:00"), "EEE, d MMM yyyy")}
              </div>
              <div className="divide-y divide-slate-100">
                {byDate[d].map((e) => (
                  <div key={e.id} className="px-4 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium text-slate-800">{e.description}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Paid by <span className="text-indigo-600 font-medium">{getName(e.paidById)}</span>
                        {" · "}Shared by: {e.participantIds.map((id) => getName(id)).join(", ")}
                        <span className="text-slate-400">
                          {" "}
                          (₹{(e.amount / e.participantIds.length).toFixed(0)} each)
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="font-bold text-slate-800 whitespace-nowrap mr-1">
                        ₹{e.amount.toLocaleString("en-IN")}
                      </div>
                      <button
                        onClick={() => openEditExpense(e)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition"
                        title="Edit expense"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() =>
                          setConfirmDelete({
                            type: "expense",
                            id: e.id,
                            label: `"${e.description}" (₹${e.amount})`,
                          })
                        }
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                        title="Delete expense"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      </main>

      {/* Add / Edit Expense Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-lg">
                {editingExpenseId ? "Edit Expense" : "Add Expense"}
              </h3>
              <button
                onClick={() => setShowExpenseModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveExpense} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Cab / Train / Riksha"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-indigo-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Who paid?</label>
                <select
                  value={paidById}
                  onChange={(e) => setPaidById(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-indigo-500"
                  required
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-slate-700">
                    Who will share this cost?
                  </label>
                  <div className="flex gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setParticipantIds(users.map((u) => u.id))}
                      className="text-indigo-600 hover:underline"
                    >
                      Select all
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      type="button"
                      onClick={() => setParticipantIds([])}
                      className="text-slate-500 hover:underline"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {users.map((u) => (
                    <label
                      key={u.id}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer ${
                        participantIds.includes(u.id) ? "border-indigo-500 bg-indigo-50" : "border-slate-200"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={participantIds.includes(u.id)}
                        onChange={() => toggleParticipant(u.id)}
                      />
                      <span className="text-sm">{u.name}</span>
                    </label>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                disabled={savingExpense}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-60"
              >
                {savingExpense ? "Saving..." : editingExpenseId ? "Update Expense" : "Add Expense"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment (Mark Paid) Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-lg text-slate-800">Record Payment (Mark Paid)</h3>
              <button onClick={() => setShowPayModal(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSavePayment} className="p-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Who paid? (Sender)</label>
                <select
                  value={payFromId}
                  onChange={(e) => setPayFromId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-emerald-500"
                  required
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Paid to whom? (Receiver)</label>
                <select
                  value={payToId}
                  onChange={(e) => setPayToId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-emerald-500"
                  required
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Amount (₹)</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="e.g. 200"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-emerald-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Note (optional)</label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="e.g. GPay / Cash / PhonePe"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="submit"
                disabled={savingPayment}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-60"
              >
                {savingPayment ? "Recording..." : "✓ Confirm Payment Received"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6 space-y-4">
            <h3 className="font-semibold text-lg text-slate-800">
              Delete {confirmDelete.type === "expense" ? "Expense" : "Payment"}?
            </h3>
            <p className="text-sm text-slate-600">
              Are you sure you want to delete <strong>{confirmDelete.label}</strong>? Balances will recalculate
              immediately.
            </p>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="flex-1 py-2 rounded-xl border border-slate-200 text-slate-700 font-medium hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={executeDelete}
                disabled={deleting}
                className="flex-1 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications Modal */}
      {showMessages && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl max-h-[80vh] overflow-hidden flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-lg">Notifications</h3>
              <button onClick={() => setShowMessages(false)} className="text-slate-400 hover:text-slate-600 p-1">
                <X className="w-5 h-5" />
              </button>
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
