import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  addMessage,
  addPayment,
  getDashboardBundle,
  getPayments,
  getSettings,
  getUsers,
} from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";
import { jsonNoStore } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  const all = await getPayments();
  const visible = user.isAdmin ? all : all.filter((p) => p.fromId === user.userId || p.toId === user.userId);
  return jsonNoStore({ payments: visible });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  try {
    const body = await req.json();
    const { date, fromId, toId, amount, note, idempotencyKey } = body;
    const numericAmount = Number(amount);

    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      typeof fromId !== "string" ||
      typeof toId !== "string" ||
      !fromId ||
      !toId ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      numericAmount > 10_000_000
    ) {
      return jsonNoStore({ error: "Please fill all payment fields with valid values" }, 400);
    }
    if (fromId === toId) {
      return jsonNoStore({ error: "Payer and receiver cannot be the same person" }, 400);
    }
    if (!user.isAdmin && fromId !== user.userId && toId !== user.userId) {
      return jsonNoStore({ error: "You can only record payments involving you" }, 403);
    }

    const users = await getUsers();
    const fromUser = users.find((u) => u.id === fromId);
    const toUser = users.find((u) => u.id === toId);
    if (!fromUser || !toUser) {
      return jsonNoStore({ error: "Invalid payer or receiver selected" }, 400);
    }

    // Two-sided verification rule:
    // - If the receiver logs it ("Mark Received"), receipt is already confirmed.
    // - If Admin logs between two third-party members, treat as confirmed settlement.
    // - If the payer logs it ("Mark Paid"), it stays "pending" until the receiver confirms.
    const isReceiverLogging = user.userId === toId;
    const isAdminThirdParty = user.isAdmin && fromId !== user.userId && toId !== user.userId;
    const initialStatus = isReceiverLogging || isAdminThirdParty ? "confirmed" : "pending";
    const now = new Date().toISOString();

    const { payment, duplicate } = await addPayment({
      date,
      fromId,
      toId,
      amount: numericAmount,
      note: note ? String(note).slice(0, 180) : undefined,
      status: initialStatus,
      createdById: user.userId,
      confirmedById: initialStatus === "confirmed" ? user.userId : undefined,
      confirmedAt: initialStatus === "confirmed" ? now : undefined,
      idempotencyKey: typeof idempotencyKey === "string" ? idempotencyKey.slice(0, 100) : undefined,
    });

    const [settings, bundle] = await Promise.all([
      getSettings(),
      getDashboardBundle(user.userId, true),
    ]);

    if (!duplicate && settings.notificationsEnabled) {
      const noteText = payment.note ? ` (${payment.note})` : "";
      if (payment.status === "pending") {
        const title = `Paybhai · ₹${payment.amount} Marked Paid ⏳`;
        const msgBody = `${fromUser.name} marked ₹${payment.amount} as paid to ${toUser.name}${noteText}. Open Paybhai and tap "Received" to settle.`;
        await Promise.all([
          addMessage({
            toUserIds: [toId],
            fromUserId: user.userId,
            title,
            body: msgBody,
          }),
          toId !== user.userId
            ? sendPushToUsers([toId], {
                title,
                body: msgBody,
                url: "/dashboard",
                tag: `pay-pending-${payment.id}`,
              })
            : Promise.resolve(),
        ]);
      } else {
        const involved = Array.from(new Set([fromId, toId]));
        const title = `Paybhai · ₹${payment.amount} Settled ✓`;
        const msgBody = `${fromUser.name} paid ₹${payment.amount} to ${toUser.name}${noteText}.`;
        const notifyTargets = involved.filter((uid) => uid !== user.userId);
        await Promise.all([
          addMessage({
            toUserIds: involved,
            fromUserId: user.userId,
            title,
            body: msgBody,
          }),
          sendPushToUsers(notifyTargets, {
            title,
            body: msgBody,
            url: "/dashboard",
            tag: `pay-confirmed-${payment.id}`,
          }),
        ]);
      }
    }

    return jsonNoStore({
      ok: true,
      payment,
      duplicate,
      users: bundle.users,
      myLedger: bundle.myLedger,
      adminOverview: bundle.adminOverview,
      messages: bundle.messages,
    });
  } catch (e) {
    console.error(e);
    return jsonNoStore({ error: "Server error" }, 500);
  }
}
