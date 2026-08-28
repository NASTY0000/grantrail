import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { DomainError, ForbiddenError, type SessionUser } from "./auth";
import { writeAudit } from "./audit";
import { newId } from "./ids";
import { asBigInt, sumMinor } from "./money";
import { appendLedger, reconcileGrant } from "./ledger";
import { enqueueWebhook } from "./webhooks";
import { assertRole } from "./access";
import { kickWebhookRetries } from "./dispatch";

export type MilestoneInput = {
  title: string;
  description: string;
  amount: bigint;
  dueDate: Date;
};

export type CreateGrantInput = {
  title: string;
  summary: string;
  currency: "NGN" | "USD";
  totalAmount: bigint;
  researcherIds: string[];
  milestones: MilestoneInput[];
  activate?: boolean;
};

export async function createGrant(actor: SessionUser, input: CreateGrantInput) {
  assertRole(actor, ["FUNDER", "ADMIN"]);
  if (!actor.organizationId && actor.role === "FUNDER") {
    throw new DomainError("Funder must belong to an organization");
  }
  if (input.researcherIds.length === 0) {
    throw new DomainError("Select at least one researcher");
  }
  if (input.milestones.length === 0) {
    throw new DomainError("Add at least one milestone");
  }
  const milestoneSum = sumMinor(input.milestones.map((m) => m.amount));
  if (milestoneSum !== input.totalAmount) {
    throw new DomainError("Milestone amounts must sum to the grant total");
  }
  const researchers = await prisma.user.findMany({
    where: { id: { in: input.researcherIds }, role: "RESEARCHER" },
  });
  if (researchers.length !== input.researcherIds.length) {
    throw new DomainError("One or more researchers were not found");
  }

  const funderOrgId =
    actor.role === "ADMIN"
      ? actor.organizationId ??
        (await prisma.organization.findFirst({ where: { type: "FUNDER" } }))?.id
      : actor.organizationId;
  if (!funderOrgId) {
    throw new DomainError("No funder organization available");
  }

  const share = Math.floor(10000 / input.researcherIds.length);
  const remainder = 10000 - share * input.researcherIds.length;

  const grant = await prisma.$transaction(async (tx) => {
    const created = await tx.grant.create({
      data: {
        id: newId(),
        title: input.title.trim(),
        summary: input.summary.trim(),
        currency: input.currency,
        totalAmount: input.totalAmount,
        status: "DRAFT",
        funderOrgId,
        createdById: actor.id,
        researchers: {
          create: input.researcherIds.map((id, i) => ({
            id: newId(),
            researcherId: id,
            allocationBps: share + (i === 0 ? remainder : 0),
          })),
        },
        milestones: {
          create: input.milestones.map((m, i) => ({
            id: newId(),
            title: m.title.trim(),
            description: m.description.trim(),
            amount: m.amount,
            dueDate: m.dueDate,
            sortOrder: i + 1,
            status: "PENDING",
          })),
        },
      },
      include: { milestones: true, researchers: true, funderOrg: true },
    });

    await writeAudit(tx, {
      actorId: actor.id,
      action: "grant.created",
      entityType: "Grant",
      entityId: created.id,
      metadata: { title: created.title, currency: created.currency },
    });

    if (input.activate) {
      await activateGrantTx(tx, actor, created.id);
    } else {
      await enqueueWebhook(tx, "grant.created", publicGrant(created));
    }
    return created;
  });
  kickWebhookRetries();

  return prisma.grant.findUniqueOrThrow({
    where: { id: grant.id },
    include: grantInclude,
  });
}

const grantInclude = {
  funderOrg: true,
  createdBy: { select: { id: true, name: true, email: true } },
  researchers: { include: { researcher: true } },
  milestones: { orderBy: { sortOrder: "asc" as const } },
  endorsements: { include: { organization: true, endorsedBy: true } },
  payouts: { orderBy: { createdAt: "desc" as const } },
};

export async function activateGrant(actor: SessionUser, grantId: string) {
  assertRole(actor, ["FUNDER", "ADMIN"]);
  await prisma.$transaction(async (tx) => {
    await activateGrantTx(tx, actor, grantId);
  });
  kickWebhookRetries();
  return prisma.grant.findUniqueOrThrow({
    where: { id: grantId },
    include: grantInclude,
  });
}

async function activateGrantTx(
  tx: Prisma.TransactionClient,
  actor: SessionUser,
  grantId: string,
) {
  const grant = await tx.grant.findUnique({
    where: { id: grantId },
    include: { milestones: true, researchers: true, funderOrg: true },
  });
  if (!grant) throw new DomainError("Grant not found", 404);
  if (grant.status !== "DRAFT") {
    throw new DomainError("Only draft grants can be activated");
  }
  if (actor.role === "FUNDER" && grant.funderOrgId !== actor.organizationId) {
    throw new ForbiddenError();
  }
  const milestoneSum = sumMinor(grant.milestones.map((m) => m.amount));
  if (milestoneSum !== asBigInt(grant.totalAmount)) {
    throw new DomainError("Milestone amounts must sum to the grant total");
  }

  await appendLedger(tx, {
    type: "ALLOCATION",
    grantId: grant.id,
    amount: asBigInt(grant.totalAmount),
    currency: grant.currency,
    memo: `Allocation for ${grant.title}`,
    actorId: actor.id,
  });

  for (const m of grant.milestones.sort((a, b) => a.sortOrder - b.sortOrder)) {
    await appendLedger(tx, {
      type: "HOLD",
      grantId: grant.id,
      milestoneId: m.id,
      amount: asBigInt(m.amount),
      currency: grant.currency,
      memo: `Hold for milestone: ${m.title}`,
      actorId: actor.id,
    });
  }

  await tx.grant.update({
    where: { id: grant.id },
    data: { status: "ACTIVE", activatedAt: new Date() },
  });
  await writeAudit(tx, {
    actorId: actor.id,
    action: "grant.activated",
    entityType: "Grant",
    entityId: grant.id,
  });
  const rec = await reconcileGrant(tx, grant.id);
  if (!rec.ok) {
    throw new DomainError(`Ledger failed to reconcile: ${rec.issues.join("; ")}`);
  }
  await enqueueWebhook(tx, "grant.created", publicGrant({ ...grant, status: "ACTIVE" }));
}

export async function setGrantStatus(
  actor: SessionUser,
  grantId: string,
  status: "PAUSED" | "ACTIVE" | "CLAWBACK" | "COMPLETED",
) {
  assertRole(actor, ["FUNDER", "ADMIN"]);
  const grant = await prisma.grant.findUnique({
    where: { id: grantId },
    include: { milestones: true },
  });
  if (!grant) throw new DomainError("Grant not found", 404);
  if (actor.role === "FUNDER" && grant.funderOrgId !== actor.organizationId) {
    throw new ForbiddenError();
  }

  await prisma.$transaction(async (tx) => {
    if (status === "CLAWBACK") {
      const remainingPool = await tx.ledgerEntry.findMany({ where: { grantId } });
      const { balancesForGrant } = await import("./ledger");
      const balances = await balancesForGrant(tx, grantId);
      if (balances.GRANT_POOL > 0n) {
        await appendLedger(tx, {
          type: "CLAWBACK",
          grantId,
          amount: balances.GRANT_POOL,
          currency: grant.currency,
          memo: "Clawback of unheld grant pool",
          actorId: actor.id,
        });
      }
      void remainingPool;
    }
    if (status === "COMPLETED") {
      const unpaid = grant.milestones.filter((m) => m.status !== "DISBURSED");
      if (unpaid.length) {
        throw new DomainError("All milestones must be disbursed before completing");
      }
    }
    if (status === "ACTIVE" && grant.status !== "PAUSED" && grant.status !== "DRAFT") {
      throw new DomainError("Grant cannot be resumed from this status");
    }
    await tx.grant.update({ where: { id: grantId }, data: { status } });
    await writeAudit(tx, {
      actorId: actor.id,
      action: `grant.status.${status.toLowerCase()}`,
      entityType: "Grant",
      entityId: grantId,
    });
  });
}

export async function submitEvidence(
  actor: SessionUser,
  milestoneId: string,
  input: { notes: string; url?: string },
) {
  assertRole(actor, ["RESEARCHER"]);
  const milestone = await prisma.milestone.findUnique({
    where: { id: milestoneId },
    include: { grant: { include: { researchers: true } } },
  });
  if (!milestone) throw new DomainError("Milestone not found", 404);
  if (milestone.grant.status !== "ACTIVE") {
    throw new DomainError("Grant is not active");
  }
  const onGrant = milestone.grant.researchers.some(
    (r) => r.researcherId === actor.id,
  );
  if (!onGrant) throw new ForbiddenError("You are not on this grant");
  if (!["PENDING", "REJECTED"].includes(milestone.status)) {
    throw new DomainError("Evidence cannot be submitted in this state");
  }
  if (!input.notes.trim()) {
    throw new DomainError("Describe the evidence for this milestone");
  }
  await prisma.$transaction(async (tx) => {
    await tx.milestone.update({
      where: { id: milestoneId },
      data: {
        status: "SUBMITTED",
        evidenceNotes: input.notes.trim(),
        evidenceUrl: input.url?.trim() || null,
        evidenceSubmittedAt: new Date(),
        rejectionReason: null,
      },
    });
    await writeAudit(tx, {
      actorId: actor.id,
      action: "milestone.evidence_submitted",
      entityType: "Milestone",
      entityId: milestoneId,
    });
  });
}

export async function rejectMilestone(
  actor: SessionUser,
  milestoneId: string,
  reason: string,
) {
  assertRole(actor, ["FUNDER", "ADMIN"]);
  const milestone = await prisma.milestone.findUnique({
    where: { id: milestoneId },
    include: { grant: true },
  });
  if (!milestone) throw new DomainError("Milestone not found", 404);
  if (actor.role === "FUNDER" && milestone.grant.funderOrgId !== actor.organizationId) {
    throw new ForbiddenError();
  }
  if (milestone.status !== "SUBMITTED") {
    throw new DomainError("Only submitted milestones can be rejected");
  }
  await prisma.milestone.update({
    where: { id: milestoneId },
    data: { status: "REJECTED", rejectionReason: reason.trim() || "Rejected" },
  });
  await writeAudit(prisma, {
    actorId: actor.id,
    action: "milestone.rejected",
    entityType: "Milestone",
    entityId: milestoneId,
    metadata: { reason },
  });
}

export async function endorseGrant(
  actor: SessionUser,
  grantId: string,
  notes: string,
) {
  assertRole(actor, ["INSTITUTION_OFFICE"]);
  if (!actor.organizationId) {
    throw new DomainError("Institution office must belong to an institution");
  }
  const grant = await prisma.grant.findUnique({ where: { id: grantId } });
  if (!grant) throw new DomainError("Grant not found", 404);
  await prisma.endorsement.create({
    data: {
      id: newId(),
      grantId,
      organizationId: actor.organizationId,
      endorsedById: actor.id,
      status: "ENDORSED",
      notes: notes.trim() || null,
    },
  });
  await writeAudit(prisma, {
    actorId: actor.id,
    action: "grant.endorsed",
    entityType: "Grant",
    entityId: grantId,
  });
}

export function publicGrant(grant: {
  id: string;
  title: string;
  summary?: string;
  currency: string;
  totalAmount: bigint | number;
  status: string;
  funderOrg?: { name: string } | null;
  researchers?: Array<{ researcherId: string }>;
  milestones?: Array<{
    id: string;
    title: string;
    amount: bigint | number;
    status: string;
    dueDate: Date;
  }>;
}) {
  return {
    id: grant.id,
    title: grant.title,
    summary: grant.summary ?? undefined,
    currency: grant.currency,
    total_amount: asBigInt(grant.totalAmount).toString(),
    status: grant.status.toLowerCase(),
    funder: grant.funderOrg?.name,
    researcher_ids: grant.researchers?.map((r) => r.researcherId),
    milestones: grant.milestones?.map((m) => ({
      id: m.id,
      title: m.title,
      amount: asBigInt(m.amount).toString(),
      status: m.status.toLowerCase(),
      due_date: m.dueDate.toISOString(),
    })),
  };
}

export { grantInclude };
