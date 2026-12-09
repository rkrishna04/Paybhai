import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getExpenseById, updateExpense, deleteExpense, getSettings, getUsers, addMessage } from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";

export const runtime = "nodejs";

export async function PUT(req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await Promise.resolve(context.params);
    const existing = await getExpenseById(id);
    if (!existing) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

    if (!user.isAdmin && existing.paidById !== user.userId) {
      return NextResponse.json({ error: "Only Admin or the person who paid can edit this" }, { status: 403 });
    }

    const body = await req.json();
    const { date, description, amount, paidById, participantIds } = body;
    const numericAmount = Number(amount);
    const cleanDesc = typeof description === "string" ? description.trim() : "";
    const uniqueParticipants: string[] = Array.isArray(participantIds)
      ? Array.from(new Set(participantIds.map(String).filter(Boolean)))
      : [];

    if (
      typeof date !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !cleanDesc ||
      !Number.isFinite(numericAmount) ||
      numericAmount <= 0 ||
      numericAmount > 10_000_000 ||
      typeof paidById !== "string" ||
      !paidById ||
      uniqueParticipants.length === 0
    ) {
      return NextResponse.json({ error: "Missing or invalid required fields" }, { status: 400 });
    }

    const updated = await updateExpense(id, {
      date,
      description: cleanDesc.slice(0, 200),
      amount: Math.round(numericAmount * 100) / 100,
      paidById,
      participantIds: uniqueParticipants,
    });
    if (!updated) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

    const settings = await getSettings();
    if (settings.notificationsEnabled) {
      const users = await getUsers();
      const payer = users.find((u) => u.id === paidById);
      const involved = Array.from(new Set([...uniqueParticipants, paidById]));
      const title = "Paybhai · Expense Updated";
      const msgBody = `${user.name} updated "${updated.description}" to ₹${updated.amount} (paid by ${payer?.name || "Someone"}).`;
      await addMessage({
        toUserIds: involved,
        fromUserId: user.userId,
        title,
        body: msgBody,
        expenseId: updated.id,
      });
      const notifyTargets = involved.filter((uid) => uid !== user.userId);
      await sendPushToUsers(notifyTargets, { title, body: msgBody, url: "/dashboard" });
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
    const existing = await getExpenseById(id);
    if (!existing) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

    if (!user.isAdmin && existing.paidById !== user.userId) {
      return NextResponse.json({ error: "Only Admin or the person who paid can delete this" }, { status: 403 });
    }

    const removed = await deleteExpense(id);
    if (!removed) return NextResponse.json({ error: "Expense not found" }, { status: 404 });

    const settings = await getSettings();
    if (settings.notificationsEnabled) {
      const involved = Array.from(new Set([...removed.participantIds, removed.paidById]));
      const title = "Paybhai · Expense Deleted";
      const msgBody = `${user.name} deleted "${removed.description}" (₹${removed.amount}). Balances updated.`;
      await addMessage({
        toUserIds: involved,
        fromUserId: user.userId,
        title,
        body: msgBody,
      });
      const notifyTargets = involved.filter((uid) => uid !== user.userId);
      await sendPushToUsers(notifyTargets, { title, body: msgBody, url: "/dashboard" });
    }
    return NextResponse.json({ ok: true, removed });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
