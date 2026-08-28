import { redirect } from "next/navigation";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/StatusBadge";
import { VerifyKycButton } from "@/components/AdminActions";
import { reconcileAll } from "@/lib/ledger";

export default async function AdminPage() {
  const user = await requireSession();
  if (user.role !== "ADMIN") redirect("/dashboard");
  const [users, recs, keys, deliveries] = await Promise.all([
    prisma.user.findMany({ include: { organization: true }, orderBy: { role: "asc" } }),
    reconcileAll(prisma),
    prisma.apiKey.count(),
    prisma.webhookDelivery.count(),
  ]);
  const broken = recs.filter((r) => !r.ok);
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-rail-700">Platform</p>
        <h1 className="mt-1 font-display text-4xl">Admin</h1>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-card">
          <div className="text-xs uppercase tracking-widest text-ink-600">Ledger</div>
          <div className="mt-2 font-display text-2xl">
            {broken.length === 0 ? "Reconciled" : `${broken.length} broken`}
          </div>
        </div>
        <Link href="/admin/api-keys" className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-card">
          <div className="text-xs uppercase tracking-widest text-ink-600">API keys</div>
          <div className="mt-2 font-display text-2xl">{keys}</div>
        </Link>
        <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-card">
          <div className="text-xs uppercase tracking-widest text-ink-600">Webhook deliveries</div>
          <div className="mt-2 font-display text-2xl">{deliveries}</div>
        </div>
      </div>
      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">People & KYC</h2>
        <table className="mt-4 w-full text-left text-sm">
          <thead className="text-xs uppercase tracking-wider text-ink-600">
            <tr>
              <th className="py-2">Name</th>
              <th>Role</th>
              <th>Org</th>
              <th>KYC</th>
              <th></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-900/5">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-2">
                  <div className="font-medium">{u.name}</div>
                  <div className="text-xs text-ink-600">{u.email}</div>
                </td>
                <td>
                  <StatusBadge value={u.role} />
                </td>
                <td>{u.organization?.name ?? "—"}</td>
                <td>
                  {u.role === "RESEARCHER" ? <StatusBadge value={u.kycStatus} /> : "—"}
                </td>
                <td>
                  {u.role === "RESEARCHER" && u.kycStatus !== "VERIFIED" ? (
                    <VerifyKycButton researcherId={u.id} />
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
