import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  addMessage,
  deletePayment,
  getDashboardBundle,
  getPaymentById,
  getSettings,
  verifyPaymentStatus,
} from "@/lib/db";
import { sendPushToUsers } from "@/lib/push";
import { jsonNoStore } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: NextRequest, context: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  try {
    const { id } = await Promise.resolve(context.params);
    const body = await req.json();
    const action = body?.action;
    const reason = typeof body?.reason === "string" ? body.reason.slice(0, 180) : undefined;

    if (action !== "confirm" && action !== "reject") {
      return jsonNoStore({ error: "Invalid verification action" }, 400);
    }

    const existing = await getPaymentById(id);
    if (!existing) return jsonNoStore({ error: "Payment not found" }, 404);

    // Only the receiver (toId) can verify receipt; sender cannot self-confirm.
    const canVerify =
      existing.toId === user.userId || (user.isAdmin && existing.fromId !== user.userId);
    if (!canVerify) {
      return jsonNoStore(
        { error: "Only the receiver can verify receipt of this payment" },
        403
      );
    }

    const result = await verifyPaymentStatus(id, user.userId, action, reason);
    if (!result.ok) {
      if (result.code === "not_found") {
        return jsonNoStore({ error: "Payment not found" }, 404);
      }
      return jsonNoStore(
        {
          error: `Payment was already ${result.currentStatus}`,
          currentStatus: result.currentStatus,
          payment: result.payment,
        },
        409
      );
    }

    const [settings, bundle] = await Promise.all([
      getSettings(),
      getDashboardBundle(user.userId, true),
    ]);

    if (!result.alreadyProcessed && settings.notificationsEnabled) {
      const toUser = bundle.users.find((u) => u.id === existing.toId);
      const receiverName = toUser?.name || user.name;
      if (action === "confirm") {
        const title = `Paybhai · ₹${result.payment.amount} Confirmed ✓`;
        const msgBody = `${receiverName} confirmed receiving ₹${result.payment.amount} from you. Settled!`;
        await Promise.all([
          addMessage({
            toUserIds: [existing.fromId],
            fromUserId: user.userId,
            title,
            body: msgBody,
          }),
          existing.fromId !== user.userId
            ? sendPushToUsers([existing.fromId], {
                title,
                body: msgBody,
                url: "/dashboard",
                tag: `pay-verified-${result.payment.id}`,
              })
            : Promise.resolve(),
        ]);
      } else {
        const title = `Paybhai · ₹${result.payment.amount} Not Received`;
        const msgBody = `${receiverName} marked ₹${result.payment.amount} as not received${
          result.payment.rejectionReason ? ` (${result.payment.rejectionReason})` : ""
        }. Please verify your transaction.`;
        await Promise.all([
          addMessage({
            toUserIds: [existing.fromId],
            fromUserId: user.userId,
            title,
            body: msgBody,
          }),
          existing.fromId !== user.userId
            ? sendPushToUsers([existing.fromId], {
                title,
                body: msgBody,
                url: "/dashboard",
                tag: `pay-rejected-${result.payment.id}`,
              })
            : Promise.resolve(),
        ]);
      }
    }

    return jsonNoStore({
      ok: true,
      payment: result.payment,
      alreadyProcessed: result.alreadyProcessed,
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
    const existing = await getPaymentById(id);
    if (!existing) return jsonNoStore({ error: "Payment not found" }, 404);

    if (!user.isAdmin && existing.fromId !== user.userId && existing.toId !== user.userId) {
      return jsonNoStore({ error: "Only Admin or involved users can delete this payment" }, 403);
    }

    const removed = await deletePayment(id);
    if (!removed) return jsonNoStore({ error: "Payment not found" }, 404);

    const bundle = await getDashboardBundle(user.userId, true);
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
