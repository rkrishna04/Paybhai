import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getPaymentById,
  verifyPaymentStatus,
  deletePayment,
  getUsers,
  getSettings,
  addMessage,
} from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";

export const runtime = "nodejs";

export async function PATCH(req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const { id } = await Promise.resolve(context.params);
    const body = await req.json();
    const action = body?.action;
    const reason = typeof body?.reason === "string" ? body.reason.slice(0, 180) : undefined;

    if (action !== "confirm" && action !== "reject") {
      return NextResponse.json({ error: "Invalid verification action" }, { status: 400 });
    }

    const existing = await getPaymentById(id);
    if (!existing) return NextResponse.json({ error: "Payment not found" }, { status: 404 });

    // Only the receiver (toId) can verify receipt; sender cannot self-confirm.
    const canVerify =
      existing.toId === user.userId || (user.isAdmin && existing.fromId !== user.userId);
    if (!canVerify) {
      return NextResponse.json(
        { error: "Only the receiver can verify receipt of this payment" },
        { status: 403 }
      );
    }

    const result = await verifyPaymentStatus(id, user.userId, action, reason);
    if (!result.ok) {
      if (result.code === "not_found") {
        return NextResponse.json({ error: "Payment not found" }, { status: 404 });
      }
      return NextResponse.json(
        {
          error: `Payment was already ${result.currentStatus}`,
          currentStatus: result.currentStatus,
          payment: result.payment,
        },
        { status: 409 }
      );
    }

    if (!result.alreadyProcessed) {
      const settings = await getSettings();
      if (settings.notificationsEnabled) {
        const users = await getUsers();
        const toUser = users.find((u) => u.id === existing.toId);
        const receiverName = toUser?.name || user.name;
        if (action === "confirm") {
          const title = `Paybhai · ₹${result.payment.amount} Confirmed ✓`;
          const msgBody = `${receiverName} confirmed receiving ₹${result.payment.amount} from you. Settled!`;
          await addMessage({
            toUserIds: [existing.fromId],
            fromUserId: user.userId,
            title,
            body: msgBody,
          });
          if (existing.fromId !== user.userId) {
            await sendPushToUsers([existing.fromId], {
              title,
              body: msgBody,
              url: "/dashboard",
              tag: `pay-verified-${result.payment.id}`,
            });
          }
        } else {
          const title = `Paybhai · ₹${result.payment.amount} Not Received`;
          const msgBody = `${receiverName} marked ₹${result.payment.amount} as not received${
            result.payment.rejectionReason ? ` (${result.payment.rejectionReason})` : ""
          }. Please verify your transaction.`;
          await addMessage({
            toUserIds: [existing.fromId],
            fromUserId: user.userId,
            title,
            body: msgBody,
          });
          if (existing.fromId !== user.userId) {
            await sendPushToUsers([existing.fromId], {
              title,
              body: msgBody,
              url: "/dashboard",
              tag: `pay-rejected-${result.payment.id}`,
            });
          }
        }
      }
    }

    return NextResponse.json({
      ok: true,
      payment: result.payment,
      alreadyProcessed: result.alreadyProcessed,
    });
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
    const existing = await getPaymentById(id);
    if (!existing) return NextResponse.json({ error: "Payment not found" }, { status: 404 });

    if (!user.isAdmin && existing.fromId !== user.userId && existing.toId !== user.userId) {
      return NextResponse.json({ error: "Only Admin or involved users can delete this payment" }, { status: 403 });
    }

    const removed = await deletePayment(id);
    if (!removed) return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    return NextResponse.json({ ok: true, removed });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
