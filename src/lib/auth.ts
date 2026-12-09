import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { getUserByUsername, startSession, endSession } from "./db";

const SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || "godhra-expenses-secret-key-change-in-prod-2026"
);

export type SessionPayload = {
  userId: string;
  username: string;
  name: string;
  isAdmin: boolean;
  sessionId: string;
};

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 8);
}

export async function verifyPassword(plain: string, stored: string): Promise<boolean> {
  if (stored.startsWith("$2a$") || stored.startsWith("$2b$") || stored.startsWith("$2y$")) {
    return bcrypt.compare(plain, stored);
  }
  return stored === plain;
}

export async function createToken(payload: SessionPayload) {
  return new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(SECRET);
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET);
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function login(username: string, password: string, userAgent?: string) {
  const user = await getUserByUsername(username);
  if (!user || !(await verifyPassword(password, user.password))) {
    return { ok: false as const, error: "Invalid username or password" };
  }
  const session = await startSession(user.id, user.username, user.name, userAgent);
  const payload: SessionPayload = {
    userId: user.id,
    username: user.username,
    name: user.name,
    isAdmin: user.isAdmin,
    sessionId: session.id,
  };
  const token = await createToken(payload);
  return { ok: true as const, token, user: payload };
}

export async function logout() {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (token) {
    const payload = await verifyToken(token);
    if (payload?.sessionId) await endSession(payload.sessionId);
  }
  cookieStore.delete("token");
}

export async function getCurrentUser(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get("token")?.value;
  if (!token) return null;
  return verifyToken(token);
}
