import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Money } from "@/components/Money";
import { StatusBadge } from "@/components/StatusBadge";
import { RetryPayoutButton } from "@/components/GrantControls";
import Link from "next/link";

export default async function PayoutsPage() {
  const user = await requireSession();
  const where =
    user.role === "RESEARCHER"
      ? { researcherId: user.id }
      : user.role === "FUNDER"
        ? { grant: { funderOrgId: user.organizationId ?? "__none__" } }
        : {};
  const payouts = await prisma.payout.findMany({
    where,
    include: { grant: true, researcher: true, milestone: true },
    orderBy: { createdAt: "desc" },
  });
  const isOfficer = user.role === "FUNDER" || user.role === "ADMIN";
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-rail-700">DEMO rail</p>
      <h1 className="mt-1 font-display text-4xl">Payouts</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-600">
        Every payout has a reference, amount, destination last-4, and status.
        Nothing is sent on live payment keys.
      </p>
      <div className="mt-8 overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-ledger text-xs uppercase tracking-wider text-ink-600">
            <tr>
              <th className="px-5 py-3">Reference</th>
              <th className="px-5 py-3">Grant / milestone</th>
              <th className="px-5 py-3">Researcher</th>
              <th className="px-5 py-3">Amount</th>
              <th className="px-5 py-3">Dest</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-900/5">
            {payouts.map((p) => (
              <tr key={p.id}>
                <td className="px-5 py-3 font-mono text-xs">{p.reference}</td>
                <td className="px-5 py-3">
                  <Link href={`/grants/${p.grantId}`} className="hover:underline">
                    {p.grant.title}
                  </Link>
                  <div className="text-xs text-ink-600">{p.milestone.title}</div>
                </td>
                <td className="px-5 py-3">{p.researcher.name}</td>
                <td className="px-5 py-3">
                  <Money amount={p.amount} currency={p.currency} />
                </td>
                <td className="px-5 py-3">****{p.destinationLast4}</td>
                <td className="px-5 py-3">
                  <StatusBadge value={p.status} />
                  {p.failureReason ? (
                    <div className="mt-1 max-w-xs text-xs text-rose-700">{p.failureReason}</div>
                  ) : null}
                </td>
                <td className="px-5 py-3">
                  {isOfficer && (p.status === "BLOCKED_KYC" || p.status === "FAILED") ? (
                    <RetryPayoutButton payoutId={p.id} />
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
