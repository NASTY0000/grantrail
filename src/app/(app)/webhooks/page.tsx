import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/StatusBadge";

export default async function WebhooksPage() {
  const user = await requireSession();
  if (user.role !== "ADMIN" && user.role !== "FUNDER") redirect("/dashboard");
  const deliveries = await prisma.webhookDelivery.findMany({
    include: { apiKey: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-rail-700">Outbound</p>
      <h1 className="mt-1 font-display text-4xl">Webhook deliveries</h1>
      <p className="mt-2 max-w-2xl text-sm text-ink-600">
        Events are signed with HMAC-SHA256. Retry schedule: 1m, 5m, 30m, 2h, 24h.
        See /docs/webhooks.md.
      </p>
      <div className="mt-8 overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-ledger text-xs uppercase tracking-wider text-ink-600">
            <tr>
              <th className="px-5 py-3">When</th>
              <th className="px-5 py-3">Event</th>
              <th className="px-5 py-3">Partner</th>
              <th className="px-5 py-3">Attempts</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-900/5">
            {deliveries.map((d) => (
              <tr key={d.id}>
                <td className="px-5 py-2 text-xs">{d.createdAt.toISOString().slice(0, 19)}</td>
                <td className="px-5 py-2 font-mono text-xs">{d.eventType}</td>
                <td className="px-5 py-2">{d.apiKey?.partnerName ?? "—"}</td>
                <td className="px-5 py-2">{d.attempts}</td>
                <td className="px-5 py-2">
                  <StatusBadge value={d.status} />
                  {d.lastError ? (
                    <div className="mt-1 max-w-sm text-xs text-rose-700">{d.lastError}</div>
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
