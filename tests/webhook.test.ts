import { describe, expect, it } from "vitest";
import {
  signWebhookPayload,
  verifyWebhookSignature,
  enqueueWebhook,
} from "@/lib/webhooks";
import { hashApiKey } from "@/lib/api-keys";
import { prisma } from "@/lib/db";
import { actor } from "./helpers";
import { randomUUID } from "crypto";

describe("webhook signatures", () => {
  it("round-trips HMAC signatures", () => {
    const secret = "whsec_test_abc";
    const body = JSON.stringify({ type: "grant.created", id: "evt_1" });
    const timestamp = 1_700_000_000;
    const { signature } = signWebhookPayload(secret, timestamp, body);
    const realNow = Date.now;
    Date.now = () => timestamp * 1000;
    try {
      expect(verifyWebhookSignature(secret, signature, body)).toBe(true);
      expect(verifyWebhookSignature(secret, signature, body + "x")).toBe(false);
      expect(verifyWebhookSignature("other", signature, body)).toBe(false);
    } finally {
      Date.now = realNow;
    }
  });

  it("rejects stale timestamps", () => {
    const secret = "whsec_test_abc";
    const body = "{}";
    const { signature } = signWebhookPayload(secret, 1_000, body);
    expect(verifyWebhookSignature(secret, signature, body, 300)).toBe(false);
  });

  it("enqueues signed deliveries for active partner keys", async () => {
    const funder = await actor("FUNDER");
    await prisma.apiKey.create({
      data: {
        id: randomUUID(),
        name: "RF",
        partnerName: "ResearchFlow",
        keyPrefix: "grk_demo_testxxxx",
        keyHash: hashApiKey("grk_demo_test_webhook_key"),
        webhookUrl: "https://example.test/hooks/grantrail",
        webhookSecret: "whsec_enqueue_test",
        createdById: funder.user.id,
      },
    });
    const { envelope, deliveries } = await enqueueWebhook(prisma, "grant.created", {
      id: "grant_test",
      title: "Hooked",
    });
    expect(envelope.type).toBe("grant.created");
    expect(deliveries.length).toBeGreaterThanOrEqual(1);
    const d = deliveries[0];
    expect(d.delivery.signature).toMatch(/^t=\d+,v1=[0-9a-f]+$/);
    const ts = Number(d.delivery.signature.split(",")[0].slice(2));
    const realNow = Date.now;
    Date.now = () => ts * 1000;
    try {
      expect(
        verifyWebhookSignature(
          "whsec_enqueue_test",
          d.delivery.signature,
          d.delivery.payload,
        ),
      ).toBe(true);
    } finally {
      Date.now = realNow;
    }
  });
});
