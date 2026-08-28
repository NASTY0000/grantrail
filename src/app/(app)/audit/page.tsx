import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function AuditPage() {
  const user = await requireSession();
  if (user.role !== "ADMIN" && user.role !== "FUNDER") redirect("/dashboard");
  const logs = await prisma.auditLog.findMany({
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-rail-700">Who did what</p>
      <h1 className="mt-1 font-display text-4xl">Audit log</h1>
      <div className="mt-8 overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-ledger text-xs uppercase tracking-wider text-ink-600">
            <tr>
              <th className="px-5 py-3">When</th>
              <th className="px-5 py-3">Actor</th>
              <th className="px-5 py-3">Action</th>
              <th className="px-5 py-3">Entity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-900/5">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-5 py-2 text-xs">{l.createdAt.toISOString().slice(0, 19)}</td>
                <td className="px-5 py-2">{l.actor?.name ?? "system"}</td>
                <td className="px-5 py-2 font-mono text-xs">{l.action}</td>
                <td className="px-5 py-2 text-xs">
                  {l.entityType} {l.entityId ?? ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
