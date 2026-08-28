import { describe, expect, it } from "vitest";
import { createGrant, submitEvidence } from "@/lib/grants";
import { approveMilestone, executePayoutTx } from "@/lib/payouts";
import { prisma } from "@/lib/db";
import { actor, researcher } from "./helpers";
import { DomainError } from "@/lib/auth";

describe("payout gates", () => {
  it("refuses payout before milestone approval", async () => {
    const funder = await actor("FUNDER");
    const r1 = await researcher("VERIFIED");
    const grant = await createGrant(funder.session, {
      title: "No early pay",
      summary: "Hold until approval",
      currency: "USD",
      totalAmount: 10_000n,
      researcherIds: [r1.user.id],
      activate: true,
      milestones: [
        {
          title: "M1",
          description: "evidence",
          amount: 10_000n,
          dueDate: new Date("2026-12-01"),
        },
      ],
    });
    const m = grant.milestones[0];
    await expect(
      prisma.$transaction((tx) =>
        executePayoutTx(tx, {
          actorId: funder.session.id,
          grantId: grant.id,
          milestoneId: m.id,
          researcher: {
            id: r1.user.id,
            name: r1.user.name,
            kycStatus: "VERIFIED",
            payoutAccountLast4: "4242",
            payoutAccountName: "Test",
          },
          amount: 10_000n,
          currency: "USD",
          grantTitle: grant.title,
          milestoneTitle: m.title,
        }),
      ),
    ).rejects.toThrow(/cannot pay before the milestone is approved/i);
  });

  it("blocks first payout when researcher KYC is pending", async () => {
    const funder = await actor("FUNDER");
    const r1 = await researcher("PENDING");
    const grant = await createGrant(funder.session, {
      title: "KYC gate",
      summary: "Pending KYC researcher",
      currency: "USD",
      totalAmount: 25_000n,
      researcherIds: [r1.user.id],
      activate: true,
      milestones: [
        {
          title: "Deploy",
          description: "sensors",
          amount: 25_000n,
          dueDate: new Date("2026-09-15"),
        },
      ],
    });
    const m = grant.milestones[0];
    await submitEvidence(r1.session, m.id, { notes: "Deployed 12 nodes." });
    const result = await approveMilestone(funder.session, m.id);
    expect(result.payouts[0].status).toBe("BLOCKED_KYC");
    const paid = await prisma.ledgerEntry.count({
      where: { grantId: grant.id, type: "PAYOUT" },
    });
    expect(paid).toBe(0);
    const disbursed = await prisma.ledgerEntry.count({
      where: { grantId: grant.id, type: "DISBURSEMENT" },
    });
    expect(disbursed).toBe(1);
  });

  it("pays after approval when KYC is verified", async () => {
    const funder = await actor("FUNDER");
    const r1 = await researcher("VERIFIED");
    const grant = await createGrant(funder.session, {
      title: "Happy path",
      summary: "Verified researcher",
      currency: "USD",
      totalAmount: 12_000n,
      researcherIds: [r1.user.id],
      activate: true,
      milestones: [
        {
          title: "M1",
          description: "ok",
          amount: 12_000n,
          dueDate: new Date("2026-09-15"),
        },
      ],
    });
    const m = grant.milestones[0];
    await submitEvidence(r1.session, m.id, { notes: "Done." });
    const result = await approveMilestone(funder.session, m.id);
    expect(result.payouts[0].status).toBe("SENT");
    expect(result.payouts[0].destinationLast4).toBe("4242");
    expect(result.payouts[0].reference).toMatch(/^GR-PAY-/);
    expect(result.payouts[0].provider).toBe("DEMO");
  });
});
