import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { DomainError, ForbiddenError, type SessionUser } from "./auth";
import { writeAudit } from "./audit";
import { newId, payoutReference } from "./ids";
import { asBigInt } from "./money";
import { appendLedger, reconcileGrant } from "./ledger";
import { enqueueWebhook } from "./webhooks";
import { assertRole } from "./access";
import { publicGrant } from "./grants";
import { kickWebhookRetries } from "./dispatch";

const APPROVED_STATES = new Set(["APPROVED", "DISBURSED"]);

export async function approveMilestone(actor: SessionUser, milestoneId: string) {
  assertRole(actor, ["FUNDER", "ADMIN"]);
  const result = await prisma.$transaction(async (tx) => {
    return approveAndDisburseTx(tx, actor, milestoneId);
  });
  kickWebhookRetries();
  return result;
}

async function approveAndDisburseTx(
  tx: Prisma.TransactionClient,
  actor: SessionUser,
  milestoneId: string,
) {
  const milestone = await tx.milestone.findUnique({
    where: { id: milestoneId },
    include: {
      grant: {
        include: {
          researchers: { include: { researcher: true } },
          funderOrg: true,
        },
      },
    },
  });
  if (!milestone) throw new DomainError("Milestone not found", 404);
  if (actor.role === "FUNDER" && milestone.grant.funderOrgId !== actor.organizationId) {
    throw new ForbiddenError();
  }
  if (milestone.grant.status !== "ACTIVE") {
    throw new DomainError("Grant must be active to approve a milestone");
  }
  if (milestone.status !== "SUBMITTED") {
    throw new DomainError("Milestone must have submitted evidence before approval");
  }

  await tx.milestone.update({
    where: { id: milestone.id },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
      approvedById: actor.id,
    },
  });

  const researchers = milestone.grant.researchers;
  if (researchers.length === 0) {
    throw new DomainError("Grant has no researchers");
  }

  const total = asBigInt(milestone.amount);
  const slices = splitByBps(
    total,
    researchers.map((r) => r.allocationBps),
  );

  for (let i = 0; i < researchers.length; i++) {
    const share = slices[i];
    if (share <= 0n) continue;
    await appendLedger(tx, {
      type: "DISBURSEMENT",
      grantId: milestone.grantId,
      milestoneId: milestone.id,
      researcherId: researchers[i].researcherId,
      amount: share,
      currency: milestone.grant.currency,
      memo: `Disbursement for ${milestone.title} → ${researchers[i].researcher.name}`,
      actorId: actor.id,
    });
  }

  await writeAudit(tx, {
    actorId: actor.id,
    action: "milestone.approved",
    entityType: "Milestone",
    entityId: milestone.id,
  });
  await enqueueWebhook(tx, "milestone.approved", {
    grant: publicGrant(milestone.grant),
    milestone: {
      id: milestone.id,
      title: milestone.title,
      amount: total.toString(),
      status: "approved",
    },
  });

  const payouts = [];
  for (let i = 0; i < researchers.length; i++) {
    const share = slices[i];
    if (share <= 0n) continue;
    payouts.push(
      await executePayoutTx(tx, {
        actorId: actor.id,
        grantId: milestone.grantId,
        milestoneId: milestone.id,
        researcher: researchers[i].researcher,
        amount: share,
        currency: milestone.grant.currency,
        grantTitle: milestone.grant.title,
        milestoneTitle: milestone.title,
      }),
    );
  }

  const allSent = payouts.every((p) => p.status === "SENT");
  if (allSent) {
    await tx.milestone.update({
      where: { id: milestone.id },
      data: { status: "DISBURSED" },
    });
  }

  const rec = await reconcileGrant(tx, milestone.grantId);
  if (!rec.ok) {
    throw new DomainError(`Ledger failed to reconcile: ${rec.issues.join("; ")}`);
  }

  const remaining = await tx.milestone.count({
    where: { grantId: milestone.grantId, status: { not: "DISBURSED" } },
  });
  if (remaining === 0) {
    await tx.grant.update({
      where: { id: milestone.grantId },
      data: { status: "COMPLETED" },
    });
  }

  return { milestoneId: milestone.id, payouts };
}

export function splitByBps(total: bigint, bpsList: number[]): bigint[] {
  const out: bigint[] = [];
  let allocated = 0n;
  for (let i = 0; i < bpsList.length; i++) {
    if (i === bpsList.length - 1) {
      out.push(total - allocated);
    } else {
      const slice = (total * BigInt(bpsList[i])) / 10000n;
      out.push(slice);
      allocated += slice;
    }
  }
  return out;
}

type PayoutActor = {
  actorId: string;
  grantId: string;
  milestoneId: string;
  researcher: {
    id: string;
    name: string;
    kycStatus: string;
    payoutAccountLast4: string | null;
    payoutAccountName: string | null;
  };
  amount: bigint;
  currency: string;
  grantTitle: string;
  milestoneTitle: string;
};

export async function executePayoutTx(tx: Prisma.TransactionClient, input: PayoutActor) {
  const milestone = await tx.milestone.findUnique({
    where: { id: input.milestoneId },
  });
  if (!milestone) throw new DomainError("Milestone not found", 404);
  if (!APPROVED_STATES.has(milestone.status)) {
    throw new DomainError("Cannot pay before the milestone is approved");
  }

  if (input.researcher.kycStatus !== "VERIFIED") {
    const blocked = await tx.payout.create({
      data: {
        id: newId(),
        grantId: input.grantId,
        milestoneId: input.milestoneId,
        researcherId: input.researcher.id,
        amount: input.amount,
        currency: input.currency,
        reference: payoutReference(),
        destinationLast4: input.researcher.payoutAccountLast4 ?? "0000",
        destinationName: input.researcher.payoutAccountName ?? input.researcher.name,
        status: "BLOCKED_KYC",
        failureReason: "Researcher KYC is pending. First payout requires verified KYC.",
        provider: "DEMO",
      },
    });
    await writeAudit(tx, {
      actorId: input.actorId,
      action: "payout.blocked_kyc",
      entityType: "Payout",
      entityId: blocked.id,
      metadata: { researcherId: input.researcher.id },
    });
    await enqueueWebhook(tx, "disbursement.failed", {
      payout_id: blocked.id,
      reference: blocked.reference,
      amount: input.amount.toString(),
      currency: input.currency,
      researcher_id: input.researcher.id,
      reason: "kyc_pending",
      status: "blocked_kyc",
    });
    return blocked;
  }

  if (!input.researcher.payoutAccountLast4) {
    throw new DomainError("Researcher has no payout destination on file");
  }

  if (process.env.PAYOUT_MODE !== "DEMO") {
    throw new DomainError("Live payout rails are not enabled");
  }

  const sent = await tx.payout.create({
    data: {
      id: newId(),
      grantId: input.grantId,
      milestoneId: input.milestoneId,
      researcherId: input.researcher.id,
      amount: input.amount,
      currency: input.currency,
      reference: payoutReference(),
      destinationLast4: input.researcher.payoutAccountLast4,
      destinationName: input.researcher.payoutAccountName ?? input.researcher.name,
      status: "SENT",
      provider: "DEMO",
      sentAt: new Date(),
    },
  });

  await appendLedger(tx, {
    type: "PAYOUT",
    grantId: input.grantId,
    milestoneId: input.milestoneId,
    researcherId: input.researcher.id,
    amount: input.amount,
    currency: input.currency,
    memo: `DEMO payout ${sent.reference} to ****${sent.destinationLast4}`,
    actorId: input.actorId,
    reference: sent.reference,
  });

  await writeAudit(tx, {
    actorId: input.actorId,
    action: "payout.sent",
    entityType: "Payout",
    entityId: sent.id,
    metadata: { reference: sent.reference, provider: "DEMO" },
  });
  await enqueueWebhook(tx, "disbursement.sent", {
    payout_id: sent.id,
    reference: sent.reference,
    amount: input.amount.toString(),
    currency: input.currency,
    researcher_id: input.researcher.id,
    destination_last4: sent.destinationLast4,
    status: "sent",
    provider: "DEMO",
  });
  return sent;
}

export async function retryBlockedPayout(actor: SessionUser, payoutId: string) {
  assertRole(actor, ["FUNDER", "ADMIN"]);
  const result = await prisma.$transaction(async (tx) => {
    const payout = await tx.payout.findUnique({
      where: { id: payoutId },
      include: { researcher: true, milestone: true, grant: true },
    });
    if (!payout) throw new DomainError("Payout not found", 404);
    if (payout.status !== "BLOCKED_KYC" && payout.status !== "FAILED") {
      throw new DomainError("Only blocked or failed payouts can be retried");
    }
    if (payout.researcher.kycStatus !== "VERIFIED") {
      throw new DomainError("Researcher KYC is still pending");
    }
    if (!APPROVED_STATES.has(payout.milestone.status)) {
      throw new DomainError("Cannot pay before the milestone is approved");
    }

    const sent = await tx.payout.update({
      where: { id: payout.id },
      data: {
        status: "SENT",
        failureReason: null,
        sentAt: new Date(),
        reference: payout.reference,
      },
    });
    await appendLedger(tx, {
      type: "PAYOUT",
      grantId: payout.grantId,
      milestoneId: payout.milestoneId,
      researcherId: payout.researcherId,
      amount: asBigInt(payout.amount),
      currency: payout.currency,
      memo: `DEMO payout retry ${sent.reference} to ****${sent.destinationLast4}`,
      actorId: actor.id,
    });
    await enqueueWebhook(tx, "disbursement.sent", {
      payout_id: sent.id,
      reference: sent.reference,
      amount: asBigInt(payout.amount).toString(),
      currency: payout.currency,
      researcher_id: payout.researcherId,
      destination_last4: sent.destinationLast4,
      status: "sent",
      provider: "DEMO",
    });

    const remaining = await tx.payout.count({
      where: {
        milestoneId: payout.milestoneId,
        status: { not: "SENT" },
      },
    });
    if (remaining === 0) {
      await tx.milestone.update({
        where: { id: payout.milestoneId },
        data: { status: "DISBURSED" },
      });
    }
    const rec = await reconcileGrant(tx, payout.grantId);
    if (!rec.ok) {
      throw new DomainError(`Ledger failed to reconcile: ${rec.issues.join("; ")}`);
    }
    return sent;
  });
  kickWebhookRetries();
  return result;
}

export async function verifyKyc(actor: SessionUser, researcherId: string) {
  assertRole(actor, ["ADMIN"]);
  const user = await prisma.user.findUnique({ where: { id: researcherId } });
  if (!user || user.role !== "RESEARCHER") {
    throw new DomainError("Researcher not found", 404);
  }
  await prisma.user.update({
    where: { id: researcherId },
    data: { kycStatus: "VERIFIED" },
  });
  await writeAudit(prisma, {
    actorId: actor.id,
    action: "kyc.verified",
    entityType: "User",
    entityId: researcherId,
  });
}
