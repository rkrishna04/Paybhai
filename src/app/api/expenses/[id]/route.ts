import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateExpense, deleteExpense, getSettings, getUsers, addMessage } from "@/lib/db";

export async function PUT(req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await Promise.resolve(context.params);
    const body = await req.json();
    const { date, description, amount, paidById, participantIds } = body;
    if (!date || !description || !amount || Number(amount) <= 0 || !paidById || !participantIds?.length) {
      return NextResponse.json({ error: "Missing or invalid required fields" }, { status: 400 });
    }
    const updated = updateExpense(id, {
      date,
      description: String(description).trim(),
      amount: Number(amount),
      paidById,
      participantIds,
    });
    if (!updated) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

    const settings = getSettings();
    if (settings.notificationsEnabled) {
      const users = getUsers();
      const payer = users.find((u) => u.id === paidById);
      addMessage({
        toUserIds: participantIds,
        fromUserId: user.userId,
        title: "Expense updated",
        body: `${user.name} updated "${updated.description}" to ₹${updated.amount} (paid by ${payer?.name || "Someone"}) on ${updated.date}.`,
        expenseId: updated.id,
      });
    }
    return NextResponse.json({ ok: true, expense: updated });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await Promise.resolve(context.params);
    const removed = deleteExpense(id);
    if (!removed) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

    const settings = getSettings();
    if (settings.notificationsEnabled) {
      addMessage({
        toUserIds: removed.participantIds,
        fromUserId: user.userId,
        title: "Expense deleted",
        body: `${user.name} deleted expense "${removed.description}" (₹${removed.amount} on ${removed.date}).`,
      });
    }
    return NextResponse.json({ ok: true, removed });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
