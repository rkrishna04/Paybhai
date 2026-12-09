"use client";
import React, { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Pencil,
  Trash2,
  CheckCircle2,
  Plus,
  ArrowRight,
  IndianRupee,
  ArrowUpRight,
  ArrowDownLeft,
  ShieldCheck,
  User as UserIcon,
  Calculator,
  Clock,
  AlertTriangle,
  Bell,
  Search,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  ReceiptText,
  FileCheck2,
  RefreshCw,
  XCircle,
  Users,
} from "lucide-react";
import InstallAppButton from "@/components/InstallAppButton";
import NotificationManager from "@/components/NotificationManager";
import {
  LanguageChoiceModal,
  LanguageTogglePill,
  triggerPostLoginLanguageCheck,
  useLanguage,
} from "@/components/LanguageContext";
import {
  PaperclipAccent,
  StampedBadge,
  VintageCoinSVG,
  VintageReceiptSVG,
} from "@/components/VintageArtwork";
import {
  ExpenseModal,
  PaymentModal,
  DeleteConfirmModal,
  MessagesModal,
} from "@/components/LedgerModals";
import {
  AdminOverview,
  Expense,
  Message,
  PairwiseEntry,
  PersonalLedger,
  User,
} from "@/lib/ledger-helpers";
import { formatFormulaText, formatINR } from "@/lib/i18n";

type FolderTab = "overview" | "expenses" | "bills";

export default function DashboardPage() {
  const router = useRouter();
  const { t, lang, openPopup } = useLanguage();

  const [user, setUser] = useState<{ userId: string; name: string; isAdmin: boolean } | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [myLedger, setMyLedger] = useState<PersonalLedger | null>(null);
  const [adminOverview, setAdminOverview] = useState<AdminOverview | null>(null);
  const [activeView, setActiveView] = useState<"personal" | "admin">("personal");
  const [folderTab, setFolderTab] = useState<FolderTab>("overview");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");

  // Expandable +/- Hisab breakdowns per otherUserId
  const [expandedHisab, setExpandedHisab] = useState<Record<string, boolean>>({});

  // Expenses filter & search
  const [expenseFilter, setExpenseFilter] = useState<"all" | "paid" | "shared">("all");
  const [expenseSearch, setExpenseSearch] = useState("");

  // Add / Edit Expense modal state
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidById, setPaidById] = useState("");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [savingExpense, setSavingExpense] = useState(false);
  const [expenseModalError, setExpenseModalError] = useState("");

  // Record Payment modal state
  const [showPayModal, setShowPayModal] = useState(false);
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payFromId, setPayFromId] = useState("");
  const [payToId, setPayToId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payNote, setPayNote] = useState("");
  const [payIdempotencyKey, setPayIdempotencyKey] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);
  const [payModalError, setPayModalError] = useState("");

  // In-flight verification / cancel action lock per payment id
  const [busyPaymentId, setBusyPaymentId] = useState<string | null>(null);
  const [retryingRejectedId, setRetryingRejectedId] = useState<string | null>(null);

  // Delete confirmation modal state
  const [confirmDelete, setConfirmDelete] = useState<{
    type: "expense" | "payment";
    id: string;
    label: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Notifications modal
  const [showMessages, setShowMessages] = useState(false);

  const langPromptCheckedRef = useRef(false);

  const applyBundle = useCallback(
    (data: {
      user?: { userId: string; name: string; isAdmin: boolean };
      users?: User[];
      myLedger?: PersonalLedger | null;
      adminOverview?: AdminOverview | null;
      messages?: Message[];
    }) => {
      if (data.user) setUser(data.user);
      if (data.users) setUsers(data.users);
      if (data.myLedger !== undefined) setMyLedger(data.myLedger);
      if (data.adminOverview !== undefined) setAdminOverview(data.adminOverview);
      if (data.messages) setMessages(data.messages);
    },
    []
  );

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const expFetch = await fetch("/api/expenses", { cache: "no-store" });
      if (expFetch.status === 401) {
        router.replace("/login");
        return;
      }
      if (!expFetch.ok) {
        throw new Error("Failed to load ledger");
      }
      const expRes = await expFetch.json();
      if (!expRes.user) {
        router.replace("/login");
        return;
      }

      applyBundle(expRes);

      if (!langPromptCheckedRef.current) {
        langPromptCheckedRef.current = true;
        if (triggerPostLoginLanguageCheck()) {
          openPopup();
        }
      }
    } catch {
      setLoadError(t.networkError);
    } finally {
      setLoading(false);
    }
  }, [router, openPopup, applyBundle, t.networkError]);

  useEffect(() => {
    load();
  }, [load]);

  // Auto-sync when returning to the app/tab on phone, or periodically while waiting on verification
  const hasPendingVerification = Boolean(
    myLedger && (myLedger.pendingSent.length > 0 || myLedger.pendingToConfirm.length > 0)
  );
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        load();
      }
    };
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);

    let timer: ReturnType<typeof setInterval> | null = null;
    if (hasPendingVerification) {
      timer = setInterval(() => {
        if (document.visibilityState === "visible") load();
      }, 15000);
    }
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
      if (timer) clearInterval(timer);
    };
  }, [load, hasPendingVerification]);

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
    setExpenseModalError("");
    setShowExpenseModal(true);
  }

  function openEditExpense(exp: Expense) {
    setEditingExpenseId(exp.id);
    setDate(exp.date);
    setDescription(exp.description);
    setAmount(String(exp.amount));
    setPaidById(exp.paidById);
    setParticipantIds([...exp.participantIds]);
    setExpenseModalError("");
    setShowExpenseModal(true);
  }

  async function handleSaveExpense(e: React.FormEvent) {
    e.preventDefault();
    setExpenseModalError("");
    if (!participantIds.length) {
      setExpenseModalError(t.selectOnePersonErr);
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
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setShowExpenseModal(false);
        setEditingExpenseId(null);
        applyBundle(d);
      } else {
        setExpenseModalError(d.error || t.actionFailedErr);
      }
    } catch {
      setExpenseModalError(t.networkError);
    } finally {
      setSavingExpense(false);
    }
  }

  function openMarkPaid(fromId?: string, toId?: string, amt?: number, clearRejectedId?: string) {
    const defaultFrom = fromId || user?.userId || users[0]?.id || "";
    const defaultTo =
      toId || users.find((u) => u.id !== defaultFrom)?.id || users[0]?.id || "";
    setPayDate(new Date().toISOString().slice(0, 10));
    setPayFromId(defaultFrom);
    setPayToId(defaultTo);
    setPayAmount(amt ? String(amt) : "");
    setPayNote("UPI / GPay");
    setPayIdempotencyKey(
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `pay-${Date.now()}-${Math.random().toString(36).slice(2)}`
    );
    setRetryingRejectedId(clearRejectedId || null);
    setPayModalError("");
    setShowPayModal(true);
  }

  async function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    setPayModalError("");
    if (payFromId === payToId) {
      setPayModalError(t.samePersonErr);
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
          idempotencyKey: payIdempotencyKey,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setShowPayModal(false);
        if (retryingRejectedId) {
          const delRes = await fetch(`/api/payments/${retryingRejectedId}`, { method: "DELETE" }).catch(
            () => null
          );
          if (delRes?.ok) {
            const delData = await delRes.json().catch(() => null);
            if (delData) applyBundle(delData);
          } else {
            applyBundle(d);
          }
          setRetryingRejectedId(null);
        } else {
          applyBundle(d);
        }
      } else {
        setPayModalError(d.error || t.actionFailedErr);
      }
    } catch {
      setPayModalError(t.networkError);
    } finally {
      setSavingPayment(false);
    }
  }

  async function handleVerifyPayment(paymentId: string, action: "confirm" | "reject") {
    setActionError("");
    setBusyPaymentId(paymentId);
    try {
      const res = await fetch(`/api/payments/${paymentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(d.error || t.actionFailedErr);
        await load();
      } else {
        applyBundle(d);
      }
    } catch {
      setActionError(t.networkError);
    } finally {
      setBusyPaymentId(null);
    }
  }

  async function handleCancelOrDismissPayment(paymentId: string) {
    setActionError("");
    setBusyPaymentId(paymentId);
    try {
      const res = await fetch(`/api/payments/${paymentId}`, { method: "DELETE" });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(d.error || t.actionFailedErr);
        await load();
      } else {
        applyBundle(d);
      }
    } catch {
      setActionError(t.networkError);
    } finally {
      setBusyPaymentId(null);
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
      const d = await res.json().catch(() => ({}));
      if (res.ok) {
        setConfirmDelete(null);
        applyBundle(d);
      } else {
        setActionError(d.error || t.actionFailedErr);
        setConfirmDelete(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  const unreadCount = messages.filter((m) => user && !m.readBy.includes(user.userId)).length;

  async function openMessages() {
    setShowMessages(true);
    if (unreadCount > 0 && user) {
      setMessages((prev) =>
        prev.map((m) =>
          m.readBy.includes(user.userId) ? m : { ...m, readBy: [...m.readBy, user.userId] }
        )
      );
      await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      }).catch(() => {});
    }
  }

  function getPlainName(id: string) {
    const found = users.find((u) => u.id === id);
    if (found) return found.name;
    return lang === "gu" ? "હટાવેલ સભ્ય" : "Removed member";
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

  function toggleHisabRow(key: string) {
    setExpandedHisab((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function handleTabKeyDown(e: React.KeyboardEvent, idx: number) {
    const order: FolderTab[] = ["overview", "expenses", "bills"];
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setFolderTab(order[(idx + 1) % order.length]);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setFolderTab(order[(idx - 1 + order.length) % order.length]);
    }
  }

  // Loading Skeleton (no layout jump)
  if (loading) {
    return (
      <div className="min-h-screen px-4 py-8 max-w-4xl mx-auto space-y-5">
        <div className="h-14 rounded-xl bg-[#FAF5EA] border border-[#D5C6AB] animate-pulse" />
        <div className="grid grid-cols-3 gap-2 max-w-sm">
          <div className="h-11 rounded-t-xl bg-[#F3DFB8]" />
          <div className="h-11 rounded-t-xl bg-[#F4D5C6]" />
          <div className="h-11 rounded-t-xl bg-[#D4E1E8]" />
        </div>
        <div className="ledger-card ledger-paper rounded-2xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="h-24 rounded-xl bg-[#F3EAD8] animate-pulse" />
            <div className="h-24 rounded-xl bg-[#F3EAD8] animate-pulse" />
            <div className="h-24 rounded-xl bg-[#F3EAD8] animate-pulse" />
          </div>
          <div className="h-36 rounded-xl bg-[#F3EAD8]/70 animate-pulse" />
        </div>
      </div>
    );
  }

  if (loadError && !myLedger) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="ledger-card rounded-2xl p-6 max-w-sm w-full text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-[#B33A2B] mx-auto" />
          <p className="text-sm text-[#2B2118] font-medium">{loadError}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              load();
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1F4E5F] text-[#FAF5EA] font-semibold text-sm"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t.retryBtn}</span>
          </button>
        </div>
      </div>
    );
  }

  if (!myLedger) return null;

  // Filtered expenses for Expenses tab
  const filteredExpenses = myLedger.expenses.filter((exp) => {
    if (expenseFilter === "paid" && exp.paidById !== user?.userId) return false;
    if (expenseFilter === "shared" && (!user || !exp.participantIds.includes(user.userId))) return false;
    if (expenseSearch.trim()) {
      const q = expenseSearch.trim().toLowerCase();
      const payerName = getPlainName(exp.paidById).toLowerCase();
      const parts = exp.participantIds.map(getPlainName).join(" ").toLowerCase();
      if (!exp.description.toLowerCase().includes(q) && !payerName.includes(q) && !parts.includes(q)) {
        return false;
      }
    }
    return true;
  });

  const myGrouped = groupByDate(filteredExpenses);
  const adminGrouped = adminOverview ? groupByDate(adminOverview.expenses) : null;
  const adminTotalSpent = adminOverview
    ? adminOverview.expenses.reduce((s, e) => s + e.amount, 0)
    : 0;

  // Payments grouped for Bills tab
  const pendingBills = myLedger.payments.filter((p) => p.status === "pending");
  const rejectedBills = myLedger.payments.filter((p) => p.status === "rejected");
  const confirmedBills = myLedger.payments.filter((p) => p.status === "confirmed");

  const folderTabs: {
    id: FolderTab;
    label: string;
    icon: React.ReactNode;
    activeClass: string;
    inactiveClass: string;
    badgeCount?: number;
    badgeAmber?: boolean;
  }[] = [
    {
      id: "overview",
      label: t.tabOverview,
      icon: <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
      activeClass: "bg-[#F3DFB8] text-[#2B2118] border-[#C7B38E]",
      inactiveClass: "bg-[#E2CD9F] text-[#5E4B3B] border-[#C7B38E]/80 hover:bg-[#EAD6AC]",
      badgeCount: myLedger.pendingToConfirm.length,
      badgeAmber: true,
    },
    {
      id: "expenses",
      label: t.tabExpenses,
      icon: <ReceiptText className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
      activeClass: "bg-[#F4D5C6] text-[#2B2118] border-[#C7B38E]",
      inactiveClass: "bg-[#E4BFB0] text-[#5E4B3B] border-[#C7B38E]/80 hover:bg-[#ECCAC0]",
      badgeCount: myLedger.expenses.length,
    },
    {
      id: "bills",
      label: t.tabBills,
      icon: <FileCheck2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />,
      activeClass: "bg-[#D4E1E8] text-[#2B2118] border-[#C7B38E]",
      inactiveClass: "bg-[#BDCDD6] text-[#3F515B] border-[#C7B38E]/80 hover:bg-[#C8D7E0]",
      badgeCount: pendingBills.length,
      badgeAmber: pendingBills.length > 0,
    },
  ];

  const activeTabStripBg: Record<FolderTab, string> = {
    overview: "bg-[#F3DFB8]",
    expenses: "bg-[#F4D5C6]",
    bills: "bg-[#D4E1E8]",
  };

  const renderPairwiseBreakdown = (item: PairwiseEntry, kind: "toPay" | "toReceive") => {
    const rowKey = `${kind}-${item.otherUserId}`;
    const defaultOpen = myLedger.toPay.length + myLedger.toReceive.length <= 3;
    const isOpen = expandedHisab[rowKey] ?? defaultOpen;

    return (
      <div className="mt-2.5">
        <button
          type="button"
          onClick={() => toggleHisabRow(rowKey)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5E4B3B] hover:text-[#2B2118] py-1"
        >
          <Calculator className="w-3.5 h-3.5" />
          <span>
            {t.hisabDetailsToggle} ({item.breakdown.length})
          </span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>

        {isOpen && (
          <div className="mt-2 bg-[#FAF5EA] rounded-xl p-3 border border-[#D5C6AB] space-y-1.5">
            <div className="font-mono-type text-[10px] font-bold uppercase tracking-wider text-[#5E4B3B] mb-1">
              {t.forWhatHisab}
            </div>
            {item.breakdown.map((b, idx) => {
              const isPayment = b.type === "payment";
              const descText = isPayment
                ? b.direction === "you_paid_them"
                  ? t.paymentSentDesc
                  : t.paymentReceivedDesc
                : b.description;
              return (
                <div
                  key={`${b.id}-${idx}`}
                  className="flex items-start justify-between gap-2 text-xs py-1.5 border-b last:border-b-0 border-[#E4D8C1]"
                >
                  <div>
                    <span className="font-medium text-[#2B2118]">{descText}</span>
                    <span className="text-[#7A6A55] font-mono-type text-[11px]">
                      {" "}
                      · {formatDateSafe(b.date)}
                    </span>
                    {b.type === "expense" && b.participantCount && (
                      <div className="text-[11px] text-[#5E4B3B] mt-0.5">
                        {t.totalSplitBy(b.totalAmount, b.participantCount, b.paidByName || "")}
                      </div>
                    )}
                  </div>
                  <div
                    className={`font-mono-type font-semibold whitespace-nowrap ${
                      kind === "toPay"
                        ? b.direction === "you_owe_them" || b.direction === "they_paid_you"
                          ? "text-[#9A2A1D]"
                          : "text-[#1F5436]"
                        : b.direction === "they_owe_you" || b.direction === "you_paid_them"
                        ? "text-[#1F5436]"
                        : "text-[#9A2A1D]"
                    }`}
                  >
                    {kind === "toPay" ? (
                      <>
                        {b.direction === "you_owe_them" && t.tagYourShare(b.shareAmount)}
                        {b.direction === "they_owe_you" && t.tagAdjusted(b.shareAmount)}
                        {b.direction === "you_paid_them" && t.tagPaid(b.shareAmount)}
                        {b.direction === "they_paid_you" && t.tagReceivedIn(b.shareAmount)}
                      </>
                    ) : (
                      <>
                        {b.direction === "they_owe_you" && t.tagTheirShare(b.shareAmount)}
                        {b.direction === "you_owe_them" && t.tagAdjusted(b.shareAmount)}
                        {b.direction === "they_paid_you" && t.tagReceivedOut(b.shareAmount)}
                        {b.direction === "you_paid_them" && t.tagSent(b.shareAmount)}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            <div
              className={`mt-2 pt-2 border-t border-dashed border-[#C7B38E] flex items-start gap-1.5 font-mono-type text-xs font-semibold ${
                kind === "toPay" ? "text-[#9A2A1D]" : "text-[#1F5436]"
              }`}
            >
              <Calculator className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                {formatFormulaText(
                  lang,
                  item.otherUserName,
                  item.theyOweTotal,
                  item.youOweTotal,
                  item.youPaidTotal,
                  item.theyPaidTotal,
                  item.amount,
                  kind
                )}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen pb-14">
      {/* Language Popup right on login */}
      <LanguageChoiceModal />

      {/* Top Desk Ledger Bar */}
      <header className="bg-[#FAF5EA]/95 backdrop-blur-sm border-b border-[#C7B38E] sticky top-0 z-30 shadow-[0_2px_8px_rgba(43,33,24,0.06)]">
        <div className="max-w-4xl mx-auto px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl border border-dashed border-[#8E734A] bg-[#F3DFB8] text-[#7A4B12] flex items-center justify-center shrink-0">
              <VintageCoinSVG className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif-editorial font-bold text-base sm:text-lg text-[#2B2118] truncate leading-tight">
                {t.appName}
              </h1>
              <p className="text-xs text-[#5E4B3B] truncate">
                {t.hiPrefix} <strong className="text-[#2B2118]">{user?.name}</strong>
                {user?.isAdmin && (
                  <span className="ml-1.5 font-mono-type text-[10px] px-1.5 py-0.5 rounded bg-[#E7F0F2] text-[#1F4E5F] border border-[#B8CDD4]">
                    {t.adminTag}
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <LanguageTogglePill />
            <InstallAppButton variant="header" />
            <button
              type="button"
              onClick={openMessages}
              aria-label={t.notifications}
              className="relative min-h-[36px] min-w-[36px] px-2.5 py-1.5 rounded-lg border border-[#D5C6AB] bg-[#FFFDF8] hover:bg-[#F3DFB8] text-[#2B2118] flex items-center justify-center transition"
              title={t.notifications}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 bg-[#B33A2B] text-[#FAF5EA] font-mono-type text-[10px] font-bold rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
            {user?.isAdmin && (
              <button
                type="button"
                onClick={() => router.push("/admin")}
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#D5C6AB] bg-[#FFFDF8] hover:bg-[#F3DFB8] text-[#2B2118] text-xs font-medium transition"
              >
                {t.settings}
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#D5C6AB] bg-[#FFFDF8] hover:bg-[#FBEAE6] hover:text-[#9A2A1D] text-[#5E4B3B] text-xs font-medium transition"
            >
              {t.logout}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-3 sm:px-4 pt-4 space-y-4">
        {/* Push Notification Manager */}
        <NotificationManager userId={user?.userId} onRefresh={load} />

        {/* Transient API / Network Error Banner */}
        {(actionError || loadError) && (
          <div
            role="alert"
            className="bg-[#FBEAE6] border border-[#E7B9B0] text-[#9A2A1D] rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs sm:text-sm"
          >
            <span>{actionError || loadError}</span>
            <button
              type="button"
              onClick={() => {
                setActionError("");
                load();
              }}
              className="px-3 py-1.5 rounded-lg bg-[#FFFDF8] border border-[#E7B9B0] font-semibold text-xs hover:bg-[#FBEAE6]"
            >
              {t.retryBtn}
            </button>
          </div>
        )}

        {/* Admin Mode Switcher (Admin only) */}
        {user?.isAdmin && adminOverview && (
          <div className="bg-[#FAF5EA] p-1 rounded-xl border border-[#C7B38E] shadow-sm grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setActiveView("personal")}
              className={`min-h-[40px] flex items-center justify-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeView === "personal"
                  ? "bg-[#1F4E5F] text-[#FAF5EA] shadow-sm"
                  : "text-[#5E4B3B] hover:bg-[#F3EAD8]"
              }`}
            >
              <UserIcon className="w-4 h-4" />
              <span>{t.personalView}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("admin")}
              className={`min-h-[40px] flex items-center justify-center gap-2 py-2 rounded-lg text-xs sm:text-sm font-semibold transition ${
                activeView === "admin"
                  ? "bg-[#1F4E5F] text-[#FAF5EA] shadow-sm"
                  : "text-[#5E4B3B] hover:bg-[#F3EAD8]"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{t.adminView}</span>
            </button>
          </div>
        )}

        {/* Primary & Secondary Action Bar */}
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <div className="hidden sm:flex items-center gap-2 text-xs font-mono-type text-[#5E4B3B]">
            <span>{t.appTagline}</span>
          </div>
          <div className="flex items-center gap-2.5 ml-auto w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => openMarkPaid()}
              className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border-2 border-[#246142] bg-[#FAF5EA] hover:bg-[#E6F2EA] text-[#1F5436] font-semibold text-sm transition shadow-sm"
            >
              <IndianRupee className="w-4 h-4" />
              <span>{t.recordPayment}</span>
            </button>
            <button
              type="button"
              onClick={openAddExpense}
              className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-xl bg-[#1F4E5F] hover:bg-[#163B48] text-[#FAF5EA] font-semibold text-sm transition shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t.addExpense}</span>
            </button>
          </div>
        </div>

        {/* ===================== PERSONAL MANILA FOLDER LEDGER ===================== */}
        {activeView === "personal" && (
          <div className="pt-1">
            {/* Layered Physical Manila Folder Tabs */}
            <div
              role="tablist"
              aria-label="Ledger sections"
              className="grid grid-cols-3 gap-1 sm:gap-2 px-1 sm:px-2 items-end"
            >
              {folderTabs.map((tab, idx) => {
                const isActive = folderTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={isActive}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => setFolderTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`manila-tab min-h-[46px] px-1.5 sm:px-4 py-2.5 border border-b-0 flex items-center justify-center gap-1 sm:gap-2 text-xs sm:text-sm font-semibold ${
                      isActive
                        ? `${tab.activeClass} -mb-[1px] z-20 shadow-[0_-2px_6px_rgba(43,33,24,0.06)]`
                        : `${tab.inactiveClass} translate-y-[2px] z-10 opacity-90`
                    }`}
                  >
                    <span className="shrink-0">{tab.icon}</span>
                    <span className="truncate">{tab.label}</span>
                    {tab.badgeCount !== undefined && tab.badgeCount > 0 && (
                      <span
                        className={`font-mono-type text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none ${
                          tab.badgeAmber
                            ? "bg-[#9A5B00] text-[#FAF5EA]"
                            : "bg-[#2B2118]/10 text-[#2B2118]"
                        }`}
                      >
                        {tab.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Active Folder Folio Body */}
            <div
              role="tabpanel"
              id={`panel-${folderTab}`}
              aria-labelledby={`tab-${folderTab}`}
              className="relative z-10 rounded-b-2xl rounded-tr-2xl border border-[#C7B38E] ledger-paper shadow-[0_10px_28px_rgba(43,33,24,0.1)] overflow-hidden"
            >
              {/* Colored top folder lip matching the active Manila tab */}
              <div
                className={`h-2.5 border-b border-[#C7B38E]/70 ${activeTabStripBg[folderTab]}`}
              />

              <div className="p-4 sm:p-6 space-y-5">
                {/* ---------------- TAB 1: OVERVIEW ---------------- */}
                {folderTab === "overview" && (
                  <>
                    {/* Personal 3-Card Summary Folio */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                      <div className="relative rounded-xl border border-[#E7B9B0] bg-[#FBEAE6]/75 p-4 shadow-sm">
                        <div className="font-mono-type text-[11px] font-bold uppercase tracking-wider text-[#7D2419]">
                          {t.youNeedToPay}
                        </div>
                        <div className="font-mono-type text-2xl font-bold text-[#9A2A1D] mt-1">
                          ₹{formatINR(myLedger.summary.totalToPay)}
                        </div>
                        <div className="text-xs text-[#5E4B3B] mt-1.5 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {myLedger.toPay.length === 0
                              ? t.nothingPending
                              : t.toPeople(myLedger.toPay.length)}
                          </span>
                          {myLedger.summary.pendingOutgoingTotal > 0 && (
                            <StampedBadge tone="pending">
                              {t.awaitingConfirmChip(myLedger.summary.pendingOutgoingTotal)}
                            </StampedBadge>
                          )}
                        </div>
                      </div>

                      <div className="relative rounded-xl border border-[#A8CFB5] bg-[#E6F2EA]/80 p-4 shadow-sm">
                        <div className="font-mono-type text-[11px] font-bold uppercase tracking-wider text-[#1F5436]">
                          {t.youWillReceive}
                        </div>
                        <div className="font-mono-type text-2xl font-bold text-[#1F5436] mt-1">
                          ₹{formatINR(myLedger.summary.totalToReceive)}
                        </div>
                        <div className="text-xs text-[#5E4B3B] mt-1.5 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {myLedger.toReceive.length === 0
                              ? t.nothingPending
                              : t.fromPeople(myLedger.toReceive.length)}
                          </span>
                          {myLedger.summary.pendingIncomingTotal > 0 && (
                            <StampedBadge tone="pending">
                              {t.awaitingConfirmChip(myLedger.summary.pendingIncomingTotal)}
                            </StampedBadge>
                          )}
                        </div>
                      </div>

                      <div className="relative rounded-xl border border-[#D4BD90] bg-[#FFFDF8] p-4 shadow-sm">
                        <div className="pointer-events-none absolute -top-2 right-4 text-[#7A6A55] opacity-75">
                          <PaperclipAccent className="w-4 h-8" />
                        </div>
                        <div className="font-mono-type text-[11px] font-bold uppercase tracking-wider text-[#5E4B3B]">
                          {t.yourNetStatus}
                        </div>
                        <div
                          className={`font-mono-type text-2xl font-bold mt-1 ${
                            myLedger.summary.net > 0.5
                              ? "text-[#1F5436]"
                              : myLedger.summary.net < -0.5
                              ? "text-[#9A2A1D]"
                              : "text-[#1F5436]"
                          }`}
                        >
                          {Math.abs(myLedger.summary.net) <= 0.5
                            ? t.allSettledStamp
                            : `₹${formatINR(Math.abs(myLedger.summary.net))} ${
                                myLedger.summary.net > 0 ? t.receiveLabel : t.payLabel
                              }`}
                        </div>
                        <div className="text-xs font-mono-type text-[#5E4B3B] mt-1.5">
                          {t.yourPaidStat} ₹{formatINR(myLedger.summary.myPaid)} · {t.yourShareStat} ₹
                          {formatINR(myLedger.summary.myShare)}
                        </div>
                      </div>
                    </div>

                    {/* TWO-SIDED VERIFICATION BANNER (WHEN SOMEONE MARKED PAID TO YOU) */}
                    {myLedger.pendingToConfirm.length > 0 && (
                      <section
                        aria-label={t.verifyBannerTitle}
                        className="rounded-2xl border-2 border-[#D99B26] bg-[#FEF3C7] p-4 shadow-sm space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2 flex-wrap">
                          <div className="flex items-start gap-2.5">
                            <Clock className="w-5 h-5 text-[#9A5B00] shrink-0 mt-0.5" />
                            <div>
                              <h2 className="font-serif-editorial font-bold text-base text-[#5E3A00]">
                                {t.verifyBannerTitle} ({myLedger.pendingToConfirm.length})
                              </h2>
                              <p className="text-xs text-[#854D0E]">{t.verifyBannerSub}</p>
                            </div>
                          </div>
                          <StampedBadge tone="pending">{t.waitingBadge}</StampedBadge>
                        </div>

                        <div className="space-y-2.5">
                          {myLedger.pendingToConfirm.map((p) => {
                            const isBusy = busyPaymentId === p.id;
                            return (
                              <div
                                key={p.id}
                                className="rounded-xl border border-[#D99B26]/70 bg-[#FFFDF8] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div>
                                  <div className="font-semibold text-sm text-[#2B2118]">
                                    {t.markedPaidMessage(getPlainName(p.fromId), p.amount)}
                                  </div>
                                  <div className="text-xs font-mono-type text-[#5E4B3B] mt-0.5">
                                    {formatDateSafe(p.date)}
                                    {p.note ? ` · ${p.note}` : ""}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleVerifyPayment(p.id, "confirm")}
                                    className="min-h-[40px] flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#246142] hover:bg-[#1B4B33] text-[#FAF5EA] text-xs font-semibold transition disabled:opacity-60"
                                  >
                                    <CheckCircle2 className="w-4 h-4" />
                                    <span>{isBusy ? t.confirmingBtn : t.confirmReceivedBtn}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleVerifyPayment(p.id, "reject")}
                                    className="min-h-[40px] inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-[#E7B9B0] bg-[#FBEAE6] hover:bg-[#F7D7D0] text-[#9A2A1D] text-xs font-semibold transition disabled:opacity-60"
                                  >
                                    <XCircle className="w-4 h-4" />
                                    <span>{t.notReceivedBtn}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* 1. YOU NEED TO PAY */}
                    <section className="ledger-card rounded-2xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-[#E7B9B0] bg-[#FBEAE6] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-serif-editorial font-bold text-[#7D2419]">
                          <ArrowUpRight className="w-4 h-4" />
                          <span>
                            {t.youNeedToPay} ({myLedger.toPay.length})
                          </span>
                        </div>
                      </div>

                      {myLedger.toPay.length === 0 ? (
                        <div className="p-6 text-center text-[#1F5436] text-sm font-medium bg-[#FFFDF8]">
                          {t.noOneToPay}
                        </div>
                      ) : (
                        <div className="divide-y divide-[#E4D8C1]">
                          {myLedger.toPay.map((item) => {
                            const hasPendingOut = item.pendingOutgoingAmount > 0;
                            const remainingUnclaimed = Math.max(
                              0,
                              Math.round((item.amount - item.pendingOutgoingAmount) * 100) / 100
                            );
                            const outgoingPendingList = item.pendingPayments.filter(
                              (p) => p.fromId === user?.userId
                            );
                            const myRejectedList = item.rejectedPayments.filter(
                              (p) => p.fromId === user?.userId
                            );

                            return (
                              <div
                                key={item.otherUserId}
                                className={`p-4 transition ${
                                  hasPendingOut
                                    ? "bg-[#FEF3C7]/45 border-l-4 border-l-[#D99B26]"
                                    : "bg-[#FFFDF8]"
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs text-[#5E4B3B]">{t.payToLabel}</span>
                                      {hasPendingOut ? (
                                        <StampedBadge tone="pending" icon={<Clock className="w-3 h-3" />}>
                                          {t.waitingBadge}
                                        </StampedBadge>
                                      ) : (
                                        <StampedBadge tone="due">{t.unpaidBadge}</StampedBadge>
                                      )}
                                    </div>
                                    <div className="font-serif-editorial text-lg font-bold text-[#2B2118] mt-0.5">
                                      {item.otherUserName}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-2.5 ml-auto">
                                    <div
                                      className={`font-mono-type text-xl font-bold ${
                                        hasPendingOut ? "text-[#854D0E]" : "text-[#9A2A1D]"
                                      }`}
                                    >
                                      ₹{formatINR(item.amount)}
                                    </div>
                                    {remainingUnclaimed > 0.5 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openMarkPaid(
                                            user?.userId,
                                            item.otherUserId,
                                            remainingUnclaimed
                                          )
                                        }
                                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#246142] hover:bg-[#1B4B33] text-[#FAF5EA] text-xs font-semibold transition shadow-sm"
                                      >
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>
                                          {hasPendingOut
                                            ? t.payRemainingBtn(remainingUnclaimed)
                                            : t.markPaidBtn}
                                        </span>
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Pending Outgoing Status Box (distinct amber color until other person verifies) */}
                                {outgoingPendingList.length > 0 && (
                                  <div className="mt-3 space-y-2">
                                    {outgoingPendingList.map((p) => (
                                      <div
                                        key={p.id}
                                        className="rounded-xl border border-[#D99B26] bg-[#FEF3C7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E3A00]"
                                      >
                                        <div className="flex items-center gap-2">
                                          <Clock className="w-4 h-4 text-[#9A5B00] shrink-0" />
                                          <span className="font-medium">
                                            {t.waitingForOtherBanner(item.otherUserName, p.amount)}
                                          </span>
                                        </div>
                                        <button
                                          type="button"
                                          disabled={busyPaymentId === p.id}
                                          onClick={() => handleCancelOrDismissPayment(p.id)}
                                          className="px-2.5 py-1 rounded-lg border border-[#D99B26] bg-[#FFFDF8] hover:bg-[#FBEAE6] hover:text-[#9A2A1D] text-[#5E3A00] font-semibold text-[11px]"
                                        >
                                          {busyPaymentId === p.id
                                            ? t.cancellingBtn
                                            : t.cancelClaimBtn}
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {/* Rejected Claim Warning Box */}
                                {myRejectedList.length > 0 && (
                                  <div className="mt-3 space-y-2">
                                    {myRejectedList.map((p) => (
                                      <div
                                        key={p.id}
                                        className="rounded-xl border border-[#E4A8B4] bg-[#FCE8EC] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7D1E31]"
                                      >
                                        <span>
                                          {t.rejectedAlertNote(item.otherUserName, p.amount)}
                                        </span>
                                        <div className="flex items-center gap-2">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openMarkPaid(user?.userId, item.otherUserId, p.amount, p.id)
                                            }
                                            className="px-2.5 py-1 rounded-lg bg-[#9A2A1D] text-white font-semibold text-[11px]"
                                          >
                                            {t.retryMarkPaidBtn}
                                          </button>
                                          <button
                                            type="button"
                                            disabled={busyPaymentId === p.id}
                                            onClick={() => handleCancelOrDismissPayment(p.id)}
                                            className="px-2.5 py-1 rounded-lg border border-[#E4A8B4] bg-[#FFFDF8] font-semibold text-[11px]"
                                          >
                                            {t.dismissBtn}
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}

                                {renderPairwiseBreakdown(item, "toPay")}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* 2. YOU WILL RECEIVE */}
                    <section className="ledger-card rounded-2xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-[#A8CFB5] bg-[#E6F2EA] flex items-center gap-2 font-serif-editorial font-bold text-[#1F5436]">
                        <ArrowDownLeft className="w-4 h-4" />
                        <span>
                          {t.youWillReceive} ({myLedger.toReceive.length})
                        </span>
                      </div>

                      {myLedger.toReceive.length === 0 ? (
                        <div className="p-6 text-center text-[#5E4B3B] text-sm bg-[#FFFDF8]">
                          {t.noOneToReceive}
                        </div>
                      ) : (
                        <div className="divide-y divide-[#E4D8C1]">
                          {myLedger.toReceive.map((item) => {
                            const incomingPending = item.pendingPayments.filter(
                              (p) => p.toId === user?.userId
                            );
                            const hasPendingIn = incomingPending.length > 0;

                            return (
                              <div
                                key={item.otherUserId}
                                className={`p-4 transition ${
                                  hasPendingIn
                                    ? "bg-[#FEF3C7]/45 border-l-4 border-l-[#D99B26]"
                                    : "bg-[#FFFDF8]"
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs text-[#5E4B3B]">
                                        {t.receiveFromLabel}
                                      </span>
                                      {hasPendingIn && (
                                        <StampedBadge tone="pending" icon={<Clock className="w-3 h-3" />}>
                                          {t.waitingBadge}
                                        </StampedBadge>
                                      )}
                                    </div>
                                    <div className="font-serif-editorial text-lg font-bold text-[#2B2118] mt-0.5">
                                      {item.otherUserName}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-2.5 ml-auto">
                                    <div className="font-mono-type text-xl font-bold text-[#1F5436]">
                                      +₹{formatINR(item.amount)}
                                    </div>
                                    {!hasPendingIn && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          openMarkPaid(item.otherUserId, user?.userId, item.amount)
                                        }
                                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#A8CFB5] bg-[#E6F2EA] hover:bg-[#D7E3D2] text-[#1F5436] text-xs font-semibold transition"
                                      >
                                        <CheckCircle2 className="w-4 h-4" />
                                        <span>{t.markReceivedBtn}</span>
                                      </button>
                                    )}
                                  </div>
                                </div>

                                {/* Inline Verify buttons when debtor clicked Mark Paid */}
                                {hasPendingIn && (
                                  <div className="mt-3 space-y-2">
                                    {incomingPending.map((p) => {
                                      const isBusy = busyPaymentId === p.id;
                                      return (
                                        <div
                                          key={p.id}
                                          className="rounded-xl border border-[#D99B26] bg-[#FEF3C7] p-3 flex flex-wrap items-center justify-between gap-2.5"
                                        >
                                          <div className="text-xs text-[#5E3A00]">
                                            <div className="font-semibold">
                                              {t.markedPaidMessage(item.otherUserName, p.amount)}
                                            </div>
                                            <div className="font-mono-type text-[11px] text-[#854D0E] mt-0.5">
                                              {formatDateSafe(p.date)}
                                              {p.note ? ` · ${p.note}` : ""}
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-2">
                                            <button
                                              type="button"
                                              disabled={isBusy}
                                              onClick={() => handleVerifyPayment(p.id, "confirm")}
                                              className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#246142] hover:bg-[#1B4B33] text-[#FAF5EA] text-xs font-semibold"
                                            >
                                              <CheckCircle2 className="w-3.5 h-3.5" />
                                              <span>
                                                {isBusy ? t.confirmingBtn : t.confirmReceivedBtn}
                                              </span>
                                            </button>
                                            <button
                                              type="button"
                                              disabled={isBusy}
                                              onClick={() => handleVerifyPayment(p.id, "reject")}
                                              className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E7B9B0] bg-[#FFFDF8] text-[#9A2A1D] text-xs font-semibold"
                                            >
                                              <span>{t.notReceivedBtn}</span>
                                            </button>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}

                                {renderPairwiseBreakdown(item, "toReceive")}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>

                    {/* 3. OUTGOING PENDING CLAIMS NOT ALREADY INSIDE TO-PAY CARDS */}
                    {(() => {
                      const shownInToPay = new Set(myLedger.toPay.map((x) => x.otherUserId));
                      const extraPendingSent = myLedger.pendingSent.filter(
                        (p) => !shownInToPay.has(p.toId)
                      );
                      if (extraPendingSent.length === 0) return null;
                      return (
                        <section className="rounded-2xl border-2 border-[#D99B26] bg-[#FEF3C7]/70 p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 font-serif-editorial font-bold text-sm text-[#5E3A00]">
                              <Clock className="w-4 h-4 text-[#9A5B00]" />
                              <span>{t.pendingSentFallbackTitle}</span>
                            </div>
                            <StampedBadge tone="pending">{t.waitingBadge}</StampedBadge>
                          </div>
                          {extraPendingSent.map((p) => (
                            <div
                              key={p.id}
                              className="rounded-xl border border-[#D99B26]/60 bg-[#FFFDF8] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#5E3A00]"
                            >
                              <span>
                                {t.waitingForOtherBanner(getPlainName(p.toId), p.amount)} ·{" "}
                                <span className="font-mono-type">{formatDateSafe(p.date)}</span>
                              </span>
                              <button
                                type="button"
                                disabled={busyPaymentId === p.id}
                                onClick={() => handleCancelOrDismissPayment(p.id)}
                                className="px-2.5 py-1 rounded-lg border border-[#D99B26] bg-[#FAF5EA] hover:bg-[#FBEAE6] hover:text-[#9A2A1D] font-semibold text-[11px]"
                              >
                                {busyPaymentId === p.id ? t.cancellingBtn : t.cancelClaimBtn}
                              </button>
                            </div>
                          ))}
                        </section>
                      );
                    })()}
                  </>
                )}

                {/* ---------------- TAB 2: EXPENSES ---------------- */}
                {folderTab === "expenses" && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <h2 className="font-serif-editorial font-bold text-lg text-[#2B2118]">
                        {t.yourExpensesTitle} ({myLedger.expenses.length})
                      </h2>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {(["all", "paid", "shared"] as const).map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setExpenseFilter(f)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                              expenseFilter === f
                                ? "border-[#1F4E5F] bg-[#1F4E5F] text-[#FAF5EA]"
                                : "border-[#C7B38E] bg-[#FFFDF8] text-[#5E4B3B] hover:bg-[#F3DFB8]"
                            }`}
                          >
                            {f === "all"
                              ? t.filterAll
                              : f === "paid"
                              ? t.filterIPaid
                              : t.filterShared}
                          </button>
                        ))}
                      </div>
                    </div>

                    {myLedger.expenses.length > 0 && (
                      <div className="relative">
                        <Search className="w-4 h-4 text-[#7A6A55] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={expenseSearch}
                          onChange={(e) => setExpenseSearch(e.target.value)}
                          placeholder={t.searchExpensesPlaceholder}
                          aria-label={t.searchExpensesPlaceholder}
                          className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-sm text-[#2B2118] placeholder:text-[#8E7A5F] outline-none focus:border-[#1F4E5F]"
                        />
                      </div>
                    )}

                    {myLedger.expenses.length === 0 ? (
                      <div className="ledger-card rounded-2xl p-8 text-center space-y-3">
                        <VintageReceiptSVG className="w-14 h-14 text-[#8E734A] mx-auto" />
                        <div className="font-serif-editorial font-bold text-base text-[#2B2118]">
                          {t.noExpensesTitle}
                        </div>
                        <p className="text-xs sm:text-sm text-[#5E4B3B] max-w-sm mx-auto">
                          {t.noExpensesDesc}
                        </p>
                        <button
                          type="button"
                          onClick={openAddExpense}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#1F4E5F] text-[#FAF5EA] text-sm font-semibold"
                        >
                          <Plus className="w-4 h-4" />
                          <span>{t.addFirstExpense}</span>
                        </button>
                      </div>
                    ) : myGrouped.dates.length === 0 ? (
                      <div className="ledger-card rounded-2xl p-6 text-center text-sm text-[#5E4B3B]">
                        {t.noMatchingExpenses}
                      </div>
                    ) : (
                      myGrouped.dates.map((d) => (
                        <div
                          key={d}
                          className="ledger-card rounded-2xl overflow-hidden"
                        >
                          <div className="px-4 py-2.5 bg-[#F4D5C6]/65 border-b border-[#D5C6AB] font-mono-type font-semibold text-[#5E4B3B] text-xs">
                            {format(new Date(d + "T12:00:00"), "EEE, d MMM yyyy")}
                          </div>
                          <div className="divide-y divide-[#E4D8C1]">
                            {myGrouped.map[d].map((e) => {
                              const iPaid = e.paidById === user?.userId;
                              const iParticipated = user
                                ? e.participantIds.includes(user.userId)
                                : false;
                              const share = e.participantIds.length
                                ? e.amount / e.participantIds.length
                                : 0;
                              const canModify = Boolean(user?.isAdmin || iPaid);
                              return (
                                <div
                                  key={e.id}
                                  className="px-4 py-3.5 flex items-start justify-between gap-3 bg-[#FFFDF8]"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="font-semibold text-[#2B2118] text-sm sm:text-base">
                                      {e.description}
                                    </div>
                                    <div className="text-xs text-[#5E4B3B] mt-1 leading-relaxed">
                                      {iPaid ? (
                                        <span className="text-[#1F5436] font-semibold">
                                          {t.youPaidText(e.amount)}
                                        </span>
                                      ) : (
                                        <span>{t.paidByText(getPlainName(e.paidById), e.amount)}</span>
                                      )}
                                      {" · "}
                                      {iParticipated ? (
                                        <span>
                                          {t.yourShareText(
                                            share,
                                            e.participantIds.length,
                                            e.participantIds.map(getPlainName).join(", ")
                                          )}
                                        </span>
                                      ) : (
                                        <span>
                                          {t.paidForText(e.participantIds.map(getPlainName).join(", "))}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <div className="font-mono-type font-bold text-[#2B2118] whitespace-nowrap mr-1 text-sm sm:text-base">
                                      ₹{formatINR(e.amount)}
                                    </div>
                                    {canModify && (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => openEditExpense(e)}
                                          aria-label={`${t.editTitle}: ${e.description}`}
                                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#5E4B3B] hover:text-[#1F4E5F] hover:bg-[#E7F0F2] transition"
                                          title={t.editTitle}
                                        >
                                          <Pencil className="w-4 h-4" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmDelete({
                                              type: "expense",
                                              id: e.id,
                                              label: `"${e.description}" (₹${formatINR(e.amount)})`,
                                            })
                                          }
                                          aria-label={`${t.deleteTitle}: ${e.description}`}
                                          className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg text-[#5E4B3B] hover:text-[#9A2A1D] hover:bg-[#FBEAE6] transition"
                                          title={t.deleteTitle}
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
                  </div>
                )}

                {/* ---------------- TAB 3: BILLS & VERIFICATION RECEIPTS ---------------- */}
                {folderTab === "bills" && (
                  <div className="space-y-4">
                    {/* Pending Verification Receipts (Amber/Marigold Color) */}
                    {pendingBills.length > 0 && (
                      <section className="rounded-2xl border-2 border-[#D99B26] bg-[#FEF3C7]/70 overflow-hidden shadow-sm">
                        <div className="px-4 py-3 border-b border-[#D99B26]/50 bg-[#FDE6B8] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-serif-editorial font-bold text-[#5E3A00]">
                            <Clock className="w-4 h-4" />
                            <span>
                              {t.pendingBillsTitle} ({pendingBills.length})
                            </span>
                          </div>
                          <StampedBadge tone="pending">{t.pendingStamp}</StampedBadge>
                        </div>
                        <div className="divide-y divide-[#D99B26]/30">
                          {pendingBills.map((p) => {
                            const isSender = p.fromId === user?.userId;
                            const isReceiver = p.toId === user?.userId;
                            const isBusy = busyPaymentId === p.id;
                            return (
                              <div
                                key={p.id}
                                className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FFFDF8]/90"
                              >
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <StampedBadge tone="pending">{t.pendingStamp}</StampedBadge>
                                    <span className="font-semibold text-sm text-[#2B2118]">
                                      {isSender
                                        ? t.paidToText(getPlainName(p.toId))
                                        : t.receivedFromText(getPlainName(p.fromId))}
                                    </span>
                                  </div>
                                  <div className="text-xs font-mono-type text-[#5E4B3B] mt-1">
                                    {formatDateSafe(p.date)}
                                    {p.note ? ` · ${p.note}` : ""}
                                  </div>
                                  {isSender && (
                                    <div className="text-xs text-[#854D0E] mt-1 font-medium">
                                      {t.waitingForOtherBanner(getPlainName(p.toId), p.amount)}
                                    </div>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
                                  <span className="font-mono-type font-bold text-base text-[#854D0E] mr-1">
                                    ₹{formatINR(p.amount)}
                                  </span>
                                  {isReceiver && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleVerifyPayment(p.id, "confirm")}
                                        className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#246142] hover:bg-[#1B4B33] text-[#FAF5EA] text-xs font-semibold"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>
                                          {isBusy ? t.confirmingBtn : t.confirmReceivedBtn}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleVerifyPayment(p.id, "reject")}
                                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#E7B9B0] bg-[#FBEAE6] text-[#9A2A1D] text-xs font-semibold"
                                      >
                                        {t.notReceivedBtn}
                                      </button>
                                    </>
                                  )}
                                  {isSender && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleCancelOrDismissPayment(p.id)}
                                      className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-[#D5C6AB] bg-[#FAF5EA] text-[#5E4B3B] hover:text-[#9A2A1D] text-xs font-semibold"
                                    >
                                      {isBusy ? t.cancellingBtn : t.cancelClaimBtn}
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* Rejected / Not Received Claims */}
                    {rejectedBills.length > 0 && (
                      <section className="rounded-2xl border border-[#E4A8B4] bg-[#FCE8EC]/70 overflow-hidden">
                        <div className="px-4 py-3 border-b border-[#E4A8B4] font-serif-editorial font-bold text-[#7D1E31] text-sm">
                          {t.rejectedBillsTitle} ({rejectedBills.length})
                        </div>
                        <div className="divide-y divide-[#E4A8B4]/50">
                          {rejectedBills.map((p) => {
                            const isSender = p.fromId === user?.userId;
                            return (
                              <div
                                key={p.id}
                                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#FFFDF8]"
                              >
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <StampedBadge tone="rejected">{t.rejectedStamp}</StampedBadge>
                                    <span className="font-semibold text-sm text-[#2B2118]">
                                      {isSender
                                        ? t.paidToText(getPlainName(p.toId))
                                        : t.receivedFromText(getPlainName(p.fromId))}
                                    </span>
                                  </div>
                                  <div className="text-xs font-mono-type text-[#5E4B3B] mt-1">
                                    {formatDateSafe(p.date)}
                                    {p.note ? ` · ${p.note}` : ""}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono-type font-bold text-[#7D1E31]">
                                    ₹{formatINR(p.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={busyPaymentId === p.id}
                                    onClick={() => handleCancelOrDismissPayment(p.id)}
                                    className="px-2.5 py-1.5 rounded-lg border border-[#E4A8B4] text-xs font-semibold text-[#7D1E31] hover:bg-[#FCE8EC]"
                                  >
                                    {t.dismissBtn}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* Confirmed & Verified Receipts */}
                    <section className="ledger-card rounded-2xl overflow-hidden">
                      <div className="px-4 py-3 border-b border-[#A8CFB5] bg-[#E6F2EA] flex items-center justify-between gap-2">
                        <div className="font-serif-editorial font-bold text-[#1F5436]">
                          {t.confirmedBillsTitle} ({confirmedBills.length})
                        </div>
                        <StampedBadge tone="settled">{t.verifiedBadge}</StampedBadge>
                      </div>

                      {confirmedBills.length === 0 ? (
                        <div className="p-8 text-center space-y-2 bg-[#FFFDF8]">
                          <VintageReceiptSVG className="w-12 h-12 text-[#8E734A] mx-auto" />
                          <div className="font-serif-editorial font-bold text-base text-[#2B2118]">
                            {t.noBillsTitle}
                          </div>
                          <p className="text-xs text-[#5E4B3B] max-w-sm mx-auto">{t.noBillsDesc}</p>
                        </div>
                      ) : (
                        <div className="divide-y divide-[#E4D8C1]">
                          {confirmedBills.map((p) => {
                            const isSender = p.fromId === user?.userId;
                            return (
                              <div
                                key={p.id}
                                className="px-4 py-3.5 flex items-center justify-between gap-3 bg-[#FFFDF8]"
                              >
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <StampedBadge tone="settled">
                                      {isSender ? t.youPaidStamp : t.receivedStamp}
                                    </StampedBadge>
                                    <span className="font-semibold text-sm text-[#2B2118]">
                                      {isSender
                                        ? t.paidToText(getPlainName(p.toId))
                                        : t.receivedFromText(getPlainName(p.fromId))}
                                    </span>
                                  </div>
                                  <div className="text-xs font-mono-type text-[#5E4B3B] mt-1">
                                    {formatDateSafe(p.date)}
                                    {p.note ? ` · ${p.note}` : ""}
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-mono-type font-bold text-[#1F5436]">
                                    ₹{formatINR(p.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDelete({
                                        type: "payment",
                                        id: p.id,
                                        label: `₹${formatINR(p.amount)} (${getPlainName(
                                          p.fromId
                                        )} → ${getPlainName(p.toId)})`,
                                      })
                                    }
                                    aria-label={t.deletePaymentHeading}
                                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#7A6A55] hover:text-[#9A2A1D] hover:bg-[#FBEAE6] transition"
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

                    {/* Settled Friends (₹0) */}
                    {myLedger.settledWith && myLedger.settledWith.length > 0 && (
                      <section className="ledger-card rounded-2xl overflow-hidden">
                        <div className="px-4 py-3 border-b border-[#D5C6AB] bg-[#F3EAD8] font-serif-editorial font-bold text-[#2B2118] text-sm">
                          {t.settledPairsTitle} ({myLedger.settledWith.length})
                        </div>
                        <div className="divide-y divide-[#E4D8C1]">
                          {myLedger.settledWith.map((item) => (
                            <div
                              key={item.otherUserId}
                              className="px-4 py-3 flex items-center justify-between gap-2 text-xs bg-[#FFFDF8]"
                            >
                              <div>
                                <div className="font-semibold text-[#2B2118] text-sm">
                                  {item.otherUserName}
                                </div>
                                <div className="text-[#5E4B3B] font-mono-type mt-0.5">
                                  {formatFormulaText(
                                    lang,
                                    item.otherUserName,
                                    item.theyOweTotal,
                                    item.youOweTotal,
                                    item.youPaidTotal,
                                    item.theyPaidTotal,
                                    0,
                                    "settled"
                                  )}
                                </div>
                              </div>
                              <StampedBadge tone="settled">{t.settledZeroText}</StampedBadge>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ===================== ADMIN ALL-GROUP VIEW (ONLY FOR ADMIN) ===================== */}
        {activeView === "admin" && user?.isAdmin && adminOverview && adminGrouped && (
          <div className="space-y-5">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => router.push("/admin")}
                className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#C7B38E] bg-[#F3DFB8] hover:bg-[#EAD09F] text-[#2B2118] text-xs sm:text-sm font-semibold shadow-sm transition"
              >
                <Users className="w-4 h-4 text-[#1F4E5F]" />
                <span>{t.manageMembersBtn}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="ledger-card rounded-2xl p-4">
                <div className="font-mono-type text-[11px] font-bold uppercase text-[#5E4B3B]">
                  {t.adminTotalSpent}
                </div>
                <div className="font-mono-type text-2xl font-bold text-[#2B2118] mt-1">
                  ₹{formatINR(adminTotalSpent)}
                </div>
              </div>
              <div className="ledger-card rounded-2xl p-4">
                <div className="font-mono-type text-[11px] font-bold uppercase text-[#5E4B3B]">
                  {t.adminTotalExpenses}
                </div>
                <div className="font-mono-type text-2xl font-bold text-[#2B2118] mt-1">
                  {adminOverview.expenses.length}
                </div>
              </div>
              <div className="ledger-card rounded-2xl p-4">
                <div className="font-mono-type text-[11px] font-bold uppercase text-[#5E4B3B]">
                  {t.adminPendingPairs}
                </div>
                <div className="font-mono-type text-2xl font-bold text-[#1F4E5F] mt-1">
                  {adminOverview.settlements.length}
                </div>
              </div>
            </div>

            <section className="ledger-card rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D5C6AB] bg-[#F3DFB8] font-serif-editorial font-bold text-[#2B2118]">
                {t.adminPendingSettlements}
              </div>
              {adminOverview.settlements.length === 0 ? (
                <div className="p-6 text-center text-[#1F5436] font-medium text-sm bg-[#FFFDF8]">
                  {t.adminEveryoneSettled}
                </div>
              ) : (
                <div className="divide-y divide-[#E4D8C1]">
                  {adminOverview.settlements.map((s, idx) => (
                    <div key={idx} className="p-4 space-y-2.5 bg-[#FFFDF8]">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 font-serif-editorial font-bold text-[#2B2118]">
                          <span>{s.fromName}</span>
                          <ArrowRight className="w-4 h-4 text-[#7A6A55]" />
                          <span>{s.toName}</span>
                        </div>
                        <div className="flex items-center gap-3 ml-auto">
                          <div className="font-mono-type font-bold text-[#1F4E5F] text-lg">
                            ₹{formatINR(s.amount)}
                          </div>
                          <button
                            type="button"
                            onClick={() => openMarkPaid(s.fromId, s.toId, s.amount)}
                            className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E6F2EA] hover:bg-[#D7E3D2] text-[#1F5436] border border-[#A8CFB5] text-xs font-semibold"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.markPaidBtn}</span>
                          </button>
                        </div>
                      </div>
                      <div className="bg-[#FAF5EA] rounded-xl p-2.5 border border-[#E4D8C1] text-xs space-y-1">
                        {s.breakdown.map((b, i) => (
                          <div key={`${b.id}-${i}`} className="flex justify-between gap-2 text-[#5E4B3B]">
                            <span>
                              {formatDateSafe(b.date)} · {b.description}
                            </span>
                            <span
                              className={`font-mono-type font-semibold whitespace-nowrap ${
                                b.effect === "increases_debt" ? "text-[#9A2A1D]" : "text-[#1F5436]"
                              }`}
                            >
                              {b.effect === "increases_debt"
                                ? `+₹${formatINR(b.amount)}`
                                : `−₹${formatINR(b.amount)}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="ledger-card rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D5C6AB] bg-[#D7E3D2] font-serif-editorial font-bold text-[#2B2118]">
                {t.adminMembersSummary}
              </div>
              <div className="divide-y divide-[#E4D8C1]">
                {Object.entries(adminOverview.totals)
                  .sort((a, b) => b[1].net - a[1].net)
                  .map(([id, mem]) => (
                    <div
                      key={id}
                      className="px-4 py-3 flex items-center justify-between gap-2 text-sm bg-[#FFFDF8]"
                    >
                      <div>
                        <div className="font-semibold text-[#2B2118]">{mem.name}</div>
                        <div className="text-xs font-mono-type text-[#5E4B3B]">
                          paid ₹{formatINR(mem.paid)} · share ₹{formatINR(mem.share)}
                          {mem.sent > 0 && ` · sent ₹${formatINR(mem.sent)}`}
                          {mem.received > 0 && ` · received ₹${formatINR(mem.received)}`}
                        </div>
                      </div>
                      <div
                        className={`font-mono-type font-bold whitespace-nowrap ${
                          mem.net > 0.5
                            ? "text-[#1F5436]"
                            : mem.net < -0.5
                            ? "text-[#9A2A1D]"
                            : "text-[#5E4B3B]"
                        }`}
                      >
                        {mem.net > 0.5
                          ? `+₹${formatINR(mem.net)}`
                          : mem.net < -0.5
                          ? `−₹${formatINR(Math.abs(mem.net))}`
                          : t.settledZeroText}
                      </div>
                    </div>
                  ))}
              </div>
            </section>

            <section className="ledger-card rounded-2xl overflow-hidden">
              <div className="px-4 py-3 border-b border-[#D5C6AB] bg-[#D4E1E8] font-serif-editorial font-bold text-[#2B2118]">
                {t.adminAllPayments} ({adminOverview.payments.length})
              </div>
              {adminOverview.payments.length === 0 ? (
                <div className="p-5 text-center text-[#5E4B3B] text-sm bg-[#FFFDF8]">
                  {t.noBillsTitle}
                </div>
              ) : (
                <div className="divide-y divide-[#E4D8C1]">
                  {adminOverview.payments.map((p) => (
                    <div
                      key={p.id}
                      className="px-4 py-3 flex items-center justify-between gap-3 text-sm bg-[#FFFDF8]"
                    >
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <StampedBadge
                            tone={
                              p.status === "confirmed"
                                ? "settled"
                                : p.status === "pending"
                                ? "pending"
                                : "rejected"
                            }
                          >
                            {p.status === "confirmed"
                              ? t.verifiedBadge
                              : p.status === "pending"
                              ? t.pendingStamp
                              : t.rejectedStamp}
                          </StampedBadge>
                          <span className="font-semibold text-[#2B2118]">
                            {getPlainName(p.fromId)} → {getPlainName(p.toId)}
                          </span>
                        </div>
                        <div className="text-xs font-mono-type text-[#5E4B3B] mt-0.5">
                          {formatDateSafe(p.date)}
                          {p.note ? ` · ${p.note}` : ""}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap justify-end shrink-0">
                        <span className="font-mono-type font-bold text-[#1F5436]">
                          ₹{formatINR(p.amount)}
                        </span>
                        {p.status === "pending" && p.fromId !== user?.userId && (
                          <>
                            <button
                              type="button"
                              disabled={busyPaymentId === p.id}
                              onClick={() => handleVerifyPayment(p.id, "confirm")}
                              className="min-h-[32px] px-2.5 py-1 rounded-lg bg-[#246142] text-[#FAF5EA] text-xs font-semibold"
                            >
                              {t.confirmReceivedBtn}
                            </button>
                            <button
                              type="button"
                              disabled={busyPaymentId === p.id}
                              onClick={() => handleVerifyPayment(p.id, "reject")}
                              className="min-h-[32px] px-2 py-1 rounded-lg border border-[#E7B9B0] bg-[#FBEAE6] text-[#9A2A1D] text-xs font-semibold"
                            >
                              {t.notReceivedBtn}
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({
                              type: "payment",
                              id: p.id,
                              label: `₹${formatINR(p.amount)} (${getPlainName(p.fromId)} → ${getPlainName(
                                p.toId
                              )})`,
                            })
                          }
                          aria-label={t.deletePaymentHeading}
                          className="p-1.5 rounded-lg text-[#7A6A55] hover:text-[#9A2A1D] hover:bg-[#FBEAE6]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="font-serif-editorial font-bold text-[#2B2118]">
                {t.adminAllExpenses} ({adminOverview.expenses.length})
              </h2>
              {adminGrouped.dates.length === 0 ? (
                <div className="ledger-card rounded-2xl p-8 text-center text-[#5E4B3B] text-sm">
                  {t.noExpensesTitle}
                </div>
              ) : (
                adminGrouped.dates.map((d) => (
                  <div key={d} className="ledger-card rounded-2xl overflow-hidden">
                    <div className="px-4 py-2 bg-[#F4D5C6]/65 border-b border-[#D5C6AB] font-mono-type font-semibold text-[#5E4B3B] text-xs">
                      {format(new Date(d + "T12:00:00"), "EEE, d MMM yyyy")}
                    </div>
                    <div className="divide-y divide-[#E4D8C1]">
                      {adminGrouped.map[d].map((e) => (
                        <div
                          key={e.id}
                          className="px-4 py-3 flex items-start justify-between gap-3 bg-[#FFFDF8]"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-[#2B2118]">{e.description}</div>
                            <div className="text-xs text-[#5E4B3B] mt-0.5">
                              {t.paidByText(getPlainName(e.paidById), e.amount)} ·{" "}
                              {e.participantIds.map(getPlainName).join(", ")} (₹
                              {formatINR(e.amount / Math.max(1, e.participantIds.length))})
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <div className="font-mono-type font-bold text-[#2B2118] mr-1 text-sm">
                              ₹{formatINR(e.amount)}
                            </div>
                            <button
                              type="button"
                              onClick={() => openEditExpense(e)}
                              aria-label={t.editTitle}
                              className="p-1.5 rounded-lg text-[#5E4B3B] hover:text-[#1F4E5F] hover:bg-[#E7F0F2]"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDelete({
                                  type: "expense",
                                  id: e.id,
                                  label: `"${e.description}" (₹${formatINR(e.amount)})`,
                                })
                              }
                              aria-label={t.deleteTitle}
                              className="p-1.5 rounded-lg text-[#5E4B3B] hover:text-[#9A2A1D] hover:bg-[#FBEAE6]"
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
          </div>
        )}
      </main>

      <ExpenseModal
        open={showExpenseModal}
        editingExpenseId={editingExpenseId}
        date={date}
        setDate={setDate}
        description={description}
        setDescription={setDescription}
        amount={amount}
        setAmount={setAmount}
        paidById={paidById}
        setPaidById={setPaidById}
        participantIds={participantIds}
        setParticipantIds={setParticipantIds}
        users={users}
        currentUserId={user?.userId}
        saving={savingExpense}
        errorMsg={expenseModalError}
        onClose={() => setShowExpenseModal(false)}
        onSubmit={handleSaveExpense}
      />

      <PaymentModal
        open={showPayModal}
        payDate={payDate}
        setPayDate={setPayDate}
        payFromId={payFromId}
        setPayFromId={setPayFromId}
        payToId={payToId}
        setPayToId={setPayToId}
        payAmount={payAmount}
        setPayAmount={setPayAmount}
        payNote={payNote}
        setPayNote={setPayNote}
        users={users}
        currentUserId={user?.userId}
        saving={savingPayment}
        errorMsg={payModalError}
        onClose={() => setShowPayModal(false)}
        onSubmit={handleSavePayment}
      />

      <DeleteConfirmModal
        confirmDelete={confirmDelete}
        deleting={deleting}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={executeDelete}
      />

      <MessagesModal
        open={showMessages}
        messages={messages}
        onClose={() => setShowMessages(false)}
      />
    </div>
  );
}
