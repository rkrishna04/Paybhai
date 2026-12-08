import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sendPushToUsers } from "@/lib/push";

export const runtime = "nodejs";

export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const result = await sendPushToUsers([user.userId], {
    title: "Paybhai Alert Active ✓",
    body: `Hi ${user.name}! Expense & payment updates will pop up right here on your phone.`,
    url: "/dashboard",
    tag: "paybhai-test",
  });

  return NextResponse.json({ ok: true, ...result });
}
