"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Pencil,
  Trash2,
  CheckCircle2,
  Plus,
  ArrowRight,
  IndianRupee,
  X,
  ArrowUpRight,
  ArrowDownLeft,
  ShieldCheck,
  User as UserIcon,
  Calculator,
} from "lucide-react";
import InstallAppButton from "@/components/InstallAppButton";
import NotificationManager from "@/components/NotificationManager";

type User = { id: string; name: string; isAdmin: boolean };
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
type BreakdownItem = {
  type: "expense" | "payment";
  id: string;
  date: string;
  description: string;
  totalAmount: number;
  shareAmount: number;
  direction: "you_owe_them" | "they_owe_you" | "you_paid_them" | "they_paid_you";
  paidByName?: string;
  participantCount?: number;
};
type PairwiseEntry = {
  otherUserId: string;
  otherUserName: string;
  amount: number;
  theyOweTotal: number;
  youOweTotal: number;
  youPaidTotal: number;
  theyPaidTotal: number;
  formulaText: string;
  breakdown: BreakdownItem[];
};
type PersonalLedger = {
  summary: {
    myPaid: number;
    myShare: number;
    mySent: number;
    myReceived: number;
    totalToPay: number;
    totalToReceive: number;
    net: number;
  };
  toPay: PairwiseEntry[];
  toReceive: PairwiseEntry[];
  settledWith: PairwiseEntry[];
  expenses: Expense[];
  payments: Payment[];
};
type GroupSettlement = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
  breakdown: {
    type: "expense" | "payment";
    id: string;
    date: string;
    description: string;
    amount: number;
    effect: "increases_debt" | "reduces_debt";
  }[];
};
type AdminOverview = {
  expenses: Expense[];
  payments: Payment[];
  totals: Record<
    string,
    { paid: number; share: number; sent: number; received: number; net: number; name: string }
  >;
  settlements: GroupSettlement[];
};
type Message = { id: string; title: string; body: string; createdAt: string; readBy: string[] };

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<{ userId: string; name: string; isAdmin: boolean } | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [myLedger, setMyLedger] = useState<PersonalLedger | null>(null);
  const [adminOverview, setAdminOverview] = useState<AdminOverview | null>(null);
  const [activeTab, setActiveTab] = useState<"personal" | "admin">("personal");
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

  // Record Payment modal state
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
      setUsers(expRes.users || []);
      setMyLedger(expRes.myLedger || null);
      setAdminOverview(expRes.adminOverview || null);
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
    setParticipantIds(user?.userId ? [user.userId] : []);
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
    if (user && id === user.userId) return `${user.name} (You)`;
    return users.find((u) => u.id === id)?.name || id;
  }

  function getPlainName(id: string) {
    return users.find((u) => u.id === id)?.name || id;
  }

  function formatDateSafe(d: string) {
    try {
      return format(new Date(d + "T12:00:00"), "d MMM yyyy");
    } catch {
      return d;
    }
  }

  function groupByDate(list: Expense[]) {
    const map: Record<string, Expense[]> = {};
    for (const e of list) {
      if (!map[e.date]) map[e.date] = [];
      map[e.date].push(e);
    }
    const dates = Object.keys(map).sort((a, b) => b.localeCompare(a));
    return { map, dates };
  }

  if (loading || !myLedger) {
    return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading...</div>;
  }

  const myGrouped = groupByDate(myLedger.expenses);
  const adminGrouped = adminOverview ? groupByDate(adminOverview.expenses) : null;
  const adminTotalSpent = adminOverview
    ? adminOverview.expenses.reduce((s, e) => s + e.amount, 0)
    : 0;

  const numericAmount = Number(amount) || 0;
  const perHeadPreview =
    numericAmount > 0 && participantIds.length > 0
      ? Math.round((numericAmount / participantIds.length) * 100) / 100
      : 0;

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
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
                Settings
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

      <main className="max-w-4xl mx-auto px-4 py-5 space-y-5">
        {/* Phone Top-Bar Push Notification Manager */}
        <NotificationManager userId={user?.userId} onRefresh={load} />

        {/* Admin View Switcher (ONLY visible to Admin; regular users NEVER see group tab) */}
        {user?.isAdmin && adminOverview && (
          <div className="bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab("personal")}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === "personal"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <UserIcon className="w-4 h-4" />
              <span>My Personal Hisab</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("admin")}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === "admin"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>All Group (Admin)</span>
            </button>
          </div>
        )}

        {/* Action Buttons (Available to ALL users so everyone can add expenses they paid for) */}
        <div className="flex flex-wrap items-center justify-end gap-2.5">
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

        {/* ===================== PERSONAL VIEW (DEFAULT & ONLY VIEW FOR USERS) ===================== */}
        {activeTab === "personal" && (
          <>
            {/* Personal Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-white rounded-xl border border-red-100 p-4 shadow-sm">
                <div className="text-slate-500 text-xs font-medium uppercase tracking-wide mb-1">
                  You Need to Pay
                </div>
                <div className="text-2xl font-bold text-red-600">
                  ₹{myLedger.summary.totalToPay.toLocaleString("en-IN")}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {myLedger.toPay.length === 0
                    ? "Nothing pending"
                    : `To ${myLedger.toPay.length} ${myLedger.toPay.length === 1 ? "person" : "people"}`}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-emerald-100 p-4 shadow-sm">
                <div className="text-slate-500 text-xs font-medium uppercase tracking-wide mb-1">
                  You Will Receive
                </div>
                <div className="text-2xl font-bold text-emerald-600">
                  ₹{myLedger.summary.totalToReceive.toLocaleString("en-IN")}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  {myLedger.toReceive.length === 0
                    ? "Nothing pending"
                    : `From ${myLedger.toReceive.length} ${
                        myLedger.toReceive.length === 1 ? "person" : "people"
                      }`}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="text-slate-500 text-xs font-medium uppercase tracking-wide mb-1">
                  Your Net Status
                </div>
                <div
                  className={`text-2xl font-bold ${
                    myLedger.summary.net > 0.5
                      ? "text-emerald-600"
                      : myLedger.summary.net < -0.5
                      ? "text-red-600"
                      : "text-emerald-600"
                  }`}
                >
                  {Math.abs(myLedger.summary.net) <= 0.5
                    ? "All Settled ✓"
                    : `₹${Math.abs(myLedger.summary.net).toLocaleString("en-IN")} ${
                        myLedger.summary.net > 0 ? "receive" : "pay"
                      }`}
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Your paid ₹{myLedger.summary.myPaid} · Your share ₹{myLedger.summary.myShare}
                </div>
              </div>
            </div>

            {/* 1. YOU NEED TO PAY (WITH EXACT +/- CALCULATION & REASON) */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-red-100 bg-red-50/70 flex items-center gap-2 font-semibold text-red-800">
                <ArrowUpRight className="w-4 h-4" />
                <span>You Need to Pay ({myLedger.toPay.length})</span>
              </div>

              {myLedger.toPay.length === 0 ? (
                <div className="p-6 text-center text-emerald-600 text-sm font-medium">
                  ✓ You don&apos;t need to pay anyone right now.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {myLedger.toPay.map((item) => (
                    <div key={item.otherUserId} className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-500">Pay to</div>
                          <div className="text-base font-bold text-slate-800">{item.otherUserName}</div>
                        </div>
                        <div className="flex items-center gap-3 ml-auto">
                          <div className="text-xl font-bold text-red-600">
                            ₹{item.amount.toLocaleString("en-IN")}
                          </div>
                          <button
                            onClick={() => openMarkPaid(user?.userId, item.otherUserId, item.amount)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Paid</span>
                          </button>
                        </div>
                      </div>

                      {/* Exact Reason & +/- Breakdown */}
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                          For what (+/- Hisab)
                        </div>
                        {item.breakdown.map((b, idx) => (
                          <div
                            key={`${b.id}-${idx}`}
                            className="flex items-start justify-between gap-2 text-xs py-1 border-b last:border-b-0 border-slate-200/60"
                          >
                            <div>
                              <span className="font-medium text-slate-800">{b.description}</span>
                              <span className="text-slate-400"> · {formatDateSafe(b.date)}</span>
                              {b.type === "expense" && b.participantCount && (
                                <div className="text-[11px] text-slate-500">
                                  Total ₹{b.totalAmount} ÷ {b.participantCount} people (Paid by {b.paidByName})
                                </div>
                              )}
                            </div>
                            <div
                              className={`font-semibold whitespace-nowrap ${
                                b.direction === "you_owe_them" || b.direction === "they_paid_you"
                                  ? "text-red-600"
                                  : "text-emerald-600"
                              }`}
                            >
                              {b.direction === "you_owe_them" && `+₹${b.shareAmount} (your share)`}
                              {b.direction === "they_owe_you" && `−₹${b.shareAmount} (adjusted)`}
                              {b.direction === "you_paid_them" && `−₹${b.shareAmount} (paid)`}
                              {b.direction === "they_paid_you" && `+₹${b.shareAmount} (received)`}
                            </div>
                          </div>
                        ))}
                        <div className="mt-2 pt-2 border-t border-slate-200 flex items-center gap-1.5 text-xs font-semibold text-red-700">
                          <Calculator className="w-3.5 h-3.5 shrink-0" />
                          <span>{item.formulaText}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 2. YOU WILL RECEIVE (WITH EXACT +/- CALCULATION & REASON) */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-emerald-100 bg-emerald-50/70 flex items-center gap-2 font-semibold text-emerald-800">
                <ArrowDownLeft className="w-4 h-4" />
                <span>You Will Receive ({myLedger.toReceive.length})</span>
              </div>

              {myLedger.toReceive.length === 0 ? (
                <div className="p-6 text-center text-slate-400 text-sm">
                  No pending amount to receive from anyone.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {myLedger.toReceive.map((item) => (
                    <div key={item.otherUserId} className="p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="text-xs text-slate-500">Receive from</div>
                          <div className="text-base font-bold text-slate-800">{item.otherUserName}</div>
                        </div>
                        <div className="flex items-center gap-3 ml-auto">
                          <div className="text-xl font-bold text-emerald-600">
                            +₹{item.amount.toLocaleString("en-IN")}
                          </div>
                          <button
                            onClick={() => openMarkPaid(item.otherUserId, user?.userId, item.amount)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Received</span>
                          </button>
                        </div>
                      </div>

                      {/* Exact Reason & +/- Breakdown */}
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1">
                          For what (+/- Hisab)
                        </div>
                        {item.breakdown.map((b, idx) => (
                          <div
                            key={`${b.id}-${idx}`}
                            className="flex items-start justify-between gap-2 text-xs py-1 border-b last:border-b-0 border-slate-200/60"
                          >
                            <div>
                              <span className="font-medium text-slate-800">{b.description}</span>
                              <span className="text-slate-400"> · {formatDateSafe(b.date)}</span>
                              {b.type === "expense" && b.participantCount && (
                                <div className="text-[11px] text-slate-500">
                                  Total ₹{b.totalAmount} ÷ {b.participantCount} people (Paid by {b.paidByName})
                                </div>
                              )}
                            </div>
                            <div
                              className={`font-semibold whitespace-nowrap ${
                                b.direction === "they_owe_you" || b.direction === "you_paid_them"
                                  ? "text-emerald-600"
                                  : "text-red-600"
                              }`}
                            >
                              {b.direction === "they_owe_you" && `+₹${b.shareAmount} (their share)`}
                              {b.direction === "you_owe_them" && `−₹${b.shareAmount} (adjusted)`}
                              {b.direction === "they_paid_you" && `−₹${b.shareAmount} (received)`}
                              {b.direction === "you_paid_them" && `+₹${b.shareAmount} (sent)`}
                            </div>
                          </div>
                        ))}
                        <div className="mt-2 pt-2 border-t border-slate-200 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <Calculator className="w-3.5 h-3.5 shrink-0" />
                          <span>{item.formulaText}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 2B. SETTLED / AUTO-ADJUSTED TO ₹0 */}
            {myLedger.settledWith && myLedger.settledWith.length > 0 && (
              <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 font-semibold text-slate-700 text-sm">
                  🤝 Settled to ₹0 ({myLedger.settledWith.length})
                </div>
                <div className="divide-y divide-slate-100">
                  {myLedger.settledWith.map((item) => (
                    <div key={item.otherUserId} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-semibold text-slate-800 text-sm">{item.otherUserName}</div>
                        <div className="text-slate-500 mt-0.5">{item.formulaText}</div>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-semibold whitespace-nowrap">
                        Settled ₹0 ✓
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* 3. YOUR PAID / SETTLED HISTORY */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700 bg-slate-50">
                ✅ Your Paid / Received History ({myLedger.payments.length})
              </div>
              {myLedger.payments.length === 0 ? (
                <div className="p-5 text-center text-slate-400 text-sm">No settled payments yet.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {myLedger.payments.map((p) => {
                    const isSender = p.fromId === user?.userId;
                    return (
                      <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-semibold">
                              {isSender ? "YOU PAID ✓" : "RECEIVED ✓"}
                            </span>
                            <span className="font-semibold text-slate-800">
                              {isSender
                                ? `Paid to ${getPlainName(p.toId)}`
                                : `Received from ${getPlainName(p.fromId)}`}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">
                            {formatDateSafe(p.date)}
                            {p.note && <span className="text-slate-400"> · {p.note}</span>}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-bold text-emerald-600">
                            ₹{p.amount.toLocaleString("en-IN")}
                          </span>
                          <button
                            onClick={() =>
                              setConfirmDelete({
                                type: "payment",
                                id: p.id,
                                label: `payment of ₹${p.amount} (${getPlainName(p.fromId)} → ${getPlainName(p.toId)})`,
                              })
                            }
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                            title="Delete / Undo payment"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* 4. YOUR EXPENSES ONLY */}
            <section className="space-y-3">
              <h2 className="font-semibold text-slate-700">
                🧾 Your Expenses ({myLedger.expenses.length})
              </h2>
              {myGrouped.dates.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 text-sm">
                  No expenses involving you yet. Click <strong>+ Add Expense</strong> to add one.
                </div>
              ) : (
                myGrouped.dates.map((d) => (
                  <div key={d} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 font-medium text-slate-600 text-xs">
                      {format(new Date(d + "T12:00:00"), "EEE, d MMM yyyy")}
                    </div>
                    <div className="divide-y divide-slate-100">
                      {myGrouped.map[d].map((e) => {
                        const iPaid = e.paidById === user?.userId;
                        const iParticipated = user ? e.participantIds.includes(user.userId) : false;
                        const share = e.participantIds.length ? e.amount / e.participantIds.length : 0;
                        const canModify = Boolean(user?.isAdmin || iPaid);
                        return (
                          <div key={e.id} className="px-4 py-3 flex items-start justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-slate-800">{e.description}</div>
                              <div className="text-xs text-slate-500 mt-0.5">
                                {iPaid ? (
                                  <span className="text-emerald-700 font-medium">You paid ₹{e.amount}</span>
                                ) : (
                                  <span>
                                    Paid by <strong className="text-indigo-600">{getPlainName(e.paidById)}</strong> (₹
                                    {e.amount})
                                  </span>
                                )}
                                {" · "}
                                {iParticipated ? (
                                  <span>
                                    Your share: <strong>₹{share.toFixed(2)}</strong> ({e.participantIds.length} people:{" "}
                                    {e.participantIds.map(getPlainName).join(", ")})
                                  </span>
                                ) : (
                                  <span>Paid for {e.participantIds.map(getPlainName).join(", ")}</span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <div className="font-bold text-slate-800 whitespace-nowrap mr-1 text-sm">
                                ₹{e.amount.toLocaleString("en-IN")}
                              </div>
                              {canModify && (
                                <>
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
                                </>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </section>
          </>
        )}

        {/* ===================== ADMIN ALL-GROUP VIEW (ONLY FOR ADMIN) ===================== */}
        {activeTab === "admin" && user?.isAdmin && adminOverview && adminGrouped && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="text-slate-500 text-xs font-medium uppercase">Total Group Spent</div>
                <div className="text-2xl font-bold text-slate-800 mt-1">
                  ₹{adminTotalSpent.toLocaleString("en-IN")}
                </div>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="text-slate-500 text-xs font-medium uppercase">Total Expenses</div>
                <div className="text-2xl font-bold text-slate-800 mt-1">{adminOverview.expenses.length}</div>
              </div>
              <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="text-slate-500 text-xs font-medium uppercase">Pending Settlements</div>
                <div className="text-2xl font-bold text-indigo-600 mt-1">{adminOverview.settlements.length}</div>
              </div>
            </div>

            {/* All Pending Pairwise Settlements */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700 bg-indigo-50">
                💸 All Pending Settlements (Person-to-Person)
              </div>
              {adminOverview.settlements.length === 0 ? (
                <div className="p-6 text-center text-emerald-600 font-medium text-sm">
                  ✓ Everyone is settled!
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {adminOverview.settlements.map((s, idx) => (
                    <div key={idx} className="p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 font-semibold text-slate-800">
                          <span>{s.fromName}</span>
                          <ArrowRight className="w-4 h-4 text-slate-400" />
                          <span>{s.toName}</span>
                        </div>
                        <div className="flex items-center gap-3 ml-auto">
                          <div className="font-bold text-indigo-600 text-lg">
                            ₹{s.amount.toLocaleString("en-IN")}
                          </div>
                          <button
                            onClick={() => openMarkPaid(s.fromId, s.toId, s.amount)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Mark Paid</span>
                          </button>
                        </div>
                      </div>
                      <div className="bg-slate-50 rounded-lg p-2.5 text-xs space-y-1">
                        {s.breakdown.map((b, i) => (
                          <div key={`${b.id}-${i}`} className="flex justify-between gap-2 text-slate-600">
                            <span>
                              {formatDateSafe(b.date)} · {b.description}
                            </span>
                            <span
                              className={`font-medium whitespace-nowrap ${
                                b.effect === "increases_debt" ? "text-red-600" : "text-emerald-600"
                              }`}
                            >
                              {b.effect === "increases_debt" ? `+₹${b.amount}` : `−₹${b.amount}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* All Members Summary */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700">
                👥 All Members Summary (Admin Only)
              </div>
              <div className="divide-y divide-slate-100">
                {Object.entries(adminOverview.totals)
                  .sort((a, b) => b[1].net - a[1].net)
                  .map(([id, t]) => (
                    <div key={id} className="px-4 py-3 flex items-center justify-between gap-2 text-sm">
                      <div>
                        <div className="font-medium text-slate-800">{t.name}</div>
                        <div className="text-xs text-slate-400">
                          paid ₹{t.paid} · share ₹{t.share}
                          {t.sent > 0 && ` · settled paid ₹${t.sent}`}
                          {t.received > 0 && ` · received ₹${t.received}`}
                        </div>
                      </div>
                      <div
                        className={`font-semibold whitespace-nowrap ${
                          t.net > 0.5 ? "text-emerald-600" : t.net < -0.5 ? "text-red-600" : "text-slate-400"
                        }`}
                      >
                        {t.net > 0.5
                          ? `+₹${t.net} (receive)`
                          : t.net < -0.5
                          ? `−₹${Math.abs(t.net)} (pay)`
                          : "Settled ✓"}
                      </div>
                    </div>
                  ))}
              </div>
            </section>

            {/* All Group Payments */}
            <section className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 font-semibold text-slate-700 bg-emerald-50">
                ✅ All Group Payments ({adminOverview.payments.length})
              </div>
              {adminOverview.payments.length === 0 ? (
                <div className="p-5 text-center text-slate-400 text-sm">No payments recorded yet.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {adminOverview.payments.map((p) => (
                    <div key={p.id} className="px-4 py-3 flex items-center justify-between gap-3 text-sm">
                      <div>
                        <div className="font-medium text-slate-800">
                          {getPlainName(p.fromId)} → {getPlainName(p.toId)}
                        </div>
                        <div className="text-xs text-slate-400">
                          {formatDateSafe(p.date)}
                          {p.note ? ` · ${p.note}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-emerald-600">₹{p.amount.toLocaleString("en-IN")}</span>
                        <button
                          onClick={() =>
                            setConfirmDelete({
                              type: "payment",
                              id: p.id,
                              label: `payment ₹${p.amount} (${getPlainName(p.fromId)} → ${getPlainName(p.toId)})`,
                            })
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* All Group Expenses */}
            <section className="space-y-3">
              <h2 className="font-semibold text-slate-700">
                All Group Expenses ({adminOverview.expenses.length})
              </h2>
              {adminGrouped.dates.length === 0 ? (
                <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 text-sm">
                  No expenses entered yet. Click <strong>+ Add Expense</strong> to start entering new data.
                </div>
              ) : (
                adminGrouped.dates.map((d) => (
                  <div key={d} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                    <div className="px-4 py-2 bg-slate-50 border-b border-slate-100 font-medium text-slate-600 text-xs">
                      {format(new Date(d + "T12:00:00"), "EEE, d MMM yyyy")}
                    </div>
                    <div className="divide-y divide-slate-100">
                      {adminGrouped.map[d].map((e) => (
                        <div key={e.id} className="px-4 py-3 flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="font-medium text-slate-800">{e.description}</div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              Paid by <strong className="text-indigo-600">{getPlainName(e.paidById)}</strong>
                              {" · "}Shared by: {e.participantIds.map(getPlainName).join(", ")}
                              <span className="text-slate-400">
                                {" "}
                                (₹{(e.amount / e.participantIds.length).toFixed(2)} each)
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <div className="font-bold text-slate-800 mr-1 text-sm">
                              ₹{e.amount.toLocaleString("en-IN")}
                            </div>
                            <button
                              onClick={() => openEditExpense(e)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                              title="Edit"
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
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </section>
          </>
        )}
      </main>

      {/* Add / Edit Expense Modal (with Live Split Preview) */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-lg">{editingExpenseId ? "Edit Expense" : "Add Expense"}</h3>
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
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Description (Sanu / For what?)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Train BRC → GDA / Riksha / Tea / Lunch"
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
                  placeholder="e.g. 130"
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
                      {getName(u.id)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-slate-700">Who was with you / shared this?</label>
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

              {/* Live Split Calculation Preview */}
              {perHeadPreview > 0 && (
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 text-xs text-indigo-900 space-y-1">
                  <div className="font-semibold">
                    Live Split: ₹{numericAmount} ÷ {participantIds.length}{" "}
                    {participantIds.length === 1 ? "person" : "people"} = ₹{perHeadPreview} each
                  </div>
                  <div className="text-indigo-700">
                    {participantIds.filter((id) => id !== paidById).length > 0 ? (
                      <>
                        {participantIds
                          .filter((id) => id !== paidById)
                          .map((id) => getPlainName(id))
                          .join(", ")}{" "}
                        will owe ₹{perHeadPreview} each to <strong>{getPlainName(paidById)}</strong> (auto +/- with
                        previous hisab).
                      </>
                    ) : (
                      <>Self expense (no one else owes anything).</>
                    )}
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={savingExpense}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold disabled:opacity-60"
              >
                {savingExpense ? "Saving..." : editingExpenseId ? "Update Expense" : "Save Expense & Notify"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {showPayModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-semibold text-lg text-slate-800">Record Payment</h3>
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
                      {getName(u.id)}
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
                      {getName(u.id)}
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
                {savingPayment ? "Recording..." : "✓ Confirm Payment & Notify"}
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
              {messages.length === 0 && <div className="text-center text-slate-400 py-8">No messages yet</div>}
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
