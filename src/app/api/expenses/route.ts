import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  addExpense,
  addMessagesBatch,
  computePersonalLedger,
  getDashboardBundle,
  getSettings,
} from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";
import { jsonNoStore } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);

  const bundle = await getDashboardBundle(user.userId, true);
  if (!bundle.activeUser) {
    const res = jsonNoStore({ error: "Account not found" }, 401);
    res.cookies.delete("token");
    return res;
  }

  return jsonNoStore({
    user: {
      userId: bundle.activeUser.id,
      username: bundle.activeUser.username,
      name: bundle.activeUser.name,
      isAdmin: bundle.activeUser.isAdmin,
    },
    users: bundle.users,
    myLedger: bundle.myLedger,
    adminOverview: bundle.adminOverview,
    messages: bundle.messages,
  });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  try {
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

    if (!user.isAdmin && paidById !== user.userId && !uniqueParticipants.includes(user.userId)) {
      return jsonNoStore({ error: "You can only add expenses that involve you" }, 403);
    }

    const expense = await addExpense({
      date,
      description: cleanDesc.slice(0, 200),
      amount: Math.round(numericAmount * 100) / 100,
      paidById,
      participantIds: uniqueParticipants,
    });

    const [settings, bundle] = await Promise.all([
      getSettings(),
      getDashboardBundle(user.userId, true),
    ]);

    if (settings.notificationsEnabled && bundle.users.length > 0) {
      const payer = bundle.users.find((u) => u.id === paidById);
      const share = Math.round((expense.amount / uniqueParticipants.length) * 100) / 100;
      const involvedIds = Array.from(new Set([...uniqueParticipants, paidById]));
      const notifyTargets = involvedIds.filter((id) => id !== user.userId);
      const allExp = bundle.adminOverview?.expenses ?? bundle.myLedger?.expenses ?? [];
      const allPay = bundle.adminOverview?.payments ?? bundle.myLedger?.payments ?? [];

      const title = `Paybhai · ₹${expense.amount} (${expense.description})`;
      const messagesToCreate = involvedIds.map((targetId) => {
        let statusNote = "";
        if (targetId !== paidById) {
          const targetLedger = computePersonalLedger(targetId, bundle.users, allExp, allPay);
          const payEntry = targetLedger.toPay.find((x) => x.otherUserId === paidById);
          const recEntry = targetLedger.toReceive.find((x) => x.otherUserId === paidById);
          if (payEntry) {
            statusNote = ` Updated hisab: Pay ₹${payEntry.amount} to ${payer?.name || "them"}.`;
          } else if (recEntry) {
            statusNote = ` Updated hisab: Receive ₹${recEntry.amount} from ${payer?.name || "them"}.`;
          } else {
            statusNote = ` Updated hisab with ${payer?.name || "them"}: All Settled (₹0)!`;
          }
        }
        return {
          toUserIds: [targetId],
          fromUserId: user.userId,
          title,
          body: `${payer?.name || "Someone"} paid ₹${expense.amount} for "${expense.description}" (Share: ₹${share} each).${statusNote}`,
          expenseId: expense.id,
        };
      });

      await Promise.all([
        addMessagesBatch(messagesToCreate),
        sendPushToUsers(notifyTargets, {
          title,
          body: `${payer?.name || "Someone"} paid ₹${expense.amount} for "${expense.description}" (Share: ₹${share} each).`,
          url: "/dashboard",
          tag: `expense-${expense.id}`,
        }),
      ]);
    }

    return jsonNoStore({
      ok: true,
      expense,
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
