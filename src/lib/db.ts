import fs from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import seedData from "../../data/db.json";

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "db.json");
const TMP_DB_PATH = path.join("/tmp", "paybhai-v5-db.json");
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
  amount: number; // always positive (0 if settled)
  theyOweTotal: number;
  youOweTotal: number;
  youPaidTotal: number;
  theyPaidTotal: number;
  formulaText: string;
  breakdown: BreakdownItem[];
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

const globalStore = globalThis as unknown as { __paybhaiDBv5?: DB };

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizeDB(raw: Partial<DB>): DB {
  return {
    users: Array.isArray(raw.users) ? raw.users : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses : [],
    payments: Array.isArray(raw.payments) ? raw.payments : [],
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    messages: Array.isArray(raw.messages) ? raw.messages : [],
    pushSubscriptions: Array.isArray(raw.pushSubscriptions) ? raw.pushSubscriptions : [],
    settings: raw.settings ?? { notificationsEnabled: true },
  };
}

function cloneSeed(): DB {
  return normalizeDB(JSON.parse(JSON.stringify(seedData)) as Partial<DB>);
}

function readDB(): DB {
  if (globalStore.__paybhaiDBv5) {
    return globalStore.__paybhaiDBv5;
  }
  for (const candidate of [ACTIVE_DB_PATH, TMP_DB_PATH, LOCAL_DB_PATH]) {
    try {
      if (fs.existsSync(candidate)) {
        const raw = fs.readFileSync(candidate, "utf-8");
        const parsed = normalizeDB(JSON.parse(raw) as Partial<DB>);
        if (parsed.users.length > 0) {
          globalStore.__paybhaiDBv5 = parsed;
          return parsed;
        }
      }
    } catch {
      // Try next path
    }
  }
  const initial = cloneSeed();
  globalStore.__paybhaiDBv5 = initial;
  return initial;
}

function writeDB(db: DB) {
  globalStore.__paybhaiDBv5 = db;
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

export function clearAllTransactions() {
  const db = readDB();
  db.expenses = [];
  db.payments = [];
  db.messages = [];
  writeDB(db);
}

// --- PUSH SUBSCRIPTIONS ---
export function savePushSubscription(userId: string, endpoint: string, keys: { p256dh: string; auth: string }) {
  const db = readDB();
  const idx = db.pushSubscriptions.findIndex((s) => s.endpoint === endpoint);
  const record: PushSubscriptionRecord = {
    userId,
    endpoint,
    keys,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) {
    db.pushSubscriptions[idx] = record;
  } else {
    db.pushSubscriptions.push(record);
  }
  writeDB(db);
}

export function removePushSubscription(endpoint: string) {
  const db = readDB();
  db.pushSubscriptions = db.pushSubscriptions.filter((s) => s.endpoint !== endpoint);
  writeDB(db);
}

export function getPushSubscriptionsForUsers(userIds: string[]): PushSubscriptionRecord[] {
  const set = new Set(userIds);
  return readDB().pushSubscriptions.filter((s) => set.has(s.userId));
}

// --- EXPENSES CRUD ---
export function getExpenses(): Expense[] {
  return [...readDB().expenses].sort((a, b) => {
    const d = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (d !== 0) return d;
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function getExpenseById(id: string): Expense | undefined {
  return readDB().expenses.find((e) => e.id === id);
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

export function getPaymentById(id: string): Payment | undefined {
  return readDB().payments.find((p) => p.id === id);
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

// --- PERSONAL LEDGER (STRICTLY SCOPED TO ONE USER, WITH AUTO +/- NETTING & BREAKDOWN) ---
export function getPersonalLedger(userId: string) {
  const db = readDB();
  const me = db.users.find((u) => u.id === userId);
  const myName = me?.name || "You";

  const myExpenses = getExpenses().filter(
    (e) => e.paidById === userId || e.participantIds.includes(userId)
  );
  const myPayments = getPayments().filter((p) => p.fromId === userId || p.toId === userId);

  const toPay: PairwiseEntry[] = [];
  const toReceive: PairwiseEntry[] = [];
  const settledWith: PairwiseEntry[] = [];

  for (const other of db.users) {
    if (other.id === userId) continue;

    let netWithOther = 0; // positive => other owes me; negative => I owe other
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

    for (const pay of myPayments) {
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

    if (breakdown.length === 0) continue;

    breakdown.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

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
  for (const p of myPayments) {
    if (p.fromId === userId) mySent += p.amount;
    if (p.toId === userId) myReceived += p.amount;
  }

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
    },
    toPay,
    toReceive,
    settledWith,
    expenses: myExpenses,
    payments: myPayments,
  };
}

// --- ADMIN ONLY: FULL GROUP OVERVIEW ---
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
    t.net = round2(t.paid - t.share + t.sent - t.received);
    t.paid = round2(t.paid);
    t.share = round2(t.share);
    t.sent = round2(t.sent);
    t.received = round2(t.received);
  }
  return totals;
}

export function getAllPairwiseSettlements(): GroupPairwiseSettlement[] {
  const db = readDB();
  const users = db.users;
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

      for (const exp of db.expenses) {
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

      for (const pay of db.payments) {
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
