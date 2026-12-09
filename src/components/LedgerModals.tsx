"use client";
import React from "react";
import { format } from "date-fns";
import { X, Clock, CheckCircle2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { User, Message } from "@/lib/ledger-helpers";
import { formatINR } from "@/lib/i18n";

export function ExpenseModal({
  open,
  editingExpenseId,
  date,
  setDate,
  description,
  setDescription,
  amount,
  setAmount,
  paidById,
  setPaidById,
  participantIds,
  setParticipantIds,
  users,
  currentUserId,
  saving,
  errorMsg,
  onClose,
  onSubmit,
}: {
  open: boolean;
  editingExpenseId: string | null;
  date: string;
  setDate: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  amount: string;
  setAmount: (v: string) => void;
  paidById: string;
  setPaidById: (v: string) => void;
  participantIds: string[];
  setParticipantIds: React.Dispatch<React.SetStateAction<string[]>>;
  users: User[];
  currentUserId?: string;
  saving: boolean;
  errorMsg: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const { t, lang } = useLanguage();
  if (!open) return null;

  const numericAmount = Number(amount) || 0;
  const perHeadPreview =
    numericAmount > 0 && participantIds.length > 0
      ? Math.round((numericAmount / participantIds.length) * 100) / 100
      : 0;

  function getUserLabel(u: User) {
    if (currentUserId && u.id === currentUserId) {
      return lang === "gu" ? `${u.name} (તમે)` : `${u.name} (You)`;
    }
    return u.name;
  }

  function getPlainName(id: string) {
    return users.find((u) => u.id === id)?.name || id;
  }

  function toggleParticipant(id: string) {
    setParticipantIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2B2118]/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
    >
      <div className="bg-[#FAF5EA] border-2 border-[#C7B38E] rounded-2xl w-full max-w-lg shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D5C6AB] bg-[#F4D5C6]">
          <h3 id="expense-modal-title" className="font-serif-editorial font-bold text-lg text-[#2B2118]">
            {editingExpenseId ? t.modalEditExpense : t.modalAddExpense}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancelBtn}
            className="text-[#5E4B3B] hover:text-[#2B2118] p-2 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="text-xs sm:text-sm text-[#9A2A1D] bg-[#FBEAE6] border border-[#E7B9B0] rounded-xl px-3.5 py-2.5"
            >
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="exp-date" className="block text-sm font-semibold text-[#2B2118] mb-1">
              {t.dateLabel}
            </label>
            <input
              id="exp-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] outline-none focus:border-[#1F4E5F]"
              required
            />
          </div>

          <div>
            <label htmlFor="exp-desc" className="block text-sm font-semibold text-[#2B2118] mb-1">
              {t.descLabel}
            </label>
            <input
              id="exp-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t.descPlaceholder}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] placeholder:text-[#8E7A5F] outline-none focus:border-[#1F4E5F]"
              required
            />
          </div>

          <div>
            <label htmlFor="exp-amount" className="block text-sm font-semibold text-[#2B2118] mb-1">
              {t.amountLabel}
            </label>
            <input
              id="exp-amount"
              type="number"
              min="1"
              step="any"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="130"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] font-mono-type text-[#2B2118] placeholder:text-[#8E7A5F] outline-none focus:border-[#1F4E5F]"
              required
            />
          </div>

          <div>
            <label htmlFor="exp-paidby" className="block text-sm font-semibold text-[#2B2118] mb-1">
              {t.whoPaidLabel}
            </label>
            <select
              id="exp-paidby"
              value={paidById}
              onChange={(e) => setPaidById(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] outline-none focus:border-[#1F4E5F]"
              required
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {getUserLabel(u)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-semibold text-[#2B2118]">{t.whoSharedLabel}</span>
              <div className="flex gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setParticipantIds(users.map((u) => u.id))}
                  className="text-[#1F4E5F] font-semibold hover:underline px-1.5 py-1"
                >
                  {t.selectAll}
                </button>
                <span className="text-[#C7B38E] py-1">|</span>
                <button
                  type="button"
                  onClick={() => setParticipantIds([])}
                  className="text-[#5E4B3B] hover:underline px-1.5 py-1"
                >
                  {t.clearAll}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {users.map((u) => {
                const checked = participantIds.includes(u.id);
                return (
                  <label
                    key={u.id}
                    className={`flex items-center gap-2.5 min-h-[44px] px-3 py-2 rounded-xl border cursor-pointer transition ${
                      checked
                        ? "border-[#1F4E5F] bg-[#E7F0F2] text-[#2B2118] font-medium"
                        : "border-[#D5C6AB] bg-[#FFFDF8] text-[#5E4B3B]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleParticipant(u.id)}
                      className="w-4 h-4 accent-[#1F4E5F]"
                    />
                    <span className="text-sm truncate">{u.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {perHeadPreview > 0 && (
            <div className="bg-[#F3DFB8] border border-[#D4BD90] rounded-xl p-3 text-xs text-[#2B2118] space-y-1">
              <div className="font-mono-type font-bold">
                {t.liveSplitHeading(numericAmount, participantIds.length, perHeadPreview)}
              </div>
              <div className="text-[#5E4B3B]">
                {participantIds.filter((id) => id !== paidById).length > 0 ? (
                  t.liveSplitWillOwe(
                    participantIds
                      .filter((id) => id !== paidById)
                      .map((id) => getPlainName(id))
                      .join(", "),
                    perHeadPreview,
                    getPlainName(paidById)
                  )
                ) : (
                  t.liveSplitSelf
                )}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-[46px] py-2.5 rounded-xl bg-[#1F4E5F] hover:bg-[#163B48] text-[#FAF5EA] font-semibold transition shadow-sm disabled:opacity-60"
          >
            {saving ? t.savingBtn : editingExpenseId ? t.updateExpenseBtn : t.saveExpenseBtn}
          </button>
        </form>
      </div>
    </div>
  );
}

export function PaymentModal({
  open,
  payDate,
  setPayDate,
  payFromId,
  setPayFromId,
  payToId,
  setPayToId,
  payAmount,
  setPayAmount,
  payNote,
  setPayNote,
  users,
  currentUserId,
  saving,
  errorMsg,
  onClose,
  onSubmit,
}: {
  open: boolean;
  payDate: string;
  setPayDate: (v: string) => void;
  payFromId: string;
  setPayFromId: (v: string) => void;
  payToId: string;
  setPayToId: (v: string) => void;
  payAmount: string;
  setPayAmount: (v: string) => void;
  payNote: string;
  setPayNote: (v: string) => void;
  users: User[];
  currentUserId?: string;
  saving: boolean;
  errorMsg: string;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  const { t, lang } = useLanguage();
  if (!open) return null;

  const isReceiverLogging = Boolean(currentUserId && payToId === currentUserId);
  const quickNotes = lang === "gu" ? ["GPay", "PhonePe", "રોકડ (Cash)", "UPI"] : ["GPay", "PhonePe", "Cash", "UPI"];

  function getUserLabel(u: User) {
    if (currentUserId && u.id === currentUserId) {
      return lang === "gu" ? `${u.name} (તમે)` : `${u.name} (You)`;
    }
    return u.name;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2B2118]/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="bg-[#FAF5EA] border-2 border-[#C7B38E] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D5C6AB] bg-[#F3DFB8]">
          <h3 id="payment-modal-title" className="font-serif-editorial font-bold text-lg text-[#2B2118]">
            {t.modalRecordPayment}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancelBtn}
            className="text-[#5E4B3B] hover:text-[#2B2118] p-2 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-5 space-y-4">
          {errorMsg && (
            <div
              role="alert"
              className="text-xs sm:text-sm text-[#9A2A1D] bg-[#FBEAE6] border border-[#E7B9B0] rounded-xl px-3.5 py-2.5"
            >
              {errorMsg}
            </div>
          )}

          <div>
            <label htmlFor="pay-from" className="block text-sm font-semibold text-[#2B2118] mb-1">
              {t.payerLabel}
            </label>
            <select
              id="pay-from"
              value={payFromId}
              onChange={(e) => setPayFromId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] outline-none focus:border-[#1F4E5F]"
              required
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {getUserLabel(u)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="pay-to" className="block text-sm font-semibold text-[#2B2118] mb-1">
              {t.receiverLabel}
            </label>
            <select
              id="pay-to"
              value={payToId}
              onChange={(e) => setPayToId(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] outline-none focus:border-[#1F4E5F]"
              required
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {getUserLabel(u)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="pay-amount" className="block text-sm font-semibold text-[#2B2118] mb-1">
                {t.amountLabel}
              </label>
              <input
                id="pay-amount"
                type="number"
                min="1"
                step="any"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="200"
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] font-mono-type text-[#2B2118] outline-none focus:border-[#1F4E5F]"
                required
              />
            </div>
            <div>
              <label htmlFor="pay-date" className="block text-sm font-semibold text-[#2B2118] mb-1">
                {t.dateLabel}
              </label>
              <input
                id="pay-date"
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] outline-none focus:border-[#1F4E5F]"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="pay-note" className="block text-sm font-semibold text-[#2B2118] mb-1">
              {t.noteLabel}
            </label>
            <input
              id="pay-note"
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder={t.notePlaceholder}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] placeholder:text-[#8E7A5F] outline-none focus:border-[#1F4E5F]"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {quickNotes.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => setPayNote(chip)}
                  className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-xs font-medium transition ${
                    payNote === chip
                      ? "border-[#1F4E5F] bg-[#E7F0F2] text-[#1F4E5F]"
                      : "border-[#D5C6AB] bg-[#FFFDF8] text-[#5E4B3B] hover:border-[#8E734A]"
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-start gap-2 ${
              isReceiverLogging
                ? "bg-[#E6F2EA] border-[#A8CFB5] text-[#1F5436]"
                : "bg-[#FEF3C7] border-[#D99B26] text-[#854D0E]"
            }`}
          >
            {isReceiverLogging ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <Clock className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>
              {isReceiverLogging ? t.verificationNoticeReceiver : t.verificationNoticeSender}
            </span>
          </div>

          <button
            type="submit"
            disabled={saving}
            className={`w-full min-h-[46px] py-2.5 rounded-xl font-semibold transition shadow-sm disabled:opacity-60 ${
              isReceiverLogging
                ? "bg-[#246142] hover:bg-[#1B4B33] text-[#FAF5EA]"
                : "bg-[#9A5B00] hover:bg-[#7D4900] text-[#FAF5EA]"
            }`}
          >
            {saving
              ? t.recordingBtn
              : isReceiverLogging
              ? t.confirmReceivedSubmitBtn
              : t.confirmPaidSubmitBtn}
          </button>
        </form>
      </div>
    </div>
  );
}

export function DeleteConfirmModal({
  confirmDelete,
  deleting,
  onCancel,
  onConfirm,
}: {
  confirmDelete: { type: "expense" | "payment"; id: string; label: string } | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { t } = useLanguage();
  if (!confirmDelete) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2B2118]/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div className="bg-[#FAF5EA] border-2 border-[#C7B38E] rounded-2xl w-full max-w-sm shadow-2xl p-6 space-y-4">
        <h3 id="delete-modal-title" className="font-serif-editorial font-bold text-lg text-[#2B2118]">
          {confirmDelete.type === "expense" ? t.deleteExpenseHeading : t.deletePaymentHeading}
        </h3>
        <p className="text-sm text-[#5E4B3B] leading-relaxed">
          {t.deleteConfirmText(confirmDelete.label)}
        </p>
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 min-h-[44px] py-2 rounded-xl border border-[#C7B38E] bg-[#FFFDF8] text-[#2B2118] font-medium hover:bg-[#F3EAD8]"
          >
            {t.cancelBtn}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="flex-1 min-h-[44px] py-2 rounded-xl bg-[#B33A2B] hover:bg-[#942D20] text-[#FAF5EA] font-semibold disabled:opacity-60"
          >
            {deleting ? t.deletingBtn : t.deleteBtn}
          </button>
        </div>
      </div>
    </div>
  );
}

export function MessagesModal({
  open,
  messages,
  onClose,
}: {
  open: boolean;
  messages: Message[];
  onClose: () => void;
}) {
  const { t } = useLanguage();
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2B2118]/55 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="msg-modal-title"
    >
      <div className="bg-[#FAF5EA] border-2 border-[#C7B38E] rounded-2xl w-full max-w-lg shadow-2xl max-h-[82vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#D5C6AB] bg-[#D4E1E8]">
          <h3 id="msg-modal-title" className="font-serif-editorial font-bold text-lg text-[#2B2118]">
            {t.notificationsTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancelBtn}
            className="text-[#5E4B3B] hover:text-[#2B2118] p-2 rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-4 space-y-3 ledger-paper">
          {messages.length === 0 && (
            <div className="text-center text-[#5E4B3B] py-8 text-sm">{t.noMessagesText}</div>
          )}
          {messages.map((m) => (
            <div
              key={m.id}
              className="bg-[#FFFDF8] rounded-xl p-3.5 border border-[#D5C6AB] shadow-sm"
            >
              <div className="font-semibold text-[#2B2118] text-sm">{m.title}</div>
              <div className="text-sm text-[#5E4B3B] mt-1">{m.body}</div>
              <div className="text-[11px] font-mono-type text-[#7A6A55] mt-2">
                {format(new Date(m.createdAt), "d MMM, h:mm a")}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
