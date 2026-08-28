import { ForbiddenError, type Role, type SessionUser } from "./auth";
import { prisma } from "./db";

export function assertRole(user: SessionUser, roles: Role[]) {
  if (!roles.includes(user.role)) {
    throw new ForbiddenError(
      `This action requires ${roles.join(" or ")} access`,
    );
  }
}

export async function canSeeGrant(user: SessionUser, grantId: string) {
  if (user.role === "ADMIN") return true;
  const grant = await prisma.grant.findUnique({
    where: { id: grantId },
    include: { researchers: true, funderOrg: true },
  });
  if (!grant) return false;
  if (user.role === "FUNDER") {
    return (
      grant.createdById === user.id ||
      grant.funderOrgId === user.organizationId
    );
  }
  if (user.role === "RESEARCHER") {
    return grant.researchers.some((r) => r.researcherId === user.id);
  }
  if (user.role === "INSTITUTION_OFFICE") {
    return true;
  }
  return false;
}

export async function assertCanSeeGrant(user: SessionUser, grantId: string) {
  const ok = await canSeeGrant(user, grantId);
  if (!ok) throw new ForbiddenError("You cannot access this grant");
}

export function isOfficer(user: SessionUser) {
  return user.role === "FUNDER" || user.role === "ADMIN";
}
