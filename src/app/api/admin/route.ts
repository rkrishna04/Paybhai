import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getSessions, getSettings, setNotificationsEnabled, getUsers, clearAllTransactions } from "@/lib/db";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!user.isAdmin) return NextResponse.json({ error: "Admin only" }, { status: 403 });
  return NextResponse.json({
    sessions: getSessions(),
    settings: getSettings(),
    users: getUsers().map((u) => ({ id: u.id, name: u.name, username: u.username, isAdmin: u.isAdmin })),
  });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const body = await req.json();
  if (typeof body.notificationsEnabled === "boolean") {
    setNotificationsEnabled(body.notificationsEnabled);
  }
  return NextResponse.json({ ok: true, settings: getSettings() });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) return NextResponse.json({ error: "Admin only" }, { status: 403 });
  clearAllTransactions();
  return NextResponse.json({ ok: true });
}
