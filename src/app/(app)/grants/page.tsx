import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { loadGrants } from "@/lib/queries";
import { Money } from "@/components/Money";
import { StatusBadge } from "@/components/StatusBadge";

export default async function GrantsPage() {
  const user = await requireSession();
  const grants = await loadGrants(user);
  const canCreate = user.role === "FUNDER" || user.role === "ADMIN";
  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-rail-700">Portfolio</p>
          <h1 className="mt-1 font-display text-4xl">Grants</h1>
        </div>
        {canCreate ? (
          <Link
            href="/grants/new"
            className="rounded-full bg-rail-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rail-500"
          >
            New grant
          </Link>
        ) : null}
      </div>
      <div className="mt-8 overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-ledger text-xs uppercase tracking-wider text-ink-600">
            <tr>
              <th className="px-5 py-3 font-medium">Title</th>
              <th className="px-5 py-3 font-medium">Funder</th>
              <th className="px-5 py-3 font-medium">Researchers</th>
              <th className="px-5 py-3 font-medium">Total</th>
              <th className="px-5 py-3 font-medium">Milestones</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-900/5">
            {grants.map((g) => (
              <tr key={g.id} className="hover:bg-paper/60">
                <td className="px-5 py-4">
                  <Link href={`/grants/${g.id}`} className="font-medium text-rail-800 hover:underline">
                    {g.title}
                  </Link>
                </td>
                <td className="px-5 py-4">{g.funderOrg.name}</td>
                <td className="px-5 py-4">
                  {g.researchers.map((r) => r.researcher.name.split(" ")[0]).join(", ")}
                </td>
                <td className="px-5 py-4">
                  <Money amount={g.totalAmount} currency={g.currency} />
                </td>
                <td className="px-5 py-4">
                  {g.milestones.filter((m) => m.status === "DISBURSED").length}/{g.milestones.length}
                </td>
                <td className="px-5 py-4">
                  <StatusBadge value={g.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
