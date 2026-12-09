import { getCurrentUser } from "@/lib/auth";
import { getUserById } from "@/lib/db";
import { jsonNoStore } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return jsonNoStore({ user: null }, 401);
  const existing = await getUserById(user.userId);
  if (!existing) {
    const res = jsonNoStore({ user: null }, 401);
    res.cookies.delete("token");
    return res;
  }
  return jsonNoStore({
    user: {
      userId: existing.id,
      username: existing.username,
      name: existing.name,
      isAdmin: existing.isAdmin,
    },
  });
}
