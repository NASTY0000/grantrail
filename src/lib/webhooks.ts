import { createHmac, timingSafeEqual } from "crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { newId } from "./ids";

export const WEBHOOK_EVENTS = [
  "grant.created",
  "milestone.approved",
  "disbursement.sent",
  "disbursement.failed",
] as const;

export type WebhookEventType = (typeof WEBHOOK_EVENTS)[number];

export const RETRY_SCHEDULE_SECONDS = [
  60, 300, 1800, 7200, 86400,
] as const;

type Tx = Prisma.TransactionClient | PrismaClient;

export function signWebhookPayload(secret: string, timestamp: number, rawBody: string) {
  const signed = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return { signature: `t=${timestamp},v1=${signed}`, v1: signed };
}

export function verifyWebhookSignature(
  secret: string,
  header: string,
  rawBody: string,
  toleranceSeconds = 300,
) {
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const [k, ...rest] = p.split("=");
      return [k.trim(), rest.join("=")];
    }),
  );
  const timestamp = Number(parts.t);
  const v1 = parts.v1;
  if (!timestamp || !v1) return false;
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - timestamp) > toleranceSeconds) return false;
  const expected = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  const a = Buffer.from(v1, "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function enqueueWebhook(
  tx: Tx,
  eventType: WebhookEventType,
  data: unknown,
) {
  const keys = await tx.apiKey.findMany({
    where: { revokedAt: null, webhookUrl: { not: null } },
  });
  const timestamp = Math.floor(Date.now() / 1000);
  const envelope = {
    id: newId("evt"),
    type: eventType,
    created: new Date().toISOString(),
    data,
  };
  const deliveries = [];
  for (const key of keys) {
    if (!key.webhookUrl) continue;
    const rawBody = JSON.stringify(envelope);
    const { signature } = signWebhookPayload(key.webhookSecret, timestamp, rawBody);
    const delivery = await tx.webhookDelivery.create({
      data: {
        id: newId(),
        apiKeyId: key.id,
        eventType,
        payload: rawBody,
        signature,
        status: "PENDING",
        attempts: 0,
      },
    });
    deliveries.push({ delivery, webhookUrl: key.webhookUrl, secret: key.webhookSecret });
  }
  return { envelope, deliveries };
}

export async function attemptDelivery(
  tx: PrismaClient,
  deliveryId: string,
): Promise<{ ok: boolean; error?: string }> {
  const delivery = await tx.webhookDelivery.findUnique({
    where: { id: deliveryId },
    include: { apiKey: true },
  });
  if (!delivery || !delivery.apiKey?.webhookUrl) {
    return { ok: false, error: "Delivery or destination missing" };
  }
  const url = delivery.apiKey.webhookUrl;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-GrantRail-Signature": delivery.signature,
        "X-GrantRail-Event": delivery.eventType,
        "X-GrantRail-Delivery": delivery.id,
        "User-Agent": "GrantRail-Webhook/1.0",
      },
      body: delivery.payload,
    });
    if (res.ok) {
      await tx.webhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: "DELIVERED",
          attempts: { increment: 1 },
          deliveredAt: new Date(),
          lastError: null,
        },
      });
      return { ok: true };
    }
    const text = await res.text();
    await tx.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "FAILED",
        attempts: { increment: 1 },
        lastError: `HTTP ${res.status} ${text.slice(0, 200)}`,
      },
    });
    return { ok: false, error: `HTTP ${res.status}` };
  } catch (err) {
    const message = err instanceof Error ? err.message : "network error";
    await tx.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        status: "FAILED",
        attempts: { increment: 1 },
        lastError: message,
      },
    });
    return { ok: false, error: message };
  }
}

export async function dispatchPending(tx: PrismaClient) {
  const pending = await tx.webhookDelivery.findMany({
    where: { status: { in: ["PENDING", "FAILED"] }, attempts: { lt: RETRY_SCHEDULE_SECONDS.length } },
    take: 20,
    orderBy: { createdAt: "asc" },
  });
  const results = [];
  for (const d of pending) {
    results.push(await attemptDelivery(tx, d.id));
  }
  return results;
}
