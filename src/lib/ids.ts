import { randomBytes, randomUUID } from "crypto";

export function cuidLike() {
  return randomUUID().replace(/-/g, "").slice(0, 24);
}

export function newId(prefix?: string) {
  const id = randomUUID();
  return prefix ? `${prefix}_${id}` : id;
}

export function randomToken(bytes = 24) {
  return randomBytes(bytes).toString("hex");
}

export function payoutReference() {
  const y = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  return `GR-PAY-${y}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export function ledgerReference(type: string) {
  return `GR-LED-${type.slice(0, 3).toUpperCase()}-${randomBytes(6).toString("hex").toUpperCase()}`;
}
