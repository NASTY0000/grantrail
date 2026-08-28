import type { Prisma, PrismaClient } from "@prisma/client";
import { asBigInt, formatMoney } from "./money";
import { ledgerReference, newId } from "./ids";

export const ACCOUNTS = [
  "FUNDER_RESERVE",
  "GRANT_POOL",
  "MILESTONE_HOLD",
  "RESEARCHER_PAYABLE",
  "RESEARCHER_PAID",
  "CLAWBACK",
] as const;

export type LedgerAccount = (typeof ACCOUNTS)[number];

export const EVENT_TYPES = [
  "ALLOCATION",
  "HOLD",
  "DISBURSEMENT",
  "PAYOUT",
  "CLAWBACK",
] as const;

export type LedgerEventType = (typeof EVENT_TYPES)[number];

export const TRANSFERS: Record<
  LedgerEventType,
  { from: LedgerAccount; to: LedgerAccount }
> = {
  ALLOCATION: { from: "FUNDER_RESERVE", to: "GRANT_POOL" },
  HOLD: { from: "GRANT_POOL", to: "MILESTONE_HOLD" },
  DISBURSEMENT: { from: "MILESTONE_HOLD", to: "RESEARCHER_PAYABLE" },
  PAYOUT: { from: "RESEARCHER_PAYABLE", to: "RESEARCHER_PAID" },
  CLAWBACK: { from: "GRANT_POOL", to: "CLAWBACK" },
};

export type LedgerWrite = {
  type: LedgerEventType;
  grantId: string;
  amount: bigint;
  currency: string;
  memo: string;
  milestoneId?: string | null;
  researcherId?: string | null;
  actorId?: string | null;
  fromAccount?: LedgerAccount;
  toAccount?: LedgerAccount;
  reference?: string;
};

type Tx = Prisma.TransactionClient | PrismaClient;

export async function appendLedger(tx: Tx, write: LedgerWrite) {
  const amount = asBigInt(write.amount);
  if (amount <= 0n) {
    throw new Error("Ledger amount must be positive");
  }
  const pair = TRANSFERS[write.type];
  const fromAccount = write.fromAccount ?? pair.from;
  const toAccount = write.toAccount ?? pair.to;

  return tx.ledgerEntry.create({
    data: {
      id: newId(),
      type: write.type,
      grantId: write.grantId,
      milestoneId: write.milestoneId ?? null,
      researcherId: write.researcherId ?? null,
      actorId: write.actorId ?? null,
      fromAccount,
      toAccount,
      amount,
      currency: write.currency,
      reference: write.reference ?? ledgerReference(write.type),
      memo: write.memo,
    },
  });
}

export type AccountBalances = Record<LedgerAccount, bigint>;

export function emptyBalances(): AccountBalances {
  return {
    FUNDER_RESERVE: 0n,
    GRANT_POOL: 0n,
    MILESTONE_HOLD: 0n,
    RESEARCHER_PAYABLE: 0n,
    RESEARCHER_PAID: 0n,
    CLAWBACK: 0n,
  };
}

export function applyEntry(
  balances: AccountBalances,
  entry: { fromAccount: string; toAccount: string; amount: bigint | number },
): AccountBalances {
  const next = { ...balances };
  const amount = asBigInt(entry.amount);
  const from = entry.fromAccount as LedgerAccount;
  const to = entry.toAccount as LedgerAccount;
  if (!(from in next) || !(to in next)) {
    throw new Error(`Unknown ledger account ${from} -> ${to}`);
  }
  next[from] -= amount;
  next[to] += amount;
  return next;
}

export async function balancesForGrant(
  tx: Tx,
  grantId: string,
): Promise<AccountBalances> {
  const entries = await tx.ledgerEntry.findMany({
    where: { grantId },
    orderBy: { createdAt: "asc" },
  });
  return entries.reduce(applyEntry, emptyBalances());
}

export type Reconciliation = {
  ok: boolean;
  grantId: string;
  totalAmount: bigint;
  allocated: bigint;
  inFlight: bigint;
  paid: bigint;
  clawed: bigint;
  conserved: bigint;
  balances: AccountBalances;
  issues: string[];
};

export async function reconcileGrant(
  tx: Tx,
  grantId: string,
): Promise<Reconciliation> {
  const grant = await tx.grant.findUnique({ where: { id: grantId } });
  if (!grant) {
    throw new Error("Grant not found");
  }
  const balances = await balancesForGrant(tx, grantId);
  const totalAmount = asBigInt(grant.totalAmount);
  const allocated = balances.GRANT_POOL +
    balances.MILESTONE_HOLD +
    balances.RESEARCHER_PAYABLE +
    balances.RESEARCHER_PAID +
    balances.CLAWBACK;
  const issues: string[] = [];

  if (grant.status !== "DRAFT" && allocated !== totalAmount) {
    issues.push(
      `Allocated ${formatMoney(allocated, grant.currency)} does not equal grant total ${formatMoney(totalAmount, grant.currency)}`,
    );
  }
  if (balances.GRANT_POOL < 0n) issues.push("GRANT_POOL is negative");
  if (balances.MILESTONE_HOLD < 0n) issues.push("MILESTONE_HOLD is negative");
  if (balances.RESEARCHER_PAYABLE < 0n) {
    issues.push("RESEARCHER_PAYABLE is negative");
  }
  if (balances.RESEARCHER_PAID < 0n) issues.push("RESEARCHER_PAID is negative");

  const conserved =
    balances.FUNDER_RESERVE +
    balances.GRANT_POOL +
    balances.MILESTONE_HOLD +
    balances.RESEARCHER_PAYABLE +
    balances.RESEARCHER_PAID +
    balances.CLAWBACK;
  if (conserved !== 0n) {
    issues.push(`Double-entry conservation failed (net ${conserved})`);
  }

  return {
    ok: issues.length === 0,
    grantId,
    totalAmount,
    allocated,
    inFlight: balances.GRANT_POOL + balances.MILESTONE_HOLD + balances.RESEARCHER_PAYABLE,
    paid: balances.RESEARCHER_PAID,
    clawed: balances.CLAWBACK,
    conserved,
    balances,
    issues,
  };
}

export async function reconcileAll(tx: Tx): Promise<Reconciliation[]> {
  const grants = await tx.grant.findMany({ select: { id: true } });
  const results: Reconciliation[] = [];
  for (const g of grants) {
    results.push(await reconcileGrant(tx, g.id));
  }
  return results;
}

export function serializeBalances(b: AccountBalances) {
  return Object.fromEntries(
    Object.entries(b).map(([k, v]) => [k, v.toString()]),
  );
}
