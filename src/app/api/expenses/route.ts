import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getExpenses, addExpense, getUsers, getPersonTotals, getSettlements, getSettings, addMessage } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const expenses = getExpenses();
  const users = getUsers().map((u) => ({ id: u.id, name: u.name, username: u.username, isAdmin: u.isAdmin }));
  const totals = getPersonTotals();
  const settlements = getSettlements();
  return NextResponse.json({ expenses, users, totals, settlements });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = await req.json();
    const { date, description, amount, paidById, participantIds } = body;
    if (!date || !description || !amount || !paidById || !participantIds?.length) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }
    const expense = addExpense({ date, description, amount: Number(amount), paidById, participantIds });
    const settings = getSettings();
    if (settings.notificationsEnabled) {
      const users = getUsers();
      const payer = users.find((u) => u.id === paidById);
      const participants = users.filter((u) => participantIds.includes(u.id));
      const share = (Number(amount) / participantIds.length).toFixed(0);
      addMessage({
        toUserIds: participantIds,
        fromUserId: user.userId,
        title: "New contribution added",
        body: `${payer?.name || "Someone"} paid ₹${amount} for "${description}" on ${date}. Your share ≈ ₹${share}. Participants: ${participants.map((p) => p.name).join(", ")}.`,
        expenseId: expense.id,
      });
    }
    return NextResponse.json({ ok: true, expense });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
