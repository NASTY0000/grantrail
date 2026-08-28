import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { grantWhereFor } from "@/lib/queries";
import { reconcileAll } from "@/lib/ledger";
import { Money } from "@/components/Money";
import { StatusBadge } from "@/components/StatusBadge";
import Link from "next/link";

export default async function LedgerPage() {
  const user = await requireSession();
  const grants = await prisma.grant.findMany({
    where: grantWhereFor(user),
    select: { id: true },
  });
  const ids = grants.map((g) => g.id);
  const entries = await prisma.ledgerEntry.findMany({
    where: { grantId: { in: ids } },
    include: { grant: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const recs = (await reconcileAll(prisma)).filter((r) => ids.includes(r.grantId));
  const broken = recs.filter((r) => !r.ok);
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-rail-700">Immutable</p>
      <h1 className="mt-1 font-display text-4xl">Ledger</h1>
      <p className="mt-2 text-sm text-ink-600">
        Entries are append-only. {recs.length} grants checked, {broken.length} failed reconciliation.
      </p>
      {broken.length > 0 ? (
        <div className="mt-4 rounded-xl bg-rose-50 p-4 text-sm text-rose-800">
          {broken.map((b) => (
            <div key={b.grantId}>{b.grantId}: {b.issues.join("; ")}</div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-rail-700">All visible grants reconcile.</p>
      )}
      <div className="mt-8 overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-card">
        <table className="w-full text-left text-xs">
          <thead className="bg-ledger uppercase tracking-wider text-ink-600">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Grant</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">From → To</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Reference</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-900/5">
            {entries.map((e) => (
              <tr key={e.id}>
                <td className="px-4 py-2">{e.createdAt.toISOString().slice(0, 19)}</td>
                <td className="px-4 py-2">
                  <Link href={`/grants/${e.grantId}`} className="hover:underline">
                    {e.grant.title}
                  </Link>
                </td>
                <td className="px-4 py-2">
                  <StatusBadge value={e.type} />
                </td>
                <td className="px-4 py-2">
                  {e.fromAccount} → {e.toAccount}
                </td>
                <td className="px-4 py-2">
                  <Money amount={e.amount} currency={e.currency} />
                </td>
                <td className="px-4 py-2 font-mono">{e.reference}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
