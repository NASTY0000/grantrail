import { prisma } from "./db";
import type { SessionUser } from "./auth";
import { balancesForGrant, reconcileGrant } from "./ledger";

export function grantWhereFor(user: SessionUser) {
  if (user.role === "ADMIN" || user.role === "INSTITUTION_OFFICE") return {};
  if (user.role === "FUNDER") {
    return {
      OR: [{ createdById: user.id }, { funderOrgId: user.organizationId ?? "__none__" }],
    };
  }
  return { researchers: { some: { researcherId: user.id } } };
}

export async function loadGrants(user: SessionUser) {
  return prisma.grant.findMany({
    where: grantWhereFor(user),
    include: {
      funderOrg: true,
      researchers: { include: { researcher: true } },
      milestones: { orderBy: { sortOrder: "asc" } },
      payouts: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function loadGrant(id: string) {
  const grant = await prisma.grant.findUnique({
    where: { id },
    include: {
      funderOrg: true,
      createdBy: true,
      researchers: { include: { researcher: true } },
      milestones: { orderBy: { sortOrder: "asc" }, include: { approvedBy: true } },
      payouts: { include: { researcher: true }, orderBy: { createdAt: "desc" } },
      endorsements: { include: { organization: true, endorsedBy: true } },
      ledger: { orderBy: { createdAt: "asc" } },
    },
  });
  if (!grant) return null;
  const balances = await balancesForGrant(prisma, id);
  const reconciliation = await reconcileGrant(prisma, id);
  return { grant, balances, reconciliation };
}
