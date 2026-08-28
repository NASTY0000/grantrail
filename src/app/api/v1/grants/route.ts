import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireApiKey, apiError } from "@/lib/api-guard";
import { createGrant, publicGrant } from "@/lib/grants";
import { toMinor } from "@/lib/money";
import { jsonSafe } from "@/lib/serialize";
import { DomainError } from "@/lib/auth";

const bodySchema = z.object({
  title: z.string().min(3),
  summary: z.string().min(3),
  currency: z.enum(["NGN", "USD"]),
  total_amount: z.union([z.string(), z.number()]),
  researcher_ids: z.array(z.string()).min(1),
  activate: z.boolean().optional(),
  milestones: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string().min(1),
        amount: z.union([z.string(), z.number()]),
        due_date: z.string(),
      }),
    )
    .min(1),
});

export async function POST(req: Request) {
  const auth = await requireApiKey(req);
  if ("response" in auth) return auth.response;
  const json = await req.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return apiError(parsed.error.issues.map((i) => i.message).join("; "));
  }
  const actor = await prisma.user.findUnique({
    where: { id: auth.key.createdById },
  });
  if (!actor) return apiError("Key owner no longer exists", 401);
  try {
    const grant = await createGrant(
      {
        id: actor.id,
        email: actor.email,
        name: actor.name,
        role: actor.role as "FUNDER" | "ADMIN",
        kycStatus: actor.kycStatus,
        organizationId: actor.organizationId,
      },
      {
        title: parsed.data.title,
        summary: parsed.data.summary,
        currency: parsed.data.currency,
        totalAmount: toMinor(parsed.data.total_amount, parsed.data.currency),
        researcherIds: parsed.data.researcher_ids,
        activate: parsed.data.activate ?? true,
        milestones: parsed.data.milestones.map((m) => ({
          title: m.title,
          description: m.description,
          amount: toMinor(m.amount, parsed.data.currency),
          dueDate: new Date(m.due_date),
        })),
      },
    );
    return NextResponse.json(jsonSafe({ grant: publicGrant(grant) }), {
      status: 201,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create grant";
    const status = err instanceof DomainError ? err.status : 400;
    return apiError(message, status);
  }
}

export async function GET(req: Request) {
  const auth = await requireApiKey(req);
  if ("response" in auth) return auth.response;
  const grants = await prisma.grant.findMany({
    include: { funderOrg: true, researchers: true, milestones: true },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return NextResponse.json(
    jsonSafe({ grants: grants.map(publicGrant) }),
  );
}
