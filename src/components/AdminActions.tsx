"use client";

import { useState } from "react";
import { createApiKeyAction, verifyKycAction } from "@/app/actions";

export function VerifyKycButton({ researcherId }: { researcherId: string }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      action={async () => {
        const res = await verifyKycAction(researcherId);
        if (res?.error) setError(res.error);
      }}
    >
      <button className="rounded-full bg-rail-600 px-3 py-1 text-xs font-semibold text-white">
        Verify KYC
      </button>
      {error ? <span className="ml-2 text-xs text-rose-700">{error}</span> : null}
    </form>
  );
}

export function CreateApiKeyForm() {
  const [result, setResult] = useState<{ raw: string; webhookSecret: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function action(formData: FormData) {
    setError(null);
    const res = await createApiKeyAction(formData);
    if ("error" in res && res.error) setError(res.error);
    else if ("raw" in res && res.raw) setResult({ raw: res.raw, webhookSecret: res.webhookSecret });
  }
  return (
    <div className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
      <h2 className="font-display text-2xl">Issue partner key</h2>
      <form action={action} className="mt-4 grid gap-3 md:grid-cols-2">
        <label className="text-sm">
          Key name
          <input name="name" required className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2" defaultValue="ResearchFlow production" />
        </label>
        <label className="text-sm">
          Partner
          <input name="partnerName" required className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2" defaultValue="ResearchFlow" />
        </label>
        <label className="text-sm md:col-span-2">
          Webhook URL (optional)
          <input name="webhookUrl" placeholder="https://partner.example/webhooks/grantrail" className="mt-1 w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2" />
        </label>
        <button className="rounded-full bg-ink-800 px-4 py-2 text-sm font-semibold text-paper">
          Create key
        </button>
      </form>
      {error ? <p className="mt-3 text-sm text-rose-700">{error}</p> : null}
      {result ? (
        <div className="mt-4 rounded-xl bg-ink-900 p-4 text-sm text-paper">
          <p className="text-copper-400">Copy now — the secret is not stored in plaintext.</p>
          <p className="mt-2 font-mono text-xs break-all">API key: {result.raw}</p>
          <p className="mt-1 font-mono text-xs break-all">Webhook secret: {result.webhookSecret}</p>
        </div>
      ) : null}
    </div>
  );
}
