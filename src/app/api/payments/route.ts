import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPayments, addPayment, getUsers, getSettings, addMessage } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ payments: getPayments() });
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
    const payment = addPayment({
      date,
      fromId,
      toId,
      amount: Number(amount),
      note: note ? String(note) : undefined,
    });

    const settings = getSettings();
    if (settings.notificationsEnabled) {
      const users = getUsers();
      const fromUser = users.find((u) => u.id === fromId);
      const toUser = users.find((u) => u.id === toId);
      addMessage({
        toUserIds: Array.from(new Set([fromId, toId])),
        fromUserId: user.userId,
        title: "Payment settled ✓",
        body: `${fromUser?.name || "Someone"} paid ₹${payment.amount} to ${toUser?.name || "Someone"} on ${payment.date}${payment.note ? ` (${payment.note})` : ""}.`,
      });
    }

    return NextResponse.json({ ok: true, payment });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
