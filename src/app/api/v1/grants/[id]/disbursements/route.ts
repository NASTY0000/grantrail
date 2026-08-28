import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiKey, apiError } from "@/lib/api-guard";
import { jsonSafe } from "@/lib/serialize";

export async function GET(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = await requireApiKey(req);
  if ("response" in auth) return auth.response;
  const grant = await prisma.grant.findUnique({ where: { id: params.id } });
  if (!grant) return apiError("Grant not found", 404);
  const [ledger, payouts] = await Promise.all([
    prisma.ledgerEntry.findMany({
      where: { grantId: params.id, type: { in: ["DISBURSEMENT", "PAYOUT"] } },
      orderBy: { createdAt: "asc" },
    }),
    prisma.payout.findMany({
      where: { grantId: params.id },
      orderBy: { createdAt: "asc" },
    }),
  ]);
  return NextResponse.json(
    jsonSafe({
      grant_id: params.id,
      disbursements: ledger.map((e) => ({
        id: e.id,
        type: e.type.toLowerCase(),
        amount: e.amount.toString(),
        currency: e.currency,
        reference: e.reference,
        milestone_id: e.milestoneId,
        researcher_id: e.researcherId,
        created_at: e.createdAt.toISOString(),
        memo: e.memo,
      })),
      payouts: payouts.map((p) => ({
        id: p.id,
        reference: p.reference,
        amount: p.amount.toString(),
        currency: p.currency,
        destination_last4: p.destinationLast4,
        status: p.status.toLowerCase(),
        provider: p.provider,
        sent_at: p.sentAt?.toISOString() ?? null,
      })),
    }),
  );
}
