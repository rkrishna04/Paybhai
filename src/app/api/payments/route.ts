import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPayments, addPayment, getUsers, getSettings, addMessage } from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const all = await getPayments();
  const visible = user.isAdmin ? all : all.filter((p) => p.fromId === user.userId || p.toId === user.userId);
  return NextResponse.json({ payments: visible });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
      return NextResponse.json({ error: "Please fill all payment fields with valid values" }, { status: 400 });
    }
    if (fromId === toId) {
      return NextResponse.json({ error: "Payer and receiver cannot be the same person" }, { status: 400 });
    }
    if (!user.isAdmin && fromId !== user.userId && toId !== user.userId) {
      return NextResponse.json({ error: "You can only record payments involving you" }, { status: 403 });
    }

    const users = await getUsers();
    const fromUser = users.find((u) => u.id === fromId);
    const toUser = users.find((u) => u.id === toId);
    if (!fromUser || !toUser) {
      return NextResponse.json({ error: "Invalid payer or receiver selected" }, { status: 400 });
    }

    // Two-sided verification rule:
    // - If the receiver logs it ("Mark Received"), receipt is already confirmed.
    // - If Admin logs between two other members, treat as confirmed settlement.
    // - If the payer logs it ("Mark Paid"), it stays "pending" until the receiver confirms!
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

    if (!duplicate) {
      const settings = await getSettings();
      if (settings.notificationsEnabled) {
        const noteText = payment.note ? ` (${payment.note})` : "";
        if (payment.status === "pending") {
          const title = `Paybhai · ₹${payment.amount} Marked Paid ⏳`;
          const msgBody = `${fromUser.name} marked ₹${payment.amount} as paid to ${toUser.name}${noteText}. Please open Paybhai and tap "Confirm Received".`;
          await addMessage({
            toUserIds: [toId],
            fromUserId: user.userId,
            title,
            body: msgBody,
          });
          if (toId !== user.userId) {
            await sendPushToUsers([toId], {
              title,
              body: msgBody,
              url: "/dashboard",
              tag: `pay-pending-${payment.id}`,
            });
          }
        } else {
          const involved = Array.from(new Set([fromId, toId]));
          const title = `Paybhai · ₹${payment.amount} Settled ✓`;
          const msgBody = `${fromUser.name} paid ₹${payment.amount} to ${toUser.name}${noteText}.`;
          await addMessage({
            toUserIds: involved,
            fromUserId: user.userId,
            title,
            body: msgBody,
          });
          const notifyTargets = involved.filter((uid) => uid !== user.userId);
          await sendPushToUsers(notifyTargets, {
            title,
            body: msgBody,
            url: "/dashboard",
            tag: `pay-confirmed-${payment.id}`,
          });
        }
      }
    }

    return NextResponse.json({ ok: true, payment, duplicate });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
