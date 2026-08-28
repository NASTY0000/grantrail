import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { prisma } from "./db";
import { newId } from "./ids";

export function hashApiKey(raw: string) {
  return createHash("sha256").update(raw).digest("hex");
}

export function generateApiKey() {
  const raw = `grk_demo_${randomBytes(24).toString("hex")}`;
  return {
    raw,
    hash: hashApiKey(raw),
    prefix: raw.slice(0, 16),
  };
}

export function generateWebhookSecret() {
  return `whsec_${randomBytes(24).toString("hex")}`;
}

export async function createApiKey(input: {
  name: string;
  partnerName: string;
  createdById: string;
  webhookUrl?: string | null;
}) {
  const key = generateApiKey();
  const row = await prisma.apiKey.create({
    data: {
      id: newId(),
      name: input.name,
      partnerName: input.partnerName,
      keyPrefix: key.prefix,
      keyHash: key.hash,
      webhookUrl: input.webhookUrl ?? null,
      webhookSecret: generateWebhookSecret(),
      createdById: input.createdById,
    },
  });
  return { row, raw: key.raw };
}

export async function authenticateApiKey(header: string | null) {
  if (!header) return null;
  const raw = header.startsWith("Bearer ") ? header.slice(7).trim() : header.trim();
  if (!raw.startsWith("grk_")) return null;
  const digest = hashApiKey(raw);
  const key = await prisma.apiKey.findUnique({ where: { keyHash: digest } });
  if (!key || key.revokedAt) return null;
  await prisma.apiKey.update({
    where: { id: key.id },
    data: { lastUsedAt: new Date() },
  });
  return key;
}

export function safeEqual(a: string, b: string) {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}
