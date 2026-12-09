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
    const { date, fromId, toId, amount, note } = body;
    if (!date || !fromId || !toId || !amount || Number(amount) <= 0) {
      return NextResponse.json({ error: "Please fill all payment fields" }, { status: 400 });
    }
    if (fromId === toId) {
      return NextResponse.json({ error: "Payer and receiver cannot be the same person" }, { status: 400 });
    }
    if (!user.isAdmin && fromId !== user.userId && toId !== user.userId) {
      return NextResponse.json({ error: "You can only record payments involving you" }, { status: 403 });
    }

    const payment = await addPayment({
      date,
      fromId,
      toId,
      amount: Number(amount),
      note: note ? String(note) : undefined,
    });

    const settings = await getSettings();
    if (settings.notificationsEnabled) {
      const users = await getUsers();
      const fromUser = users.find((u) => u.id === fromId);
      const toUser = users.find((u) => u.id === toId);
      const involved = Array.from(new Set([fromId, toId]));
      const title = `Paybhai · ₹${payment.amount} Settled ✓`;
      const msgBody = `${fromUser?.name || "Someone"} paid ₹${payment.amount} to ${toUser?.name || "Someone"}${payment.note ? ` (${payment.note})` : ""}.`;
      await addMessage({
        toUserIds: involved,
        fromUserId: user.userId,
        title,
        body: msgBody,
      });
      const notifyTargets = involved.filter((uid) => uid !== user.userId);
      await sendPushToUsers(notifyTargets, { title, body: msgBody, url: "/dashboard" });
    }

    return NextResponse.json({ ok: true, payment });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
