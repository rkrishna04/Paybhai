import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import seedData from "../../data/db.json";

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "db.json");
const TMP_DB_PATH = path.join("/tmp", "paybhai-db.json");
const ACTIVE_DB_PATH = process.env.VERCEL ? TMP_DB_PATH : LOCAL_DB_PATH;

export type User = {
  id: string;
  username: string;
  password: string;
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

export type Payment = {
  id: string;
  date: string;
  fromId: string;
  toId: string;
  amount: number;
  note?: string;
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

export type DB = {
  users: User[];
  expenses: Expense[];
  payments: Payment[];
  sessions: Session[];
  messages: Message[];
  settings: { notificationsEnabled: boolean };
};

const globalStore = globalThis as unknown as { __paybhaiDB?: DB };

function normalizeDB(raw: Partial<DB>): DB {
  return {
    users: Array.isArray(raw.users) ? raw.users : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    payments: Array.isArray(raw.payments) ? raw.payments : [],
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    settings: raw.settings ?? { notificationsEnabled: true },
  };
}

function cloneSeed(): DB {
  return normalizeDB(JSON.parse(JSON.stringify(seedData)) as Partial<DB>);
}

function readDB(): DB {
  if (globalStore.__paybhaiDB) {
    return globalStore.__paybhaiDB;
  }
  for (const candidate of [ACTIVE_DB_PATH, TMP_DB_PATH, LOCAL_DB_PATH]) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, "utf-8");
        const parsed = normalizeDB(JSON.parse(raw) as Partial<DB>);
        if (parsed.users.length > 0) {
          globalStore.__paybhaiDB = parsed;
          return parsed;
        }
      }
    } catch {
      // Try next path
    }
  }
  const initial = cloneSeed();
  globalStore.__paybhaiDB = initial;
  return initial;
}

function writeDB(db: DB) {
  globalStore.__paybhaiDB = db;
  const targets = process.env.VERCEL ? [TMP_DB_PATH] : [LOCAL_DB_PATH, TMP_DB_PATH];
  for (const target of targets) {
    try {
      const dir = path.dirname(target);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(target, JSON.stringify(db, null, 2), "utf-8");
      return;
    } catch {
      // Fallback to next writable location
    }
  }
}

export function getDB(): DB {
  return readDB();
}
export function getUsers(): User[] {
  return readDB().users;
}
export function getUserByUsername(username: string): User | undefined {
  return readDB().users.find((u) => u.username.toLowerCase() === username.toLowerCase());
}
export function getUserById(id: string): User | undefined {
  return readDB().users.find((u) => u.id === id);
}

// --- EXPENSES CRUD ---
export function getExpenses(): Expense[] {
  return [...readDB().expenses].sort((a, b) => {
    const d = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (d !== 0) return d;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function addExpense(data: {
  date: string;
  description: string;
  amount: number;
  paidById: string;
  participantIds: string[];
}): Expense {
  const db = readDB();
  const expense: Expense = { id: uuidv4(), ...data, createdAt: new Date().toISOString() };
  db.expenses.push(expense);
  writeDB(db);
  return expense;
}

export function updateExpense(
  id: string,
  data: {
    date: string;
    description: string;
    amount: number;
    paidById: string;
    participantIds: string[];
  }
): Expense | null {
  const db = readDB();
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
  writeDB(db);
  return db.expenses[idx];
}

export function deleteExpense(id: string): Expense | null {
  const db = readDB();
  const idx = db.expenses.findIndex((e) => e.id === id);
  if (idx === -1) return null;
  const [removed] = db.expenses.splice(idx, 1);
  writeDB(db);
  return removed;
}

// --- SETTLEMENT PAYMENTS CRUD ---
export function getPayments(): Payment[] {
  return [...readDB().payments].sort((a, b) => {
    const d = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (d !== 0) return d;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function addPayment(data: {
  date: string;
  fromId: string;
  toId: string;
  amount: number;
  note?: string;
}): Payment {
  const db = readDB();
  const payment: Payment = {
    id: uuidv4(),
    date: data.date,
    fromId: data.fromId,
    toId: data.toId,
    amount: data.amount,
    note: data.note?.trim() || undefined,
    createdAt: new Date().toISOString(),
  };
  db.payments.unshift(payment);
  writeDB(db);
  return payment;
}

export function deletePayment(id: string): Payment | null {
  const db = readDB();
  const idx = db.payments.findIndex((p) => p.id === id);
  if (idx === -1) return null;
  const [removed] = db.payments.splice(idx, 1);
  writeDB(db);
  return removed;
}

// --- SESSIONS & MESSAGES ---
export function startSession(userId: string, username: string, name: string, userAgent?: string): Session {
  const db = readDB();
  const session: Session = { id: uuidv4(), userId, username, name, loginAt: new Date().toISOString(), userAgent };
  db.sessions.unshift(session);
  if (db.sessions.length > 200) db.sessions = db.sessions.slice(0, 200);
  writeDB(db);
  return session;
}

export function endSession(sessionId: string) {
  const db = readDB();
  const s = db.sessions.find((x) => x.id === sessionId);
  if (s && !s.logoutAt) {
    s.logoutAt = new Date().toISOString();
    s.durationSeconds = Math.round((new Date(s.logoutAt).getTime() - new Date(s.loginAt).getTime()) / 1000);
    writeDB(db);
  }
}

export function getSessions(): Session[] {
  return readDB().sessions;
}
export function getSettings() {
  return readDB().settings;
}
export function setNotificationsEnabled(enabled: boolean) {
  const db = readDB();
  db.settings.notificationsEnabled = enabled;
  writeDB(db);
}

export function addMessage(data: {
  toUserIds: string[];
  fromUserId: string;
  title: string;
  body: string;
  expenseId?: string;
}): Message {
  const db = readDB();
  const msg: Message = { id: uuidv4(), ...data, readBy: [], createdAt: new Date().toISOString() };
  db.messages.unshift(msg);
  if (db.messages.length > 300) db.messages = db.messages.slice(0, 300);
  writeDB(db);
  return msg;
}

export function getMessagesForUser(userId: string): Message[] {
  return readDB().messages.filter((m) => m.toUserIds.includes(userId));
}

export function markMessageRead(messageId: string, userId: string) {
  const db = readDB();
  const m = db.messages.find((x) => x.id === messageId);
  if (m && !m.readBy.includes(userId)) {
    m.readBy.push(userId);
    writeDB(db);
  }
}

// --- BALANCES & SMART SETTLEMENTS (including recorded payments) ---
export function getPersonTotals() {
  const db = readDB();
  const totals: Record<
    string,
    { paid: number; share: number; sent: number; received: number; net: number; name: string }
  > = {};

  db.users.forEach((u) => {
    totals[u.id] = { paid: 0, share: 0, sent: 0, received: 0, net: 0, name: u.name };
  });

  for (const exp of db.expenses) {
    if (exp.participantIds.length === 0) continue;
    const share = exp.amount / exp.participantIds.length;
    if (totals[exp.paidById]) totals[exp.paidById].paid += exp.amount;
    for (const pid of exp.participantIds) {
      if (totals[pid]) totals[pid].share += share;
    }
  }

  for (const pay of db.payments) {
    if (totals[pay.fromId]) totals[pay.fromId].sent += pay.amount;
    if (totals[pay.toId]) totals[pay.toId].received += pay.amount;
  }

  for (const id of Object.keys(totals)) {
    const t = totals[id];
    t.net = Math.round((t.paid - t.share + t.sent - t.received) * 100) / 100;
    t.paid = Math.round(t.paid * 100) / 100;
    t.share = Math.round(t.share * 100) / 100;
    t.sent = Math.round(t.sent * 100) / 100;
    t.received = Math.round(t.received * 100) / 100;
  }
  return totals;
}

/** Minimal pairwise settlements: who should pay whom how much */
export function getSettlements() {
  const totals = getPersonTotals();
  const debtors: { id: string; name: string; amount: number }[] = [];
  const creditors: { id: string; name: string; amount: number }[] = [];

  for (const [id, t] of Object.entries(totals)) {
    if (t.net < -0.5) debtors.push({ id, name: t.name, amount: -t.net });
    else if (t.net > 0.5) creditors.push({ id, name: t.name, amount: t.net });
  }

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const settlements: { fromId: string; fromName: string; toId: string; toName: string; amount: number }[] = [];

  let i = 0,
    j = 0;
  while (i < debtors.length && j < creditors.length) {
    const pay = Math.min(debtors[i].amount, creditors[j].amount);
    const rounded = Math.round(pay * 100) / 100;
    if (rounded >= 1) {
      settlements.push({
        fromId: debtors[i].id,
        fromName: debtors[i].name,
        toId: creditors[j].id,
        toName: creditors[j].name,
        amount: rounded,
      });
    }
    debtors[i].amount = Math.round((debtors[i].amount - pay) * 100) / 100;
    creditors[j].amount = Math.round((creditors[j].amount - pay) * 100) / 100;
    if (debtors[i].amount < 0.5) i++;
    if (creditors[j].amount < 0.5) j++;
  }

  return settlements;
}
