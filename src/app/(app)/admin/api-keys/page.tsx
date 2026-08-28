import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CreateApiKeyForm } from "@/components/AdminActions";
import { StatusBadge } from "@/components/StatusBadge";

export default async function ApiKeysPage() {
  const user = await requireSession();
  if (user.role !== "ADMIN" && user.role !== "FUNDER") redirect("/dashboard");
  const keys = await prisma.apiKey.findMany({
    include: { createdBy: true },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-rail-700">Partners</p>
        <h1 className="mt-1 font-display text-4xl">API keys</h1>
        <p className="mt-2 text-sm text-ink-600">
          Keys authenticate the ResearchFlow integration API. The full secret is shown once.
        </p>
      </div>
      <CreateApiKeyForm />
      <div className="overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-ledger text-xs uppercase tracking-wider text-ink-600">
            <tr>
              <th className="px-5 py-3">Name</th>
              <th className="px-5 py-3">Partner</th>
              <th className="px-5 py-3">Prefix</th>
              <th className="px-5 py-3">Webhook</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-900/5">
            {keys.map((k) => (
              <tr key={k.id}>
                <td className="px-5 py-3">{k.name}</td>
                <td className="px-5 py-3">{k.partnerName}</td>
                <td className="px-5 py-3 font-mono text-xs">{k.keyPrefix}…</td>
                <td className="px-5 py-3 text-xs">{k.webhookUrl ?? "—"}</td>
                <td className="px-5 py-3">
                  <StatusBadge value={k.revokedAt ? "REVOKED" : "ACTIVE"} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
