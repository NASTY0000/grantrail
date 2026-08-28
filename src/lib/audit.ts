import type { Prisma, PrismaClient } from "@prisma/client";
import { newId } from "./ids";

type Tx = Prisma.TransactionClient | PrismaClient;

export async function writeAudit(
  tx: Tx,
  input: {
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: unknown;
    ip?: string | null;
  },
) {
  return tx.auditLog.create({
    data: {
      id: newId(),
      actorId: input.actorId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: JSON.stringify(input.metadata ?? {}),
      ip: input.ip ?? null,
    },
  });
}
