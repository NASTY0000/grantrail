"use client";

import { useState } from "react";
import {
  activateGrantAction,
  endorseGrantAction,
  retryPayoutAction,
  setStatusAction,
} from "@/app/actions";

export function ActivateButton({ grantId }: { grantId: string }) {
  const [err, setErr] = useState<string | null>(null);
  return (
    <form
      action={async () => {
        try {
          await activateGrantAction(grantId);
        } catch (e) {
          setErr(e instanceof Error ? e.message : "Failed");
        }
      }}
    >
      <button className="rounded-full bg-rail-600 px-4 py-2 text-sm font-semibold text-white">
        Activate & hold funds
      </button>
      {err ? <p className="mt-2 text-xs text-rose-700">{err}</p> : null}
    </form>
  );
}

export function StatusButtons({
  grantId,
  status,
}: {
  grantId: string;
  status: string;
}) {
  return (
    <div className="flex gap-2">
      {status === "ACTIVE" ? (
        <form action={setStatusAction.bind(null, grantId, "PAUSED")}>
          <button className="rounded-full border border-ink-900/15 px-3 py-1.5 text-xs">
            Pause
          </button>
        </form>
      ) : null}
      {status === "PAUSED" ? (
        <form action={setStatusAction.bind(null, grantId, "ACTIVE")}>
          <button className="rounded-full border border-ink-900/15 px-3 py-1.5 text-xs">
            Resume
          </button>
        </form>
      ) : null}
      {status === "ACTIVE" || status === "PAUSED" ? (
        <form action={setStatusAction.bind(null, grantId, "CLAWBACK")}>
          <button className="rounded-full border border-rose-200 px-3 py-1.5 text-xs text-rose-800">
            Clawback unheld pool
          </button>
        </form>
      ) : null}
    </div>
  );
}

export function EndorseForm({ grantId }: { grantId: string }) {
  const [error, setError] = useState<string | null>(null);
  async function action(formData: FormData) {
    const res = await endorseGrantAction(formData);
    if (res?.error) setError(res.error);
  }
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="grantId" value={grantId} />
      <textarea
        name="notes"
        rows={2}
        placeholder="Endorsement notes from the research office"
        className="w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2 text-sm"
      />
      <button className="rounded-full bg-ink-800 px-4 py-1.5 text-sm font-semibold text-paper">
        Endorse grant
      </button>
      {error ? <p className="text-xs text-rose-700">{error}</p> : null}
    </form>
  );
}

export function RetryPayoutButton({ payoutId }: { payoutId: string }) {
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      action={async () => {
        const res = await retryPayoutAction(payoutId);
        if (res?.error) setError(res.error);
      }}
    >
      <button className="text-xs font-semibold text-rail-700 hover:underline">
        Retry payout
      </button>
      {error ? <span className="ml-2 text-xs text-rose-700">{error}</span> : null}
    </form>
  );
}
