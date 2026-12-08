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

  const myLedger = getPersonalLedger(user.userId);
  const users = getUsers().map((u) => ({ id: u.id, name: u.name, isAdmin: u.isAdmin }));

  if (user.isAdmin) {
    return NextResponse.json({
      myLedger,
      users,
      adminOverview: {
        expenses: getExpenses(),
        payments: getPayments(),
        totals: getPersonTotals(),
        settlements: getAllPairwiseSettlements(),
      },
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
    if (!date || !description || !amount || Number(amount) <= 0 || !paidById || !participantIds?.length) {
      return NextResponse.json({ error: "Missing or invalid required fields" }, { status: 400 });
    }

    if (!user.isAdmin && paidById !== user.userId && !participantIds.includes(user.userId)) {
      return NextResponse.json(
        { error: "You can only add expenses that involve you" },
        { status: 403 }
      );
    }

    const expense = addExpense({
      date,
      description: String(description).trim(),
      amount: Number(amount),
      paidById,
      participantIds,
    });

    const settings = getSettings();
    if (settings.notificationsEnabled) {
      const users = getUsers();
      const payer = users.find((u) => u.id === paidById);
      const share = Math.round((Number(amount) / participantIds.length) * 100) / 100;
      const involvedIds = Array.from(new Set([...participantIds, paidById]));
      const notifyTargets = involvedIds.filter((id) => id !== user.userId);

      // Save in-app message + send personalized +/- Push Notification to each involved person
      for (const targetId of involvedIds) {
        const ledger = getPersonalLedger(targetId);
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

        addMessage({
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
