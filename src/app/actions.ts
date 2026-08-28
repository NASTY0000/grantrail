"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import {
  SESSION_COOKIE,
  getSession,
  requireSession,
  signSession,
  verifyPassword,
  type SessionUser,
} from "@/lib/auth";
import { createGrant, activateGrant, submitEvidence, rejectMilestone, endorseGrant, setGrantStatus } from "@/lib/grants";
import { approveMilestone, retryBlockedPayout, verifyKyc } from "@/lib/payouts";
import { createApiKey } from "@/lib/api-keys";
import { toMinor } from "@/lib/money";
import { DomainError, AuthError, ForbiddenError } from "@/lib/auth";

function fail(err: unknown): never {
  if (err instanceof AuthError || err instanceof ForbiddenError || err instanceof DomainError) {
    throw err;
  }
  throw err;
}

export async function loginAction(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "Invalid email or password" };
  }
  const session: SessionUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as SessionUser["role"],
    kycStatus: user.kycStatus,
    organizationId: user.organizationId,
  };
  const token = await signSession(session);
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  redirect("/dashboard");
}

export async function logoutAction() {
  cookies().delete(SESSION_COOKIE);
  redirect("/login");
}

export async function createGrantAction(formData: FormData) {
  const actor = await requireSession();
  const title = String(formData.get("title") ?? "");
  const summary = String(formData.get("summary") ?? "");
  const currency = String(formData.get("currency") ?? "USD") as "NGN" | "USD";
  const totalAmount = toMinor(String(formData.get("totalAmount") ?? "0"), currency);
  const researcherIds = formData.getAll("researcherIds").map(String).filter(Boolean);
  const count = Number(formData.get("milestoneCount") ?? 0);
  const milestones = [];
  for (let i = 0; i < count; i++) {
    milestones.push({
      title: String(formData.get(`m_${i}_title`) ?? ""),
      description: String(formData.get(`m_${i}_description`) ?? ""),
      amount: toMinor(String(formData.get(`m_${i}_amount`) ?? "0"), currency),
      dueDate: new Date(String(formData.get(`m_${i}_due`) ?? "")),
    });
  }
  const activate = String(formData.get("activate") ?? "") === "1";
  try {
    const grant = await createGrant(actor, {
      title,
      summary,
      currency,
      totalAmount,
      researcherIds,
      milestones,
      activate,
    });
    revalidatePath("/grants");
    redirect(`/grants/${grant.id}`);
  } catch (err) {
    if (err instanceof DomainError || err instanceof ForbiddenError || err instanceof AuthError) {
      return { error: err.message };
    }
    throw err;
  }
}

export async function activateGrantAction(grantId: string) {
  const actor = await requireSession();
  try {
    await activateGrant(actor, grantId);
  } catch (err) {
    fail(err);
  }
  revalidatePath(`/grants/${grantId}`);
}

export async function submitEvidenceAction(formData: FormData) {
  const actor = await requireSession();
  const milestoneId = String(formData.get("milestoneId") ?? "");
  const notes = String(formData.get("notes") ?? "");
  const url = String(formData.get("url") ?? "");
  try {
    await submitEvidence(actor, milestoneId, { notes, url });
  } catch (err) {
    if (err instanceof DomainError || err instanceof ForbiddenError) {
      return { error: err.message };
    }
    throw err;
  }
  revalidatePath("/grants");
  return { ok: true };
}

export async function approveMilestoneAction(milestoneId: string) {
  const actor = await requireSession();
  try {
    await approveMilestone(actor, milestoneId);
  } catch (err) {
    if (err instanceof DomainError || err instanceof ForbiddenError) {
      return { error: err.message };
    }
    throw err;
  }
  revalidatePath("/grants");
  revalidatePath("/payouts");
  revalidatePath("/ledger");
  return { ok: true };
}

export async function rejectMilestoneAction(formData: FormData) {
  const actor = await requireSession();
  try {
    await rejectMilestone(
      actor,
      String(formData.get("milestoneId") ?? ""),
      String(formData.get("reason") ?? ""),
    );
  } catch (err) {
    if (err instanceof DomainError || err instanceof ForbiddenError) {
      return { error: err.message };
    }
    throw err;
  }
  revalidatePath("/grants");
  return { ok: true };
}

export async function endorseGrantAction(formData: FormData) {
  const actor = await requireSession();
  try {
    await endorseGrant(
      actor,
      String(formData.get("grantId") ?? ""),
      String(formData.get("notes") ?? ""),
    );
  } catch (err) {
    if (err instanceof DomainError || err instanceof ForbiddenError) {
      return { error: err.message };
    }
    throw err;
  }
  revalidatePath("/grants");
  return { ok: true };
}

export async function setStatusAction(grantId: string, status: "PAUSED" | "ACTIVE" | "CLAWBACK") {
  const actor = await requireSession();
  await setGrantStatus(actor, grantId, status);
  revalidatePath(`/grants/${grantId}`);
}

export async function retryPayoutAction(payoutId: string) {
  const actor = await requireSession();
  try {
    await retryBlockedPayout(actor, payoutId);
  } catch (err) {
    if (err instanceof DomainError || err instanceof ForbiddenError) {
      return { error: err.message };
    }
    throw err;
  }
  revalidatePath("/payouts");
  return { ok: true };
}

export async function verifyKycAction(researcherId: string) {
  const actor = await requireSession();
  try {
    await verifyKyc(actor, researcherId);
  } catch (err) {
    if (err instanceof DomainError || err instanceof ForbiddenError) {
      return { error: err.message };
    }
    throw err;
  }
  revalidatePath("/admin");
  return { ok: true };
}

export async function createApiKeyAction(formData: FormData) {
  const actor = await requireSession();
  if (actor.role !== "ADMIN" && actor.role !== "FUNDER") {
    return { error: "Only funders and admins can issue API keys" };
  }
  const created = await createApiKey({
    name: String(formData.get("name") ?? "Partner key"),
    partnerName: String(formData.get("partnerName") ?? "ResearchFlow"),
    createdById: actor.id,
    webhookUrl: String(formData.get("webhookUrl") ?? "") || null,
  });
  revalidatePath("/admin/api-keys");
  return {
    raw: created.raw,
    webhookSecret: created.row.webhookSecret,
    prefix: created.row.keyPrefix,
  };
}

export async function getCurrentUser() {
  return getSession();
}
