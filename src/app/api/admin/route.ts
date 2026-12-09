import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  clearAllTransactions,
  getSessions,
  getSettings,
  getStorageStatus,
  getUsers,
  setNotificationsEnabled,
} from "@/lib/db";
import { jsonNoStore } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  if (!user.isAdmin) return jsonNoStore({ error: "Admin only" }, 403);
  const [sessions, settings, users] = await Promise.all([
    getSessions(),
    getSettings(),
    getUsers(),
  ]);
  return jsonNoStore({
    sessions,
    settings,
    storage: getStorageStatus(),
    users,
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) return jsonNoStore({ error: "Admin only" }, 403);
  const body = await req.json();
  if (typeof body.notificationsEnabled === "boolean") {
    await setNotificationsEnabled(body.notificationsEnabled);
  }
  const settings = await getSettings();
  return jsonNoStore({ ok: true, settings });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) return jsonNoStore({ error: "Admin only" }, 403);
  await clearAllTransactions();
  return jsonNoStore({ ok: true });
}
