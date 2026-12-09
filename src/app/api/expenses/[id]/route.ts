import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  addMessage,
  deleteExpense,
  getDashboardBundle,
  getExpenseById,
  getSettings,
  updateExpense,
} from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";
import { jsonNoStore } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  try {
    const { id } = await Promise.resolve(context.params);
    const existing = await getExpenseById(id);
    if (!existing) return jsonNoStore({ error: "Expense not found" }, 404);

    if (!user.isAdmin && existing.paidById !== user.userId) {
      return jsonNoStore({ error: "Only Admin or the person who paid can edit this" }, 403);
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
      return jsonNoStore({ error: "Missing or invalid required fields" }, 400);
    }

    const updated = await updateExpense(id, {
      date,
      description: cleanDesc.slice(0, 200),
      amount: Math.round(numericAmount * 100) / 100,
      paidById,
      participantIds: uniqueParticipants,
    });
    if (!updated) return jsonNoStore({ error: "Expense not found" }, 404);

    const [settings, bundle] = await Promise.all([
      getSettings(),
      getDashboardBundle(user.userId, true),
    ]);

    if (settings.notificationsEnabled) {
      const payer = bundle.users.find((u) => u.id === paidById);
      const involved = Array.from(new Set([...uniqueParticipants, paidById]));
      const title = "Paybhai · Expense Updated";
      const msgBody = `${user.name} updated "${updated.description}" to ₹${updated.amount} (paid by ${payer?.name || "Someone"}).`;
      const notifyTargets = involved.filter((uid) => uid !== user.userId);
      await Promise.all([
        addMessage({
          toUserIds: involved,
          fromUserId: user.userId,
          title,
          body: msgBody,
          expenseId: updated.id,
        }),
        sendPushToUsers(notifyTargets, { title, body: msgBody, url: "/dashboard" }),
      ]);
    }

    return jsonNoStore({
      ok: true,
      expense: updated,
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

export async function DELETE(_req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  try {
    const { id } = await Promise.resolve(context.params);
    const existing = await getExpenseById(id);
    if (!existing) return jsonNoStore({ error: "Expense not found" }, 404);

    if (!user.isAdmin && existing.paidById !== user.userId) {
      return jsonNoStore({ error: "Only Admin or the person who paid can delete this" }, 403);
    }

    const removed = await deleteExpense(id);
    if (!removed) return jsonNoStore({ error: "Expense not found" }, 404);

    const [settings, bundle] = await Promise.all([
      getSettings(),
      getDashboardBundle(user.userId, true),
    ]);

    if (settings.notificationsEnabled) {
      const involved = Array.from(new Set([...removed.participantIds, removed.paidById]));
      const title = "Paybhai · Expense Deleted";
      const msgBody = `${user.name} deleted "${removed.description}" (₹${removed.amount}). Balances updated.`;
      const notifyTargets = involved.filter((uid) => uid !== user.userId);
      await Promise.all([
        addMessage({
          toUserIds: involved,
          fromUserId: user.userId,
          title,
          body: msgBody,
        }),
        sendPushToUsers(notifyTargets, { title, body: msgBody, url: "/dashboard" }),
      ]);
    }

    return jsonNoStore({
      ok: true,
      removed,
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
