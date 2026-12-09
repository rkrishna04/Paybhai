import { NextRequest } from "next/server";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import { addUser, getUsers, removeUser, updateUserPassword } from "@/lib/db";
import { jsonNoStore } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]?$/i;

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  if (!user.isAdmin) return jsonNoStore({ error: "Admin only" }, 403);
  const users = await getUsers();
  return jsonNoStore({ users });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  if (!user.isAdmin) return jsonNoStore({ error: "Admin only" }, 403);

  try {
    const body = await req.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (name.length < 2 || name.length > 60) {
      return jsonNoStore({ error: "Name must be 2 to 60 characters" }, 400);
    }
    if (!USERNAME_RE.test(username)) {
      return jsonNoStore(
        { error: "Username must be 2–30 characters (letters, numbers, ., _, -)" },
        400
      );
    }
    if (password.length < 4 || password.length > 100) {
      return jsonNoStore({ error: "Password must be at least 4 characters" }, 400);
    }

    const passwordHash = await hashPassword(password);
    const created = await addUser({
      name,
      username,
      passwordHash,
      isAdmin: false,
    });

    if (!created.ok) {
      return jsonNoStore({ error: "Username already exists" }, 409);
    }

    const users = await getUsers();
    return jsonNoStore({ ok: true, user: created.user, users });
  } catch (e) {
    console.error(e);
    return jsonNoStore({ error: "Server error" }, 500);
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  if (!user.isAdmin) return jsonNoStore({ error: "Admin only" }, 403);

  try {
    const body = await req.json();
    const targetUserId = typeof body?.userId === "string" ? body.userId : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!targetUserId || password.length < 4 || password.length > 100) {
      return jsonNoStore({ error: "Valid user and password (min 4 chars) required" }, 400);
    }

    const passwordHash = await hashPassword(password);
    const updated = await updateUserPassword(targetUserId, passwordHash);
    if (!updated) {
      return jsonNoStore({ error: "User not found" }, 404);
    }
    return jsonNoStore({ ok: true });
  } catch (e) {
    console.error(e);
    return jsonNoStore({ error: "Server error" }, 500);
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ error: "Unauthorized" }, 401);
  if (!user.isAdmin) return jsonNoStore({ error: "Admin only" }, 403);

  try {
    const urlId = req.nextUrl.searchParams.get("id") || "";
    let targetId = urlId;
    if (!targetId) {
      const body = await req.json().catch(() => ({}));
      if (typeof body?.userId === "string") targetId = body.userId;
    }

    if (!targetId) {
      return jsonNoStore({ error: "User ID required" }, 400);
    }
    if (targetId === user.userId) {
      return jsonNoStore({ error: "You cannot remove your own Admin account" }, 400);
    }

    const removed = await removeUser(targetId);
    if (!removed) {
      return jsonNoStore({ error: "User not found" }, 404);
    }
    const users = await getUsers();
    return jsonNoStore({ ok: true, removed, users });
  } catch (e) {
    console.error(e);
    return jsonNoStore({ error: "Server error" }, 500);
  }
}
