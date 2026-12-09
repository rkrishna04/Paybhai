export type User = { id: string; username?: string; name: string; isAdmin: boolean };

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

export type PersonalLedger = {
  summary: {
    myPaid: number;
    myShare: number;
    mySent: number;
    myReceived: number;
    totalToPay: number;
    totalToReceive: number;
    net: number;
    pendingOutgoingTotal: number;
    pendingIncomingTotal: number;
  };
  toPay: PairwiseEntry[];
  toReceive: PairwiseEntry[];
  settledWith: PairwiseEntry[];
  pendingToConfirm: Payment[];
  pendingSent: Payment[];
  expenses: Expense[];
  payments: Payment[];
};

export type GroupSettlement = {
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

export type AdminOverview = {
  expenses: Expense[];
  payments: Payment[];
  totals: Record<
    string,
    { paid: number; share: number; sent: number; received: number; net: number; name: string }
  >;
  settlements: GroupSettlement[];
};

export type Message = {
  id: string;
  title: string;
  body: string;
  createdAt: string;
  readBy: string[];
};
