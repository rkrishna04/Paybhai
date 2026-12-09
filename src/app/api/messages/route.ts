import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getMessagesForUser, markAllMessagesRead, markMessageRead } from "@/lib/db";
import { jsonNoStore } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  const messages = await getMessagesForUser(user.userId);
  return jsonNoStore({ messages });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  const body = await req.json().catch(() => ({}));
  if (body.markAllRead) {
    await markAllMessagesRead(user.userId);
  } else if (body.messageId) {
    await markMessageRead(String(body.messageId), user.userId);
  }
  return jsonNoStore({ ok: true });
}
