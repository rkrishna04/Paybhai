import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getSessions,
  getSettings,
  setNotificationsEnabled,
  getUsers,
  clearAllTransactions,
  getStorageStatus,
} from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const [sessions, settings, users] = await Promise.all([
    getSessions(),
    getSettings(),
    getUsers(),
  ]);
  return NextResponse.json({
    sessions,
    settings,
    storage: getStorageStatus(),
    users: users.map((u) => ({ id: u.id, name: u.name, username: u.username, isAdmin: u.isAdmin })),
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const body = await req.json();
  if (typeof body.notificationsEnabled === "boolean") {
    await setNotificationsEnabled(body.notificationsEnabled);
  }
  const settings = await getSettings();
  return NextResponse.json({ ok: true, settings });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) return NextResponse.json({ error: "Admin only" }, { status: 403 });
  await clearAllTransactions();
  return NextResponse.json({ ok: true });
}
