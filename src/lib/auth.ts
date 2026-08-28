import { compare, hash } from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { SESSION_COOKIE } from "./session-cookie";

export const ROLES = [
  "ADMIN",
  "FUNDER",
  "RESEARCHER",
  "INSTITUTION_OFFICE",
] as const;
export type Role = (typeof ROLES)[number];

export { SESSION_COOKIE };

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  kycStatus: string;
  organizationId: string | null;
};

function secret() {
  const s =
    process.env.SESSION_SECRET ||
    "grantrail-demo-session-secret-change-in-production-min-32b";
  if (!s || s.length < 16) {
    throw new Error("SESSION_SECRET is not configured");
  }
  return new TextEncoder().encode(s);
}

export async function hashPassword(password: string) {
  return hash(password, 10);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return compare(password, passwordHash);
}

export async function signSession(user: SessionUser) {
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
    kycStatus: user.kycStatus,
    organizationId: user.organizationId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());
}

export async function readSessionToken(
  token: string,
): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub || typeof payload.email !== "string") return null;
    return {
      id: payload.sub,
      email: payload.email,
      name: String(payload.name ?? ""),
      role: payload.role as Role,
      kycStatus: String(payload.kycStatus ?? "PENDING"),
      organizationId: (payload.organizationId as string | null) ?? null,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const store = cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await readSessionToken(token);
  if (!session) return null;
  const fresh = await prisma.user.findUnique({ where: { id: session.id } });
  if (!fresh) return null;
  return {
    id: fresh.id,
    email: fresh.email,
    name: fresh.name,
    role: fresh.role as Role,
    kycStatus: fresh.kycStatus,
    organizationId: fresh.organizationId,
  };
}

export async function requireSession(): Promise<SessionUser> {
  const s = await getSession();
  if (!s) {
    throw new AuthError("Not authenticated", 401);
  }
  return s;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export class ForbiddenError extends Error {
  status = 403;
  constructor(message = "Forbidden") {
    super(message);
  }
}

export class DomainError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
