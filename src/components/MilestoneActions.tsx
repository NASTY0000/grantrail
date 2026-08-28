"use client";

import { useState } from "react";
import {
  approveMilestoneAction,
  rejectMilestoneAction,
  submitEvidenceAction,
} from "@/app/actions";

export function SubmitEvidenceForm({ milestoneId }: { milestoneId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function action(formData: FormData) {
    setPending(true);
    setError(null);
    const res = await submitEvidenceAction(formData);
    if (res?.error) {
      setError(res.error);
      setPending(false);
    }
  }
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="milestoneId" value={milestoneId} />
      <textarea
        name="notes"
        required
        rows={3}
        placeholder="What was delivered, where it lives, and how to verify it."
        className="w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2 text-sm"
      />
      <input
        name="url"
        placeholder="Evidence URL (optional)"
        className="w-full rounded-lg border border-ink-900/15 bg-paper px-3 py-2 text-sm"
      />
      {error ? <p className="text-xs text-rose-700">{error}</p> : null}
      <button
        disabled={pending}
        className="rounded-full bg-ink-800 px-4 py-1.5 text-sm font-semibold text-paper"
      >
        {pending ? "Submitting…" : "Submit evidence"}
      </button>
    </form>
  );
}

export function ApproveReject({ milestoneId }: { milestoneId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function approve() {
    setPending(true);
    setError(null);
    const res = await approveMilestoneAction(milestoneId);
    if (res?.error) {
      setError(res.error);
      setPending(false);
    }
  }
  async function reject(formData: FormData) {
    setPending(true);
    setError(null);
    const res = await rejectMilestoneAction(formData);
    if (res?.error) {
      setError(res.error);
      setPending(false);
    }
  }
  return (
    <div className="mt-3 space-y-2">
      <button
        type="button"
        disabled={pending}
        onClick={approve}
        className="rounded-full bg-rail-600 px-4 py-1.5 text-sm font-semibold text-white"
      >
        {pending ? "Posting to ledger…" : "Approve & disburse"}
      </button>
      <form action={reject} className="flex gap-2">
        <input type="hidden" name="milestoneId" value={milestoneId} />
        <input
          name="reason"
          placeholder="Rejection reason"
          className="flex-1 rounded-lg border border-ink-900/15 bg-paper px-3 py-1.5 text-sm"
        />
        <button className="text-sm text-rose-700" disabled={pending}>
          Reject
        </button>
      </form>
      {error ? <p className="text-xs text-rose-700">{error}</p> : null}
    </div>
  );
}
