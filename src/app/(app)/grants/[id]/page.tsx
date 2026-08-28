import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { canSeeGrant } from "@/lib/access";
import { loadGrant } from "@/lib/queries";
import { Money } from "@/components/Money";
import { StatusBadge } from "@/components/StatusBadge";
import { ApproveReject, SubmitEvidenceForm } from "@/components/MilestoneActions";
import {
  ActivateButton,
  EndorseForm,
  RetryPayoutButton,
  StatusButtons,
} from "@/components/GrantControls";
import { formatMoney } from "@/lib/money";

export default async function GrantDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await requireSession();
  if (!(await canSeeGrant(user, params.id))) notFound();
  const loaded = await loadGrant(params.id);
  if (!loaded) notFound();
  const { grant, balances, reconciliation } = loaded;
  const isOfficer = user.role === "FUNDER" || user.role === "ADMIN";
  const isResearcher = user.role === "RESEARCHER";
  const isOffice = user.role === "INSTITUTION_OFFICE";

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-rail-700">
            {grant.funderOrg.name}
          </p>
          <h1 className="mt-1 font-display text-4xl">{grant.title}</h1>
          <p className="mt-3 max-w-2xl text-sm text-ink-600">{grant.summary}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <StatusBadge value={grant.status} />
            <span className="text-sm">
              <Money amount={grant.totalAmount} currency={grant.currency} />
            </span>
          </div>
        </div>
        <div className="space-y-2">
          {isOfficer && grant.status === "DRAFT" ? (
            <ActivateButton grantId={grant.id} />
          ) : null}
          {isOfficer ? <StatusButtons grantId={grant.id} status={grant.status} /> : null}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {(
          [
            ["Pool", balances.GRANT_POOL],
            ["On hold", balances.MILESTONE_HOLD],
            ["Payable", balances.RESEARCHER_PAYABLE],
            ["Paid", balances.RESEARCHER_PAID],
          ] as const
        ).map(([label, amt]) => (
          <div
            key={label}
            className="rounded-2xl border border-ink-900/10 bg-white p-4 shadow-card"
          >
            <div className="text-xs uppercase tracking-widest text-ink-600">{label}</div>
            <div className="mt-1 text-lg">
              <Money amount={amt} currency={grant.currency} />
            </div>
          </div>
        ))}
      </div>
      <p className={`text-xs ${reconciliation.ok ? "text-rail-700" : "text-rose-700"}`}>
        Ledger {reconciliation.ok ? "reconciles" : `broken: ${reconciliation.issues.join("; ")}`}
      </p>

      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">Researchers</h2>
        <ul className="mt-3 divide-y divide-ink-900/5">
          {grant.researchers.map((r) => (
            <li key={r.id} className="flex items-center justify-between py-3 text-sm">
              <div>
                <div className="font-medium">{r.researcher.name}</div>
                <div className="text-xs text-ink-600">
                  {r.researcher.email} · ****{r.researcher.payoutAccountLast4}
                </div>
              </div>
              <StatusBadge value={r.researcher.kycStatus} />
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="font-display text-2xl">Milestones</h2>
        {grant.milestones.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs uppercase tracking-widest text-ink-600">
                  Milestone {m.sortOrder}
                </div>
                <h3 className="font-display text-xl">{m.title}</h3>
                <p className="mt-1 text-sm text-ink-600">{m.description}</p>
                <p className="mt-2 text-xs text-ink-600">
                  Due {m.dueDate.toISOString().slice(0, 10)} ·{" "}
                  {formatMoney(m.amount, grant.currency)}
                </p>
              </div>
              <StatusBadge value={m.status} />
            </div>
            {m.evidenceNotes ? (
              <div className="mt-4 rounded-xl bg-ledger p-4 text-sm">
                <div className="text-xs uppercase tracking-widest text-ink-600">
                  Evidence
                </div>
                <p className="mt-1">{m.evidenceNotes}</p>
                {m.evidenceUrl ? (
                  <a
                    href={m.evidenceUrl}
                    className="mt-1 inline-block text-xs text-rail-700 underline"
                  >
                    {m.evidenceUrl}
                  </a>
                ) : null}
              </div>
            ) : null}
            {m.rejectionReason ? (
              <p className="mt-2 text-sm text-rose-700">Rejected: {m.rejectionReason}</p>
            ) : null}
            {isResearcher && (m.status === "PENDING" || m.status === "REJECTED") ? (
              <SubmitEvidenceForm milestoneId={m.id} />
            ) : null}
            {isOfficer && m.status === "SUBMITTED" ? (
              <ApproveReject milestoneId={m.id} />
            ) : null}
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">Payouts</h2>
        {grant.payouts.length === 0 ? (
          <p className="mt-3 text-sm text-ink-600">No payouts yet.</p>
        ) : (
          <table className="mt-3 w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-ink-600">
              <tr>
                <th className="py-2">Reference</th>
                <th>Researcher</th>
                <th>Amount</th>
                <th>Dest</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-900/5">
              {grant.payouts.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 font-mono text-xs">{p.reference}</td>
                  <td>{p.researcher.name}</td>
                  <td>
                    <Money amount={p.amount} currency={p.currency} />
                  </td>
                  <td>****{p.destinationLast4}</td>
                  <td>
                    <StatusBadge value={p.status} />
                  </td>
                  <td>
                    {isOfficer && (p.status === "BLOCKED_KYC" || p.status === "FAILED") ? (
                      <RetryPayoutButton payoutId={p.id} />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">Ledger</h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="uppercase tracking-wider text-ink-600">
              <tr>
                <th className="py-2">When</th>
                <th>Type</th>
                <th>From</th>
                <th>To</th>
                <th>Amount</th>
                <th>Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-900/5">
              {grant.ledger.map((e) => (
                <tr key={e.id}>
                  <td className="py-2">{e.createdAt.toISOString().slice(0, 19)}</td>
                  <td>{e.type}</td>
                  <td>{e.fromAccount}</td>
                  <td>{e.toAccount}</td>
                  <td>
                    <Money amount={e.amount} currency={e.currency} />
                  </td>
                  <td className="font-mono">{e.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">Institution endorsement</h2>
        {grant.endorsements.length === 0 ? (
          <p className="mt-2 text-sm text-ink-600">No endorsements yet. Optional.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {grant.endorsements.map((e) => (
              <li key={e.id}>
                <StatusBadge value={e.status} /> {e.organization.name} — {e.endorsedBy.name}
                {e.notes ? <span className="text-ink-600"> · {e.notes}</span> : null}
              </li>
            ))}
          </ul>
        )}
        {isOffice ? <EndorseForm grantId={grant.id} /> : null}
      </section>
    </div>
  );
}
