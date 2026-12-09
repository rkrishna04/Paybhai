import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { neon } from "@neondatabase/serverless";
import seedData from "../../data/db.json";

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "db.json");
const TMP_DB_PATH = path.join("/tmp", "paybhai-v6-db.json");
const ACTIVE_DB_PATH = process.env.VERCEL ? TMP_DB_PATH : LOCAL_DB_PATH;

export type User = {
  id: string;
  username: string;
  password: string;
  name: string;
  isAdmin: boolean;
};

export type PublicUser = {
  id: string;
  username: string;
  name: string;
  isAdmin: boolean;
};

export type Expense = {
  id: string;
  date: string;
  description: string;
  amount: number;
  paidById: string;
  participantIds: string[];
  createdAt: string;
};

export type PaymentStatus = "pending" | "confirmed" | "rejected";

export type Payment = {
  id: string;
  date: string;
  fromId: string;
  toId: string;
  amount: number;
  note?: string;
  status: PaymentStatus;
  createdById?: string;
  confirmedById?: string;
  confirmedAt?: string;
  rejectionReason?: string;
  idempotencyKey?: string;
  createdAt: string;
};

export type Session = {
  id: string;
  userId: string;
  username: string;
  name: string;
  loginAt: string;
  logoutAt?: string;
  durationSeconds?: number;
  userAgent?: string;
};

export type Message = {
  id: string;
  toUserIds: string[];
  fromUserId: string;
  title: string;
  body: string;
  expenseId?: string;
  readBy: string[];
  createdAt: string;
};

export type PushSubscriptionRecord = {
  userId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  updatedAt: string;
};

export type DB = {
  users: User[];
  expenses: Expense[];
  payments: Payment[];
  sessions: Session[];
  messages: Message[];
  pushSubscriptions: PushSubscriptionRecord[];
  settings: { notificationsEnabled: boolean };
};

export type BreakdownItem = {
  type: "expense" | "payment";
  id: string;
  date: string;
  description: string;
  totalAmount: number;
  shareAmount: number;
  direction: "you_owe_them" | "they_owe_you" | "you_paid_them" | "they_paid_you";
  paidByName?: string;
  participantCount?: number;
};

export type PairwiseEntry = {
  otherUserId: string;
  otherUserName: string;
  amount: number;
  theyOweTotal: number;
  youOweTotal: number;
  youPaidTotal: number;
  theyPaidTotal: number;
  formulaText: string;
  breakdown: BreakdownItem[];
  pendingOutgoingAmount: number;
  pendingIncomingAmount: number;
  pendingPayments: Payment[];
  rejectedPayments: Payment[];
};

export type GroupPairwiseSettlement = {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amount: number;
  breakdown: {
    type: "expense" | "payment";
    id: string;
    date: string;
    description: string;
    amount: number;
    effect: "increases_debt" | "reduces_debt";
  }[];
};

function getConnectionString(): string | null {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    "";
  return url.trim() ? url.trim() : null;
}

export function getStorageStatus(): { mode: "neon" | "temporary"; label: string } {
  if (getConnectionString()) {
    return { mode: "neon", label: "Neon PostgreSQL (Permanent Cloud DB)" };
  }
  return { mode: "temporary", label: "Temporary Storage (Add DATABASE_URL in Vercel)" };
}

type SqlRunner = ReturnType<typeof neon>;
const globalStore = globalThis as unknown as {
  __paybhaiDBv6?: DB;
  __paybhaiSql?: SqlRunner;
  __paybhaiSchemaReady?: Promise<void>;
  __paybhaiSettingsCache?: { value: { notificationsEnabled: boolean }; expiresAt: number };
};

function getSql(): SqlRunner | null {
  const url = getConnectionString();
  if (!url) return null;
  if (!globalStore.__paybhaiSql) {
    globalStore.__paybhaiSql = neon(url);
  }
  return globalStore.__paybhaiSql;
}

function parseJsonArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String);
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? parsed.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizePaymentStatus(val: unknown): PaymentStatus {
  if (val === "pending" || val === "confirmed" || val === "rejected") {
    return val;
  }
  return "confirmed";
}

function normalizeDB(raw: Partial<DB>): DB {
  const rawPayments = Array.isArray(raw.payments) ? raw.payments : [];
  return {
    users: Array.isArray(raw.users) ? raw.users : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    payments: rawPayments.map((p) => ({
      ...p,
      status: normalizePaymentStatus((p as Partial<Payment>).status),
    })),
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    pushSubscriptions: Array.isArray(raw.pushSubscriptions) ? raw.pushSubscriptions : [],
    settings: raw.settings ?? { notificationsEnabled: true },
  };
}

function cloneSeed(): DB {
  return normalizeDB(JSON.parse(JSON.stringify(seedData)) as Partial<DB>);
}

async function ensureNeonSchema(sql: SqlRunner): Promise<void> {
  if (!globalStore.__paybhaiSchemaReady) {
    globalStore.__paybhaiSchemaReady = (async () => {
      // Batch all DDL + migrations into ONE single Neon HTTP transaction round-trip
      const [, , , , , , , , , , , , existingUsersRows] = (await sql.transaction([
        sql`
          CREATE TABLE IF NOT EXISTS paybhai_users (
            id TEXT PRIMARY KEY,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            name TEXT NOT NULL,
            is_admin BOOLEAN NOT NULL DEFAULT FALSE
          )
        `,
        sql`
          CREATE TABLE IF NOT EXISTS paybhai_expenses (
            id TEXT PRIMARY KEY,
            date TEXT NOT NULL,
            description TEXT NOT NULL,
            amount DOUBLE PRECISION NOT NULL,
            paid_by_id TEXT NOT NULL,
            participant_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
            created_at TEXT NOT NULL
          )
        `,
        sql`
          CREATE TABLE IF NOT EXISTS paybhai_payments (
            id TEXT PRIMARY KEY,
            date TEXT NOT NULL,
            from_id TEXT NOT NULL,
            to_id TEXT NOT NULL,
            amount DOUBLE PRECISION NOT NULL,
            note TEXT,
            status TEXT NOT NULL DEFAULT 'confirmed',
            created_by_id TEXT,
            confirmed_by_id TEXT,
            confirmed_at TEXT,
            rejection_reason TEXT,
            idempotency_key TEXT,
            created_at TEXT NOT NULL
          )
        `,
        sql`ALTER TABLE paybhai_payments ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'confirmed'`,
        sql`ALTER TABLE paybhai_payments ADD COLUMN IF NOT EXISTS created_by_id TEXT`,
        sql`ALTER TABLE paybhai_payments ADD COLUMN IF NOT EXISTS confirmed_by_id TEXT`,
        sql`ALTER TABLE paybhai_payments ADD COLUMN IF NOT EXISTS confirmed_at TEXT`,
        sql`ALTER TABLE paybhai_payments ADD COLUMN IF NOT EXISTS rejection_reason TEXT`,
        sql`ALTER TABLE paybhai_payments ADD COLUMN IF NOT EXISTS idempotency_key TEXT`,
        sql`
          CREATE UNIQUE INDEX IF NOT EXISTS idx_paybhai_payments_idempotency
          ON paybhai_payments (idempotency_key)
          WHERE idempotency_key IS NOT NULL
        `,
        sql`
          CREATE TABLE IF NOT EXISTS paybhai_sessions (
            id TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            username TEXT NOT NULL,
            name TEXT NOT NULL,
            login_at TEXT NOT NULL,
            logout_at TEXT,
            duration_seconds INTEGER,
            user_agent TEXT
          )
        `,
        sql`
          CREATE TABLE IF NOT EXISTS paybhai_messages (
            id TEXT PRIMARY KEY,
            to_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
            from_user_id TEXT NOT NULL,
            title TEXT NOT NULL,
            body TEXT NOT NULL,
            expense_id TEXT,
            read_by JSONB NOT NULL DEFAULT '[]'::jsonb,
            created_at TEXT NOT NULL
          )
        `,
        sql`SELECT COUNT(*)::int AS cnt FROM paybhai_users`,
      ])) as AnyRow[][];

      await sql.transaction([
        sql`
          CREATE TABLE IF NOT EXISTS paybhai_push_subscriptions (
            endpoint TEXT PRIMARY KEY,
            user_id TEXT NOT NULL,
            p256dh TEXT NOT NULL,
            auth TEXT NOT NULL,
            updated_at TEXT NOT NULL
          )
        `,
        sql`
          CREATE TABLE IF NOT EXISTS paybhai_settings (
            key TEXT PRIMARY KEY,
            value JSONB NOT NULL
          )
        `,
        sql`
          INSERT INTO paybhai_settings (key, value)
          VALUES ('notificationsEnabled', 'true'::jsonb)
          ON CONFLICT (key) DO NOTHING
        `,
      ]);

      const cnt = Number(existingUsersRows?.[0]?.cnt ?? 0);
      if (cnt === 0) {
        const seed = cloneSeed();
        if (seed.users.length > 0) {
          await sql.transaction(
            seed.users.map(
              (u) => sql`
                INSERT INTO paybhai_users (id, username, password, name, is_admin)
                VALUES (${u.id}, ${u.username}, ${u.password}, ${u.name}, ${u.isAdmin})
                ON CONFLICT (id) DO NOTHING
              `
            )
          );
        }
      }
    })().catch((err) => {
      globalStore.__paybhaiSchemaReady = undefined;
      throw err;
    });
  }
  await globalStore.__paybhaiSchemaReady;
}

// --- LOCAL / TMP FALLBACK HELPERS ---
function readLocalDB(): DB {
  if (globalStore.__paybhaiDBv6) {
    return globalStore.__paybhaiDBv6;
  }
  for (const candidate of [ACTIVE_DB_PATH, TMP_DB_PATH, LOCAL_DB_PATH]) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, "utf-8");
        const parsed = normalizeDB(JSON.parse(raw) as Partial<DB>);
        if (parsed.users.length > 0) {
          globalStore.__paybhaiDBv6 = parsed;
          return parsed;
        }
      }
    } catch {
      // Try next path
    }
  }
  const initial = cloneSeed();
  globalStore.__paybhaiDBv6 = initial;
  return initial;
}

function writeLocalDB(db: DB) {
  globalStore.__paybhaiDBv6 = db;
  const targets = process.env.VERCEL ? [TMP_DB_PATH] : [LOCAL_DB_PATH, TMP_DB_PATH];
  for (const target of targets) {
    try {
      const dir = path.dirname(target);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(target, JSON.stringify(db, null, 2), "utf-8");
      return;
    } catch {
      // Fallback
    }
  }
}

// --- ROW MAPPERS ---
type AnyRow = Record<string, unknown>;

function mapUser(r: AnyRow): User {
  return {
    id: String(r.id),
    username: String(r.username),
    password: String(r.password),
    name: String(r.name),
    isAdmin: Boolean(r.is_admin),
  };
}

function mapPublicUser(r: AnyRow): PublicUser {
  return {
    id: String(r.id),
    username: String(r.username),
    name: String(r.name),
    isAdmin: Boolean(r.is_admin),
  };
}

function mapExpense(r: AnyRow): Expense {
  return {
    id: String(r.id),
    date: String(r.date),
    description: String(r.description),
    amount: Number(r.amount),
    paidById: String(r.paid_by_id),
    participantIds: parseJsonArray(r.participant_ids),
    createdAt: String(r.created_at),
  };
}

function mapPayment(r: AnyRow): Payment {
  return {
    id: String(r.id),
    date: String(r.date),
    fromId: String(r.from_id),
    toId: String(r.to_id),
    amount: Number(r.amount),
    note: r.note ? String(r.note) : undefined,
    status: normalizePaymentStatus(r.status),
    createdById: r.created_by_id ? String(r.created_by_id) : undefined,
    confirmedById: r.confirmed_by_id ? String(r.confirmed_by_id) : undefined,
    confirmedAt: r.confirmed_at ? String(r.confirmed_at) : undefined,
    rejectionReason: r.rejection_reason ? String(r.rejection_reason) : undefined,
    idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : undefined,
    createdAt: String(r.created_at),
  };
}

function mapSession(r: AnyRow): Session {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    username: String(r.username),
    name: String(r.name),
    loginAt: String(r.login_at),
    logoutAt: r.logout_at ? String(r.logout_at) : undefined,
    durationSeconds:
      r.duration_seconds !== null && r.duration_seconds !== undefined
        ? Number(r.duration_seconds)
        : undefined,
    userAgent: r.user_agent ? String(r.user_agent) : undefined,
  };
}

function mapMessage(r: AnyRow): Message {
  return {
    id: String(r.id),
    toUserIds: parseJsonArray(r.to_user_ids),
    fromUserId: String(r.from_user_id),
    title: String(r.title),
    body: String(r.body),
    expenseId: r.expense_id ? String(r.expense_id) : undefined,
    readBy: parseJsonArray(r.read_by),
    createdAt: String(r.created_at),
  };
}

function mapPushSub(r: AnyRow): PushSubscriptionRecord {
  return {
    userId: String(r.user_id),
    endpoint: String(r.endpoint),
    keys: {
      p256dh: String(r.p256dh),
      auth: String(r.auth),
    },
    updatedAt: String(r.updated_at),
  };
}

function sortExpensesDesc(list: Expense[]): Expense[] {
  return [...list].sort((a, b) => {
    const d = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (d !== 0) return d;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

function sortPaymentsDesc(list: Payment[]): Payment[] {
  return [...list].sort((a, b) => {
    const d = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (d !== 0) return d;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

// --- USERS ---
export async function getUsers(): Promise<PublicUser[]> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT id, username, name, is_admin FROM paybhai_users ORDER BY id ASC
    `) as AnyRow[];
    return rows.map(mapPublicUser);
  }
  return readLocalDB().users.map(({ id, username, name, isAdmin }) => ({
    id,
    username,
    name,
    isAdmin,
  }));
}

export async function getUserByUsername(username: string): Promise<User | undefined> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT id, username, password, name, is_admin
      FROM paybhai_users
      WHERE LOWER(username) = LOWER(${username})
      LIMIT 1
    `) as AnyRow[];
    return rows[0] ? mapUser(rows[0]) : undefined;
  }
  return readLocalDB().users.find((u) => u.username.toLowerCase() === username.toLowerCase());
}

export async function getUserById(id: string): Promise<PublicUser | undefined> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT id, username, name, is_admin
      FROM paybhai_users
      WHERE id = ${id}
      LIMIT 1
    `) as AnyRow[];
    return rows[0] ? mapPublicUser(rows[0]) : undefined;
  }
  const u = readLocalDB().users.find((x) => x.id === id);
  return u ? { id: u.id, username: u.username, name: u.name, isAdmin: u.isAdmin } : undefined;
}

export async function addUser(data: {
  name: string;
  username: string;
  passwordHash: string;
  isAdmin?: boolean;
}): Promise<{ ok: true; user: PublicUser } | { ok: false; code: "duplicate" }> {
  const cleanName = data.name.trim();
  const cleanUsername = data.username.trim().toLowerCase();
  const isAdmin = Boolean(data.isAdmin);
  const newUser: User = {
    id: `u_${uuidv4().slice(0, 8)}`,
    username: cleanUsername,
    password: data.passwordHash,
    name: cleanName,
    isAdmin,
  };

  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const dup = (await sql`
      SELECT id FROM paybhai_users WHERE LOWER(username) = LOWER(${cleanUsername}) LIMIT 1
    `) as AnyRow[];
    if (dup[0]) return { ok: false, code: "duplicate" };

    try {
      await sql`
        INSERT INTO paybhai_users (id, username, password, name, is_admin)
        VALUES (${newUser.id}, ${newUser.username}, ${newUser.password}, ${newUser.name}, ${newUser.isAdmin})
      `;
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "23505") {
        return { ok: false, code: "duplicate" };
      }
      throw err;
    }
    return {
      ok: true,
      user: {
        id: newUser.id,
        username: newUser.username,
        name: newUser.name,
        isAdmin: newUser.isAdmin,
      },
    };
  }

  const db = readLocalDB();
  if (db.users.some((u) => u.username.toLowerCase() === cleanUsername)) {
    return { ok: false, code: "duplicate" };
  }
  db.users.push(newUser);
  writeLocalDB(db);
  return {
    ok: true,
    user: {
      id: newUser.id,
      username: newUser.username,
      name: newUser.name,
      isAdmin: newUser.isAdmin,
    },
  };
}

export async function updateUserPassword(userId: string, passwordHash: string): Promise<boolean> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      UPDATE paybhai_users SET password = ${passwordHash} WHERE id = ${userId} RETURNING id
    `) as AnyRow[];
    return Boolean(rows[0]);
  }
  const db = readLocalDB();
  const u = db.users.find((x) => x.id === userId);
  if (!u) return false;
  u.password = passwordHash;
  writeLocalDB(db);
  return true;
}

export async function removeUser(userId: string): Promise<PublicUser | null> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const [deletedRows] = (await sql.transaction([
      sql`DELETE FROM paybhai_users WHERE id = ${userId} RETURNING id, username, name, is_admin`,
      sql`DELETE FROM paybhai_sessions WHERE user_id = ${userId}`,
      sql`DELETE FROM paybhai_push_subscriptions WHERE user_id = ${userId}`,
    ])) as AnyRow[][];
    return deletedRows?.[0] ? mapPublicUser(deletedRows[0]) : null;
  }
  const db = readLocalDB();
  const idx = db.users.findIndex((u) => u.id === userId);
  if (idx === -1) return null;
  const [removed] = db.users.splice(idx, 1);
  db.sessions = db.sessions.filter((s) => s.userId !== userId);
  db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.userId !== userId);
  writeLocalDB(db);
  return {
    id: removed.id,
    username: removed.username,
    name: removed.name,
    isAdmin: removed.isAdmin,
  };
}

export async function clearAllTransactions(): Promise<void> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    await sql.transaction([
      sql`DELETE FROM paybhai_expenses`,
      sql`DELETE FROM paybhai_payments`,
      sql`DELETE FROM paybhai_messages`,
    ]);
    return;
  }
  const db = readLocalDB();
  db.expenses = [];
  db.payments = [];
  db.messages = [];
  writeLocalDB(db);
}

// --- PUSH SUBSCRIPTIONS ---
export async function savePushSubscription(
  userId: string,
  endpoint: string,
  keys: { p256dh: string; auth: string }
): Promise<void> {
  const now = new Date().toISOString();
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    await sql`
      INSERT INTO paybhai_push_subscriptions (endpoint, user_id, p256dh, auth, updated_at)
      VALUES (${endpoint}, ${userId}, ${keys.p256dh}, ${keys.auth}, ${now})
      ON CONFLICT (endpoint)
      DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, updated_at = EXCLUDED.updated_at
    `;
    return;
  }
  const db = readLocalDB();
  const idx = db.pushSubscriptions.findIndex((s) => s.endpoint === endpoint);
  const record: PushSubscriptionRecord = { userId, endpoint, keys, updatedAt: now };
  if (idx >= 0) db.pushSubscriptions[idx] = record;
  else db.pushSubscriptions.push(record);
  writeLocalDB(db);
}

export async function removePushSubscription(endpoint: string): Promise<void> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    await sql`DELETE FROM paybhai_push_subscriptions WHERE endpoint = ${endpoint}`;
    return;
  }
  const db = readLocalDB();
  db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.endpoint !== endpoint);
  writeLocalDB(db);
}

export async function getPushSubscriptionsForUsers(userIds: string[]): Promise<PushSubscriptionRecord[]> {
  if (userIds.length === 0) return [];
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT endpoint, user_id, p256dh, auth, updated_at
      FROM paybhai_push_subscriptions
      WHERE user_id = ANY(${userIds})
    `) as AnyRow[];
    return rows.map(mapPushSub);
  }
  const set = new Set(userIds);
  return readLocalDB().pushSubscriptions.filter((s) => set.has(s.userId));
}

// --- EXPENSES CRUD ---
export async function getExpenses(): Promise<Expense[]> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT id, date, description, amount, paid_by_id, participant_ids, created_at
      FROM paybhai_expenses
      ORDER BY date DESC, created_at DESC
    `) as AnyRow[];
    return rows.map(mapExpense);
  }
  return sortExpensesDesc(readLocalDB().expenses);
}

export async function getExpenseById(id: string): Promise<Expense | undefined> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT id, date, description, amount, paid_by_id, participant_ids, created_at
      FROM paybhai_expenses
      WHERE id = ${id}
      LIMIT 1
    `) as AnyRow[];
    return rows[0] ? mapExpense(rows[0]) : undefined;
  }
  return readLocalDB().expenses.find((e) => e.id === id);
}

export async function addExpense(data: {
  date: string;
  description: string;
  amount: number;
  paidById: string;
  participantIds: string[];
}): Promise<Expense> {
  const expense: Expense = { id: uuidv4(), ...data, createdAt: new Date().toISOString() };
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    await sql`
      INSERT INTO paybhai_expenses (id, date, description, amount, paid_by_id, participant_ids, created_at)
      VALUES (
        ${expense.id},
        ${expense.date},
        ${expense.description},
        ${expense.amount},
        ${expense.paidById},
        ${JSON.stringify(expense.participantIds)}::jsonb,
        ${expense.createdAt}
      )
    `;
    return expense;
  }
  const db = readLocalDB();
  db.expenses.push(expense);
  writeLocalDB(db);
  return expense;
}

export async function updateExpense(
  id: string,
  data: {
    date: string;
    description: string;
    amount: number;
    paidById: string;
    participantIds: string[];
  }
): Promise<Expense | null> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      UPDATE paybhai_expenses
      SET
        date = ${data.date},
        description = ${data.description},
        amount = ${data.amount},
        paid_by_id = ${data.paidById},
        participant_ids = ${JSON.stringify(data.participantIds)}::jsonb
      WHERE id = ${id}
      RETURNING id, date, description, amount, paid_by_id, participant_ids, created_at
    `) as AnyRow[];
    return rows[0] ? mapExpense(rows[0]) : null;
  }
  const db = readLocalDB();
  const idx = db.expenses.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  db.expenses[idx] = {
    ...db.expenses[idx],
    date: data.date,
    description: data.description,
    amount: data.amount,
    paidById: data.paidById,
    participantIds: data.participantIds,
  };
  writeLocalDB(db);
  return db.expenses[idx];
}

export async function deleteExpense(id: string): Promise<Expense | null> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      DELETE FROM paybhai_expenses
      WHERE id = ${id}
      RETURNING id, date, description, amount, paid_by_id, participant_ids, created_at
    `) as AnyRow[];
    return rows[0] ? mapExpense(rows[0]) : null;
  }
  const db = readLocalDB();
  const idx = db.expenses.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const [removed] = db.expenses.splice(idx, 1);
  writeLocalDB(db);
  return removed;
}

// --- SETTLEMENT PAYMENTS CRUD ---
export async function getPayments(): Promise<Payment[]> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT id, date, from_id, to_id, amount, note, status, created_by_id, confirmed_by_id, confirmed_at, rejection_reason, idempotency_key, created_at
      FROM paybhai_payments
      ORDER BY date DESC, created_at DESC
    `) as AnyRow[];
    return rows.map(mapPayment);
  }
  return sortPaymentsDesc(readLocalDB().payments);
}

export async function getPaymentById(id: string): Promise<Payment | undefined> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT id, date, from_id, to_id, amount, note, status, created_by_id, confirmed_by_id, confirmed_at, rejection_reason, idempotency_key, created_at
      FROM paybhai_payments
      WHERE id = ${id}
      LIMIT 1
    `) as AnyRow[];
    return rows[0] ? mapPayment(rows[0]) : undefined;
  }
  return readLocalDB().payments.find((p) => p.id === id);
}

export async function addPayment(data: {
  date: string;
  fromId: string;
  toId: string;
  amount: number;
  note?: string;
  status?: PaymentStatus;
  createdById?: string;
  confirmedById?: string;
  confirmedAt?: string;
  idempotencyKey?: string;
}): Promise<{ payment: Payment; duplicate: boolean }> {
  const cleanKey = data.idempotencyKey?.trim() || undefined;
  const status: PaymentStatus = data.status ?? "confirmed";
  const payment: Payment = {
    id: uuidv4(),
    date: data.date,
    fromId: data.fromId,
    toId: data.toId,
    amount: round2(data.amount),
    note: data.note?.trim() || undefined,
    status,
    createdById: data.createdById,
    confirmedById: data.confirmedById,
    confirmedAt: data.confirmedAt,
    idempotencyKey: cleanKey,
    createdAt: new Date().toISOString(),
  };

  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    if (cleanKey) {
      const existingRows = (await sql`
        SELECT id, date, from_id, to_id, amount, note, status, created_by_id, confirmed_by_id, confirmed_at, rejection_reason, idempotency_key, created_at
        FROM paybhai_payments
        WHERE idempotency_key = ${cleanKey}
        LIMIT 1
      `) as AnyRow[];
      if (existingRows[0]) {
        return { payment: mapPayment(existingRows[0]), duplicate: true };
      }
    }

    try {
      const inserted = (await sql`
        INSERT INTO paybhai_payments (
          id, date, from_id, to_id, amount, note, status,
          created_by_id, confirmed_by_id, confirmed_at, idempotency_key, created_at
        )
        VALUES (
          ${payment.id},
          ${payment.date},
          ${payment.fromId},
          ${payment.toId},
          ${payment.amount},
          ${payment.note ?? null},
          ${payment.status},
          ${payment.createdById ?? null},
          ${payment.confirmedById ?? null},
          ${payment.confirmedAt ?? null},
          ${payment.idempotencyKey ?? null},
          ${payment.createdAt}
        )
        RETURNING id, date, from_id, to_id, amount, note, status, created_by_id, confirmed_by_id, confirmed_at, rejection_reason, idempotency_key, created_at
      `) as AnyRow[];

      if (inserted[0]) {
        return { payment: mapPayment(inserted[0]), duplicate: false };
      }
    } catch (err: unknown) {
      if ((err as { code?: string })?.code === "23505" && cleanKey) {
        const replayRows = (await sql`
          SELECT id, date, from_id, to_id, amount, note, status, created_by_id, confirmed_by_id, confirmed_at, rejection_reason, idempotency_key, created_at
          FROM paybhai_payments
          WHERE idempotency_key = ${cleanKey}
          LIMIT 1
        `) as AnyRow[];
        if (replayRows[0]) {
          return { payment: mapPayment(replayRows[0]), duplicate: true };
        }
      }
      throw err;
    }

    return { payment, duplicate: false };
  }

  const db = readLocalDB();
  if (cleanKey) {
    const existing = db.payments.find((p) => p.idempotencyKey === cleanKey);
    if (existing) {
      return { payment: existing, duplicate: true };
    }
  }
  db.payments.unshift(payment);
  writeLocalDB(db);
  return { payment, duplicate: false };
}

export async function verifyPaymentStatus(
  id: string,
  actorId: string,
  action: "confirm" | "reject",
  rejectionReason?: string
): Promise<
  | { ok: true; payment: Payment; alreadyProcessed: boolean }
  | { ok: false; code: "not_found" | "conflict"; currentStatus?: PaymentStatus; payment?: Payment }
> {
  const targetStatus: PaymentStatus = action === "confirm" ? "confirmed" : "rejected";
  const now = new Date().toISOString();
  const cleanReason = action === "reject" ? rejectionReason?.trim() || undefined : undefined;

  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const updated = (await sql`
      UPDATE paybhai_payments
      SET
        status = ${targetStatus},
        confirmed_by_id = ${actorId},
        confirmed_at = ${now},
        rejection_reason = ${cleanReason ?? null}
      WHERE id = ${id} AND status = 'pending'
      RETURNING id, date, from_id, to_id, amount, note, status, created_by_id, confirmed_by_id, confirmed_at, rejection_reason, idempotency_key, created_at
    `) as AnyRow[];

    if (updated[0]) {
      return { ok: true, payment: mapPayment(updated[0]), alreadyProcessed: false };
    }

    const existing = await getPaymentById(id);
    if (!existing) return { ok: false, code: "not_found" };
    if (existing.status === targetStatus) {
      return { ok: true, payment: existing, alreadyProcessed: true };
    }
    return { ok: false, code: "conflict", currentStatus: existing.status, payment: existing };
  }

  const db = readLocalDB();
  const idx = db.payments.findIndex((p) => p.id === id);
  if (idx === -1) return { ok: false, code: "not_found" };
  const current = db.payments[idx];
  if (current.status === targetStatus) {
    return { ok: true, payment: current, alreadyProcessed: true };
  }
  if (current.status !== "pending") {
    return { ok: false, code: "conflict", currentStatus: current.status, payment: current };
  }
  const next: Payment = {
    ...current,
    status: targetStatus,
    confirmedById: actorId,
    confirmedAt: now,
    rejectionReason: cleanReason,
  };
  db.payments[idx] = next;
  writeLocalDB(db);
  return { ok: true, payment: next, alreadyProcessed: false };
}

export async function deletePayment(id: string): Promise<Payment | null> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      DELETE FROM paybhai_payments
      WHERE id = ${id}
      RETURNING id, date, from_id, to_id, amount, note, status, created_by_id, confirmed_by_id, confirmed_at, rejection_reason, idempotency_key, created_at
    `) as AnyRow[];
    return rows[0] ? mapPayment(rows[0]) : null;
  }
  const db = readLocalDB();
  const idx = db.payments.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const [removed] = db.payments.splice(idx, 1);
  writeLocalDB(db);
  return removed;
}

// --- SESSIONS ---
export async function startSession(
  userId: string,
  username: string,
  name: string,
  userAgent?: string
): Promise<Session> {
  const session: Session = {
    id: uuidv4(),
    userId,
    username,
    name,
    loginAt: new Date().toISOString(),
    userAgent,
  };
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    await sql`
      INSERT INTO paybhai_sessions (id, user_id, username, name, login_at, user_agent)
      VALUES (${session.id}, ${session.userId}, ${session.username}, ${session.name}, ${session.loginAt}, ${session.userAgent ?? null})
    `;
    return session;
  }
  const db = readLocalDB();
  db.sessions.unshift(session);
  if (db.sessions.length > 200) db.sessions = db.sessions.slice(0, 200);
  writeLocalDB(db);
  return session;
}

export async function endSession(sessionId: string): Promise<void> {
  const now = new Date().toISOString();
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT login_at, logout_at FROM paybhai_sessions WHERE id = ${sessionId} LIMIT 1
    `) as AnyRow[];
    if (rows[0] && !rows[0].logout_at) {
      const duration = Math.round(
        (new Date(now).getTime() - new Date(String(rows[0].login_at)).getTime()) / 1000
      );
      await sql`
        UPDATE paybhai_sessions
        SET logout_at = ${now}, duration_seconds = ${duration}
        WHERE id = ${sessionId}
      `;
    }
    return;
  }
  const db = readLocalDB();
  const s = db.sessions.find((x) => x.id === sessionId);
  if (s && !s.logoutAt) {
    s.logoutAt = now;
    s.durationSeconds = Math.round((new Date(s.logoutAt).getTime() - new Date(s.loginAt).getTime()) / 1000);
    writeLocalDB(db);
  }
}

export async function getSessions(): Promise<Session[]> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT id, user_id, username, name, login_at, logout_at, duration_seconds, user_agent
      FROM paybhai_sessions
      ORDER BY login_at DESC
      LIMIT 200
    `) as AnyRow[];
    return rows.map(mapSession);
  }
  return readLocalDB().sessions;
}

// --- SETTINGS (30s in-memory TTL cache to eliminate repeated queries) ---
export async function getSettings(): Promise<{ notificationsEnabled: boolean }> {
  const nowMs = Date.now();
  if (globalStore.__paybhaiSettingsCache && globalStore.__paybhaiSettingsCache.expiresAt > nowMs) {
    return globalStore.__paybhaiSettingsCache.value;
  }

  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT value FROM paybhai_settings WHERE key = 'notificationsEnabled' LIMIT 1
    `) as AnyRow[];
    const val = rows[0]?.value;
    const result = {
      notificationsEnabled: !(val === false || val === "false"),
    };
    globalStore.__paybhaiSettingsCache = { value: result, expiresAt: nowMs + 30_000 };
    return result;
  }
  return readLocalDB().settings;
}

export async function setNotificationsEnabled(enabled: boolean): Promise<void> {
  globalStore.__paybhaiSettingsCache = {
    value: { notificationsEnabled: enabled },
    expiresAt: Date.now() + 30_000,
  };
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    await sql`
      INSERT INTO paybhai_settings (key, value)
      VALUES ('notificationsEnabled', ${JSON.stringify(enabled)}::jsonb)
      ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
    `;
    return;
  }
  const db = readLocalDB();
  db.settings.notificationsEnabled = enabled;
  writeLocalDB(db);
}

// --- MESSAGES ---
export async function addMessage(data: {
  toUserIds: string[];
  fromUserId: string;
  title: string;
  body: string;
  expenseId?: string;
}): Promise<Message> {
  const [created] = await addMessagesBatch([data]);
  return created;
}

export async function addMessagesBatch(
  items: {
    toUserIds: string[];
    fromUserId: string;
    title: string;
    body: string;
    expenseId?: string;
  }[]
): Promise<Message[]> {
  if (items.length === 0) return [];
  const now = new Date().toISOString();
  const created: Message[] = items.map((d) => ({
    id: uuidv4(),
    ...d,
    readBy: [],
    createdAt: now,
  }));

  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    await sql.transaction(
      created.map(
        (msg) => sql`
          INSERT INTO paybhai_messages (id, to_user_ids, from_user_id, title, body, expense_id, read_by, created_at)
          VALUES (
            ${msg.id},
            ${JSON.stringify(msg.toUserIds)}::jsonb,
            ${msg.fromUserId},
            ${msg.title},
            ${msg.body},
            ${msg.expenseId ?? null},
            '[]'::jsonb,
            ${msg.createdAt}
          )
        `
      )
    );
    return created;
  }

  const db = readLocalDB();
  for (let i = created.length - 1; i >= 0; i--) {
    db.messages.unshift(created[i]);
  }
  if (db.messages.length > 300) db.messages = db.messages.slice(0, 300);
  writeLocalDB(db);
  return created;
}

export async function getMessagesForUser(userId: string): Promise<Message[]> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT id, to_user_ids, from_user_id, title, body, expense_id, read_by, created_at
      FROM paybhai_messages
      WHERE to_user_ids ? ${userId}
      ORDER BY created_at DESC
      LIMIT 60
    `) as AnyRow[];
    return rows.map(mapMessage);
  }
  return readLocalDB().messages.filter((m) => m.toUserIds.includes(userId)).slice(0, 60);
}

export async function markMessageRead(messageId: string, userId: string): Promise<void> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const rows = (await sql`
      SELECT read_by FROM paybhai_messages WHERE id = ${messageId} LIMIT 1
    `) as AnyRow[];
    if (rows[0]) {
      const readBy = parseJsonArray(rows[0].read_by);
      if (!readBy.includes(userId)) {
        readBy.push(userId);
        await sql`
          UPDATE paybhai_messages
          SET read_by = ${JSON.stringify(readBy)}::jsonb
          WHERE id = ${messageId}
        `;
      }
    }
    return;
  }
  const db = readLocalDB();
  const m = db.messages.find((x) => x.id === messageId);
  if (m && !m.readBy.includes(userId)) {
    m.readBy.push(userId);
    writeLocalDB(db);
  }
}

export async function markAllMessagesRead(userId: string): Promise<void> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    await sql`
      UPDATE paybhai_messages
      SET read_by = read_by || ${JSON.stringify([userId])}::jsonb
      WHERE to_user_ids ? ${userId} AND NOT (read_by ? ${userId})
    `;
    return;
  }
  const db = readLocalDB();
  let changed = false;
  for (const m of db.messages) {
    if (m.toUserIds.includes(userId) && !m.readBy.includes(userId)) {
      m.readBy.push(userId);
      changed = true;
    }
  }
  if (changed) writeLocalDB(db);
}

function buildFormulaText(
  otherName: string,
  theyOwe: number,
  youOwe: number,
  youPaid: number,
  theyPaid: number,
  roundedNet: number
): string {
  const parts: string[] = [];
  if (theyOwe > 0) parts.push(`${otherName} owed ₹${theyOwe}`);
  if (youOwe > 0) parts.push(`You owed ₹${youOwe}`);
  if (youPaid > 0) parts.push(`You paid ₹${youPaid}`);
  if (theyPaid > 0) parts.push(`${otherName} paid ₹${theyPaid}`);

  if (roundedNet > 0.5) {
    const left: string[] = [];
    if (theyOwe > 0) left.push(`+₹${theyOwe} (${otherName}'s share)`);
    if (youPaid > 0) left.push(`+₹${youPaid} (you sent)`);
    if (youOwe > 0) left.push(`−₹${youOwe} (your share)`);
    if (theyPaid > 0) left.push(`−₹${theyPaid} (received)`);
    return `${left.join(" ")} = Receive ₹${roundedNet}`;
  } else if (roundedNet < -0.5) {
    const left: string[] = [];
    if (youOwe > 0) left.push(`+₹${youOwe} (your share)`);
    if (theyPaid > 0) left.push(`+₹${theyPaid} (received)`);
    if (theyOwe > 0) left.push(`−₹${theyOwe} (${otherName}'s share)`);
    if (youPaid > 0) left.push(`−₹${youPaid} (already paid)`);
    return `${left.join(" ")} = Pay ₹${round2(-roundedNet)}`;
  }
  return `${parts.join(" · ")} = All Settled (₹0)`;
}

// --- PURE IN-MEMORY COMPUTE HELPERS (ZERO EXTRA DB QUERIES) ---
export function computePersonalLedger(
  userId: string,
  users: PublicUser[],
  allExpenses: Expense[],
  allPayments: Payment[]
) {
  const me = users.find((u) => u.id === userId);
  const myName = me?.name || "You";

  const myExpenses = allExpenses.filter(
    (e) => e.paidById === userId || e.participantIds.includes(userId)
  );
  const myPayments = allPayments.filter((p) => p.fromId === userId || p.toId === userId);
  const myConfirmedPayments = myPayments.filter((p) => p.status === "confirmed");
  const myPendingPayments = myPayments.filter((p) => p.status === "pending");
  const myRejectedPayments = myPayments.filter((p) => p.status === "rejected");

  const toPay: PairwiseEntry[] = [];
  const toReceive: PairwiseEntry[] = [];
  const settledWith: PairwiseEntry[] = [];

  for (const other of users) {
    if (other.id === userId) continue;

    let netWithOther = 0;
    let theyOweTotal = 0;
    let youOweTotal = 0;
    let youPaidTotal = 0;
    let theyPaidTotal = 0;
    const breakdown: BreakdownItem[] = [];

    for (const exp of myExpenses) {
      if (exp.participantIds.length === 0) continue;
      const share = exp.amount / exp.participantIds.length;

      if (exp.paidById === userId && exp.participantIds.includes(other.id)) {
        netWithOther += share;
        theyOweTotal += share;
        breakdown.push({
          type: "expense",
          id: exp.id,
          date: exp.date,
          description: exp.description,
          totalAmount: exp.amount,
          shareAmount: round2(share),
          direction: "they_owe_you",
          paidByName: myName,
          participantCount: exp.participantIds.length,
        });
      } else if (exp.paidById === other.id && exp.participantIds.includes(userId)) {
        netWithOther -= share;
        youOweTotal += share;
        breakdown.push({
          type: "expense",
          id: exp.id,
          date: exp.date,
          description: exp.description,
          totalAmount: exp.amount,
          shareAmount: round2(share),
          direction: "you_owe_them",
          paidByName: other.name,
          participantCount: exp.participantIds.length,
        });
      }
    }

    for (const pay of myConfirmedPayments) {
      if (pay.fromId === userId && pay.toId === other.id) {
        netWithOther += pay.amount;
        youPaidTotal += pay.amount;
        breakdown.push({
          type: "payment",
          id: pay.id,
          date: pay.date,
          description: pay.note ? `Paid (${pay.note})` : "Payment sent",
          totalAmount: pay.amount,
          shareAmount: round2(pay.amount),
          direction: "you_paid_them",
        });
      } else if (pay.fromId === other.id && pay.toId === userId) {
        netWithOther -= pay.amount;
        theyPaidTotal += pay.amount;
        breakdown.push({
          type: "payment",
          id: pay.id,
          date: pay.date,
          description: pay.note ? `Received (${pay.note})` : "Payment received",
          totalAmount: pay.amount,
          shareAmount: round2(pay.amount),
          direction: "they_paid_you",
        });
      }
    }

    const pairPending = myPendingPayments.filter(
      (p) =>
        (p.fromId === userId && p.toId === other.id) ||
        (p.fromId === other.id && p.toId === userId)
    );
    const pairRejected = myRejectedPayments.filter(
      (p) =>
        (p.fromId === userId && p.toId === other.id) ||
        (p.fromId === other.id && p.toId === userId)
    );

    if (breakdown.length === 0 && pairPending.length === 0 && pairRejected.length === 0) continue;

    breakdown.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

    const pendingOutgoingAmount = round2(
      pairPending
        .filter((p) => p.fromId === userId && p.toId === other.id)
        .reduce((s, p) => s + p.amount, 0)
    );
    const pendingIncomingAmount = round2(
      pairPending
        .filter((p) => p.fromId === other.id && p.toId === userId)
        .reduce((s, p) => s + p.amount, 0)
    );

    const rTheyOwe = round2(theyOweTotal);
    const rYouOwe = round2(youOweTotal);
    const rYouPaid = round2(youPaidTotal);
    const rTheyPaid = round2(theyPaidTotal);
    const roundedNet = round2(netWithOther);
    const formulaText = buildFormulaText(other.name, rTheyOwe, rYouOwe, rYouPaid, rTheyPaid, roundedNet);

    const entryBase = {
      otherUserId: other.id,
      otherUserName: other.name,
      theyOweTotal: rTheyOwe,
      youOweTotal: rYouOwe,
      youPaidTotal: rYouPaid,
      theyPaidTotal: rTheyPaid,
      formulaText,
      breakdown,
      pendingOutgoingAmount,
      pendingIncomingAmount,
      pendingPayments: pairPending,
      rejectedPayments: pairRejected,
    };

    if (roundedNet < -0.5) {
      toPay.push({ ...entryBase, amount: round2(-roundedNet) });
    } else if (roundedNet > 0.5) {
      toReceive.push({ ...entryBase, amount: roundedNet });
    } else {
      settledWith.push({ ...entryBase, amount: 0 });
    }
  }

  toPay.sort((a, b) => b.amount - a.amount);
  toReceive.sort((a, b) => b.amount - a.amount);

  let myPaid = 0;
  let myShare = 0;
  for (const exp of myExpenses) {
    if (exp.paidById === userId) myPaid += exp.amount;
    if (exp.participantIds.includes(userId) && exp.participantIds.length > 0) {
      myShare += exp.amount / exp.participantIds.length;
    }
  }

  let mySent = 0;
  let myReceived = 0;
  for (const p of myConfirmedPayments) {
    if (p.fromId === userId) mySent += p.amount;
    if (p.toId === userId) myReceived += p.amount;
  }

  const pendingToConfirm = myPendingPayments.filter((p) => p.toId === userId);
  const pendingSent = myPendingPayments.filter((p) => p.fromId === userId);
  const pendingOutgoingTotal = round2(pendingSent.reduce((s, p) => s + p.amount, 0));
  const pendingIncomingTotal = round2(pendingToConfirm.reduce((s, p) => s + p.amount, 0));

  const totalToPay = round2(toPay.reduce((s, x) => s + x.amount, 0));
  const totalToReceive = round2(toReceive.reduce((s, x) => s + x.amount, 0));

  return {
    summary: {
      myPaid: round2(myPaid),
      myShare: round2(myShare),
      mySent: round2(mySent),
      myReceived: round2(myReceived),
      totalToPay,
      totalToReceive,
      net: round2(totalToReceive - totalToPay),
      pendingOutgoingTotal,
      pendingIncomingTotal,
    },
    toPay,
    toReceive,
    settledWith,
    pendingToConfirm,
    pendingSent,
    expenses: myExpenses,
    payments: myPayments,
  };
}

export function computePersonTotals(
  users: PublicUser[],
  expenses: Expense[],
  payments: Payment[]
) {
  const totals: Record<
    string,
    { paid: number; share: number; sent: number; received: number; net: number; name: string }
  > = {};

  users.forEach((u) => {
    totals[u.id] = { paid: 0, share: 0, sent: 0, received: 0, net: 0, name: u.name };
  });

  for (const exp of expenses) {
    if (exp.participantIds.length === 0) continue;
    const share = exp.amount / exp.participantIds.length;
    if (totals[exp.paidById]) totals[exp.paidById].paid += exp.amount;
    for (const pid of exp.participantIds) {
      if (totals[pid]) totals[pid].share += share;
    }
  }

  for (const pay of payments) {
    if (pay.status !== "confirmed") continue;
    if (totals[pay.fromId]) totals[pay.fromId].sent += pay.amount;
    if (totals[pay.toId]) totals[pay.toId].received += pay.amount;
  }

  for (const id of Object.keys(totals)) {
    const t = totals[id];
    t.net = round2(t.paid - t.share + t.sent - t.received);
    t.paid = round2(t.paid);
    t.share = round2(t.share);
    t.sent = round2(t.sent);
    t.received = round2(t.received);
  }
  return totals;
}

export function computeAllPairwiseSettlements(
  users: PublicUser[],
  expenses: Expense[],
  payments: Payment[]
): GroupPairwiseSettlement[] {
  const results: GroupPairwiseSettlement[] = [];

  for (let i = 0; i < users.length; i++) {
    for (let j = i + 1; j < users.length; j++) {
      const a = users[i];
      const b = users[j];
      let aOwesB = 0;
      const items: {
        type: "expense" | "payment";
        id: string;
        date: string;
        description: string;
        amount: number;
        aOwesBDelta: number;
      }[] = [];

      for (const exp of expenses) {
        if (exp.participantIds.length === 0) continue;
        const share = exp.amount / exp.participantIds.length;
        if (exp.paidById === b.id && exp.participantIds.includes(a.id)) {
          aOwesB += share;
          items.push({
            type: "expense",
            id: exp.id,
            date: exp.date,
            description: `${exp.description} (Paid by ${b.name})`,
            amount: round2(share),
            aOwesBDelta: share,
          });
        } else if (exp.paidById === a.id && exp.participantIds.includes(b.id)) {
          aOwesB -= share;
          items.push({
            type: "expense",
            id: exp.id,
            date: exp.date,
            description: `${exp.description} (Paid by ${a.name})`,
            amount: round2(share),
            aOwesBDelta: -share,
          });
        }
      }

      for (const pay of payments) {
        if (pay.status !== "confirmed") continue;
        if (pay.fromId === a.id && pay.toId === b.id) {
          aOwesB -= pay.amount;
          items.push({
            type: "payment",
            id: pay.id,
            date: pay.date,
            description: `${a.name} paid ${b.name}${pay.note ? ` (${pay.note})` : ""}`,
            amount: round2(pay.amount),
            aOwesBDelta: -pay.amount,
          });
        } else if (pay.fromId === b.id && pay.toId === a.id) {
          aOwesB += pay.amount;
          items.push({
            type: "payment",
            id: pay.id,
            date: pay.date,
            description: `${b.name} paid ${a.name}${pay.note ? ` (${pay.note})` : ""}`,
            amount: round2(pay.amount),
            aOwesBDelta: pay.amount,
          });
        }
      }

      const rounded = round2(aOwesB);
      if (Math.abs(rounded) > 0.5) {
        const from = rounded > 0 ? a : b;
        const to = rounded > 0 ? b : a;
        const sign = rounded > 0 ? 1 : -1;
        results.push({
          fromId: from.id,
          fromName: from.name,
          toId: to.id,
          toName: to.name,
          amount: round2(Math.abs(rounded)),
          breakdown: items
            .sort((x, y) => new Date(y.date).getTime() - new Date(x.date).getTime())
            .map((it) => ({
              type: it.type,
              id: it.id,
              date: it.date,
              description: it.description,
              amount: it.amount,
              effect: it.aOwesBDelta * sign > 0 ? "increases_debt" : "reduces_debt",
            })),
        });
      }
    }
  }

  return results.sort((a, b) => b.amount - a.amount);
}

// --- SINGLE-ROUND-TRIP SNAPSHOT & DASHBOARD BUNDLE ---
export async function getLedgerSnapshot(): Promise<{
  users: PublicUser[];
  expenses: Expense[];
  payments: Payment[];
}> {
  const sql = getSql();
  if (sql) {
    await ensureNeonSchema(sql);
    const [uRows, eRows, pRows] = (await sql.transaction([
      sql`SELECT id, username, name, is_admin FROM paybhai_users ORDER BY id ASC`,
      sql`SELECT id, date, description, amount, paid_by_id, participant_ids, created_at FROM paybhai_expenses ORDER BY date DESC, created_at DESC`,
      sql`SELECT id, date, from_id, to_id, amount, note, status, created_by_id, confirmed_by_id, confirmed_at, rejection_reason, idempotency_key, created_at FROM paybhai_payments ORDER BY date DESC, created_at DESC`,
    ])) as AnyRow[][];
    return {
      users: (uRows || []).map(mapPublicUser),
      expenses: (eRows || []).map(mapExpense),
      payments: (pRows || []).map(mapPayment),
    };
  }
  const db = readLocalDB();
  return {
    users: db.users.map(({ id, username, name, isAdmin }) => ({
      id,
      username,
      name,
      isAdmin,
    })),
    expenses: sortExpensesDesc(db.expenses),
    payments: sortPaymentsDesc(db.payments),
  };
}

export async function getDashboardBundle(
  userId: string,
  includeMessages = true
): Promise<{
  activeUser: PublicUser | null;
  users: PublicUser[];
  myLedger: ReturnType<typeof computePersonalLedger> | null;
  adminOverview: {
    expenses: Expense[];
    payments: Payment[];
    totals: ReturnType<typeof computePersonTotals>;
    settlements: GroupPairwiseSettlement[];
  } | null;
  messages: Message[];
}> {
  const sql = getSql();
  let users: PublicUser[];
  let expenses: Expense[];
  let payments: Payment[];
  let messages: Message[] = [];

  if (sql) {
    await ensureNeonSchema(sql);
    const queries = [
      sql`SELECT id, username, name, is_admin FROM paybhai_users ORDER BY id ASC`,
      sql`SELECT id, date, description, amount, paid_by_id, participant_ids, created_at FROM paybhai_expenses ORDER BY date DESC, created_at DESC`,
      sql`SELECT id, date, from_id, to_id, amount, note, status, created_by_id, confirmed_by_id, confirmed_at, rejection_reason, idempotency_key, created_at FROM paybhai_payments ORDER BY date DESC, created_at DESC`,
    ];
    if (includeMessages) {
      queries.push(
        sql`SELECT id, to_user_ids, from_user_id, title, body, expense_id, read_by, created_at FROM paybhai_messages WHERE to_user_ids ? ${userId} ORDER BY created_at DESC LIMIT 60`
      );
    }
    const results = (await sql.transaction(queries)) as AnyRow[][];
    users = (results[0] || []).map(mapPublicUser);
    expenses = (results[1] || []).map(mapExpense);
    payments = (results[2] || []).map(mapPayment);
    if (includeMessages) {
      messages = (results[3] || []).map(mapMessage);
    }
  } else {
    const db = readLocalDB();
    users = db.users.map(({ id, username, name, isAdmin }) => ({
      id,
      username,
      name,
      isAdmin,
    }));
    expenses = sortExpensesDesc(db.expenses);
    payments = sortPaymentsDesc(db.payments);
    if (includeMessages) {
      messages = db.messages.filter((m) => m.toUserIds.includes(userId)).slice(0, 60);
    }
  }

  const activeUser = users.find((u) => u.id === userId) || null;
  if (!activeUser) {
    return { activeUser: null, users: [], myLedger: null, adminOverview: null, messages: [] };
  }

  const myLedger = computePersonalLedger(userId, users, expenses, payments);
  const adminOverview = activeUser.isAdmin
    ? {
        expenses,
        payments,
        totals: computePersonTotals(users, expenses, payments),
        settlements: computeAllPairwiseSettlements(users, expenses, payments),
      }
    : null;

  return { activeUser, users, myLedger, adminOverview, messages };
}

export async function getPersonalLedger(userId: string) {
  const { users, expenses, payments } = await getLedgerSnapshot();
  return computePersonalLedger(userId, users, expenses, payments);
}

export async function getPersonTotals() {
  const { users, expenses, payments } = await getLedgerSnapshot();
  return computePersonTotals(users, expenses, payments);
}

export async function getAllPairwiseSettlements(): Promise<GroupPairwiseSettlement[]> {
  const { users, expenses, payments } = await getLedgerSnapshot();
  return computeAllPairwiseSettlements(users, expenses, payments);
}
