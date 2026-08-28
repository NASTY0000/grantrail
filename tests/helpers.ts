import { hash } from "bcryptjs";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/db";
import type { SessionUser } from "@/lib/auth";

export function sid(): SessionUser {
  throw new Error("use actor()");
}

export async function actor(role: SessionUser["role"], opts?: Partial<SessionUser> & { kyc?: string }) {
  const org =
    role === "FUNDER" || role === "INSTITUTION_OFFICE"
      ? await prisma.organization.create({
          data: {
            id: randomUUID(),
            name: `${role} Org ${randomUUID().slice(0, 6)}`,
            type: role === "FUNDER" ? "FUNDER" : "INSTITUTION",
          },
        })
      : null;
  const user = await prisma.user.create({
    data: {
      id: randomUUID(),
      email: `${role.toLowerCase()}-${randomUUID().slice(0, 8)}@test.grantrail`,
      passwordHash: await hash("Test123!", 10),
      name: `${role} User`,
      role,
      kycStatus: opts?.kyc ?? (role === "RESEARCHER" ? "VERIFIED" : "VERIFIED"),
      organizationId: org?.id ?? null,
      payoutAccountLast4: role === "RESEARCHER" ? "4242" : null,
      payoutAccountName: role === "RESEARCHER" ? "Test Researcher" : null,
      payoutBank: role === "RESEARCHER" ? "Demo Bank" : null,
    },
  });
  return {
    session: {
      id: user.id,
      email: user.email,
      name: user.name,
      role,
      kycStatus: user.kycStatus,
      organizationId: user.organizationId,
    } satisfies SessionUser,
    user,
    org,
  };
}

export async function researcher(kyc: "VERIFIED" | "PENDING" = "VERIFIED") {
  return actor("RESEARCHER", { kyc });
}
