import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPaymentById, deletePayment } from "@/lib/db";

export const runtime = "nodejs";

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
