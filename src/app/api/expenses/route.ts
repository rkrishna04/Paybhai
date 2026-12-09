import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getPersonalLedger,
  getExpenses,
  addExpense,
  getPayments,
  getUsers,
  getPersonTotals,
  getAllPairwiseSettlements,
  getSettings,
  addMessage,
} from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [myLedger, allUsers] = await Promise.all([
    getPersonalLedger(user.userId),
    getUsers(),
  ]);
  const users = allUsers.map((u) => ({ id: u.id, name: u.name, isAdmin: u.isAdmin }));

  if (user.isAdmin) {
    const [expenses, payments, totals, settlements] = await Promise.all([
      getExpenses(),
      getPayments(),
      getPersonTotals(),
      getAllPairwiseSettlements(),
    ]);
    return NextResponse.json({
      myLedger,
      users,
      adminOverview: { expenses, payments, totals, settlements },
    });
  }

  return NextResponse.json({ myLedger, users });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
      return NextResponse.json({ error: "Missing or invalid required fields" }, { status: 400 });
    }

    if (!user.isAdmin && paidById !== user.userId && !uniqueParticipants.includes(user.userId)) {
      return NextResponse.json(
        { error: "You can only add expenses that involve you" },
        { status: 403 }
      );
    }

    const expense = await addExpense({
      date,
      description: cleanDesc.slice(0, 200),
      amount: Math.round(numericAmount * 100) / 100,
      paidById,
      participantIds: uniqueParticipants,
    });

    const settings = await getSettings();
    if (settings.notificationsEnabled) {
      const users = await getUsers();
      const payer = users.find((u) => u.id === paidById);
      const share = Math.round((expense.amount / uniqueParticipants.length) * 100) / 100;
      const involvedIds = Array.from(new Set([...uniqueParticipants, paidById]));
      const notifyTargets = involvedIds.filter((id) => id !== user.userId);

      for (const targetId of involvedIds) {
        const ledger = await getPersonalLedger(targetId);
        const payEntry = ledger.toPay.find((x) => x.otherUserId === paidById);
        const recEntry = ledger.toReceive.find((x) => x.otherUserId === paidById);

        let statusNote = "";
        if (targetId !== paidById) {
          if (payEntry) {
            statusNote = ` Updated hisab: Pay ₹${payEntry.amount} to ${payer?.name || "them"}.`;
          } else if (recEntry) {
            statusNote = ` Updated hisab: Receive ₹${recEntry.amount} from ${payer?.name || "them"}.`;
          } else {
            statusNote = ` Updated hisab with ${payer?.name || "them"}: All Settled (₹0)!`;
          }
        }

        const title = `Paybhai · ₹${amount} (${expense.description})`;
        const msgBody = `${payer?.name || "Someone"} paid ₹${amount} for "${expense.description}" (Share: ₹${share} each).${statusNote}`;

        await addMessage({
          toUserIds: [targetId],
          fromUserId: user.userId,
          title,
          body: msgBody,
          expenseId: expense.id,
        });

        if (notifyTargets.includes(targetId)) {
          await sendPushToUsers([targetId], {
            title,
            body: msgBody,
            url: "/dashboard",
            tag: `expense-${expense.id}-${targetId}`,
          });
        }
      }
    }
    return NextResponse.json({ ok: true, expense });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
