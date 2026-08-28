import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiKey, apiError } from "@/lib/api-guard";
import { jsonSafe } from "@/lib/serialize";
import { asBigInt } from "@/lib/money";

export async function GET(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = await requireApiKey(req);
  if ("response" in auth) return auth.response;
  const researcher = await prisma.user.findUnique({
    where: { id: params.id },
  });
  if (!researcher || researcher.role !== "RESEARCHER") {
    return apiError("Researcher not found", 404);
  }
  const payouts = await prisma.payout.findMany({
    where: { researcherId: params.id },
    orderBy: { createdAt: "desc" },
  });
  const sent = payouts.filter((p) => p.status === "SENT");
  const blocked = payouts.filter((p) => p.status === "BLOCKED_KYC");
  const totalSent = sent.reduce((a, p) => a + asBigInt(p.amount), 0n);
  return NextResponse.json(
    jsonSafe({
      researcher_id: researcher.id,
      name: researcher.name,
      kyc_status: researcher.kycStatus.toLowerCase(),
      payout_ready: researcher.kycStatus === "VERIFIED",
      destination_last4: researcher.payoutAccountLast4,
      totals: {
        sent_count: sent.length,
        blocked_count: blocked.length,
        sent_amount: totalSent.toString(),
      },
      payouts: payouts.map((p) => ({
        id: p.id,
        grant_id: p.grantId,
        milestone_id: p.milestoneId,
        reference: p.reference,
        amount: p.amount.toString(),
        currency: p.currency,
        destination_last4: p.destinationLast4,
        status: p.status.toLowerCase(),
        failure_reason: p.failureReason,
        sent_at: p.sentAt?.toISOString() ?? null,
      })),
    }),
  );
}
