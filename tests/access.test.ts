import { describe, expect, it } from "vitest";
import { createGrant, submitEvidence } from "@/lib/grants";
import { approveMilestone } from "@/lib/payouts";
import { canSeeGrant } from "@/lib/access";
import { actor, researcher } from "./helpers";
import { ForbiddenError } from "@/lib/auth";

describe("access control", () => {
  it("stops a researcher from approving a milestone", async () => {
    const funder = await actor("FUNDER");
    const r1 = await researcher("VERIFIED");
    const grant = await createGrant(funder.session, {
      title: "Access grant",
      summary: "Role checks",
      currency: "USD",
      totalAmount: 8_000n,
      researcherIds: [r1.user.id],
      activate: true,
      milestones: [
        {
          title: "M1",
          description: "x",
          amount: 8_000n,
          dueDate: new Date("2026-09-01"),
        },
      ],
    });
    await submitEvidence(r1.session, grant.milestones[0].id, { notes: "Done." });
    await expect(
      approveMilestone(r1.session, grant.milestones[0].id),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("hides another funder's grant from a grant officer", async () => {
    const a = await actor("FUNDER");
    const b = await actor("FUNDER");
    const r1 = await researcher();
    const grant = await createGrant(a.session, {
      title: "Alpha only",
      summary: "Private to org A",
      currency: "USD",
      totalAmount: 5_000n,
      researcherIds: [r1.user.id],
      activate: true,
      milestones: [
        {
          title: "M1",
          description: "x",
          amount: 5_000n,
          dueDate: new Date("2026-09-01"),
        },
      ],
    });
    expect(await canSeeGrant(a.session, grant.id)).toBe(true);
    expect(await canSeeGrant(b.session, grant.id)).toBe(false);
    expect(await canSeeGrant(r1.session, grant.id)).toBe(true);
    const outsider = await researcher();
    expect(await canSeeGrant(outsider.session, grant.id)).toBe(false);
  });

  it("refuses grant creation by a researcher", async () => {
    const r1 = await researcher();
    await expect(
      createGrant(r1.session, {
        title: "Nope",
        summary: "Researchers cannot mint awards",
        currency: "USD",
        totalAmount: 1_000n,
        researcherIds: [r1.user.id],
        milestones: [
          {
            title: "M1",
            description: "x",
            amount: 1_000n,
            dueDate: new Date(),
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
