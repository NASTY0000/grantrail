import { describe, expect, it } from "vitest";
import { createGrant, submitEvidence } from "@/lib/grants";
import { approveMilestone } from "@/lib/payouts";
import { reconcileGrant, balancesForGrant } from "@/lib/ledger";
import { prisma } from "@/lib/db";
import { actor, researcher } from "./helpers";

describe("ledger reconciliation", () => {
  it("conserves funds from allocation through payout", async () => {
    const funder = await actor("FUNDER");
    const r1 = await researcher("VERIFIED");
    const grant = await createGrant(funder.session, {
      title: "Ledger conservation grant",
      summary: "Three milestones that must reconcile after each step.",
      currency: "USD",
      totalAmount: 100_000n,
      researcherIds: [r1.user.id],
      activate: true,
      milestones: [
        {
          title: "M1",
          description: "one",
          amount: 20_000n,
          dueDate: new Date("2026-09-01"),
        },
        {
          title: "M2",
          description: "two",
          amount: 30_000n,
          dueDate: new Date("2026-10-01"),
        },
        {
          title: "M3",
          description: "three",
          amount: 50_000n,
          dueDate: new Date("2026-11-01"),
        },
      ],
    });

    let rec = await reconcileGrant(prisma, grant.id);
    expect(rec.ok).toBe(true);
    expect(rec.balances.MILESTONE_HOLD).toBe(100_000n);
    expect(rec.balances.GRANT_POOL).toBe(0n);
    expect(rec.conserved).toBe(0n);

    const m1 = grant.milestones.find((m) => m.title === "M1")!;
    await submitEvidence(r1.session, m1.id, { notes: "Protocol uploaded." });
    await approveMilestone(funder.session, m1.id);

    rec = await reconcileGrant(prisma, grant.id);
    expect(rec.ok).toBe(true);
    expect(rec.balances.RESEARCHER_PAID).toBe(20_000n);
    expect(rec.balances.MILESTONE_HOLD).toBe(80_000n);
    expect(rec.allocated).toBe(100_000n);
    expect(rec.conserved).toBe(0n);

    const m2 = grant.milestones.find((m) => m.title === "M2")!;
    await submitEvidence(r1.session, m2.id, { notes: "Interim data." });
    await approveMilestone(funder.session, m2.id);
    rec = await reconcileGrant(prisma, grant.id);
    expect(rec.ok).toBe(true);
    expect(rec.balances.RESEARCHER_PAID).toBe(50_000n);

    const m3 = grant.milestones.find((m) => m.title === "M3")!;
    await submitEvidence(r1.session, m3.id, { notes: "Final report." });
    await approveMilestone(funder.session, m3.id);
    rec = await reconcileGrant(prisma, grant.id);
    expect(rec.ok).toBe(true);
    expect(rec.balances.RESEARCHER_PAID).toBe(100_000n);
    expect(rec.balances.MILESTONE_HOLD).toBe(0n);
    const b = await balancesForGrant(prisma, grant.id);
    expect(b.FUNDER_RESERVE).toBe(-100_000n);
  });

  it("rejects milestone amounts that do not sum to the total", async () => {
    const funder = await actor("FUNDER");
    const r1 = await researcher();
    await expect(
      createGrant(funder.session, {
        title: "Bad math",
        summary: "Will fail",
        currency: "USD",
        totalAmount: 100_000n,
        researcherIds: [r1.user.id],
        milestones: [
          {
            title: "Only",
            description: "x",
            amount: 40_000n,
            dueDate: new Date(),
          },
        ],
      }),
    ).rejects.toThrow(/sum to the grant total/i);
  });
});
