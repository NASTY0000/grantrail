import { prisma } from "./db";
import { dispatchPending } from "./webhooks";

export function kickWebhookRetries() {
  void dispatchPending(prisma).catch((err) => {
    console.error("webhook dispatch", err);
  });
}
