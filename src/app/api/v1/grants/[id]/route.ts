import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireApiKey, apiError } from "@/lib/api-guard";
import { publicGrant, grantInclude } from "@/lib/grants";
import { jsonSafe } from "@/lib/serialize";
import { balancesForGrant, serializeBalances } from "@/lib/ledger";

export async function GET(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = await requireApiKey(req);
  if ("response" in auth) return auth.response;
  const grant = await prisma.grant.findUnique({
    where: { id: params.id },
    include: grantInclude,
  });
  if (!grant) return apiError("Grant not found", 404);
  const balances = await balancesForGrant(prisma, grant.id);
  return NextResponse.json(
    jsonSafe({
      grant: publicGrant(grant),
      balances: serializeBalances(balances),
    }),
  );
}
