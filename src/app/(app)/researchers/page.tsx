import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { StatusBadge } from "@/components/StatusBadge";

export default async function ResearchersPage() {
  const user = await requireSession();
  if (user.role === "RESEARCHER") redirect("/dashboard");
  const researchers = await prisma.user.findMany({
    where: { role: "RESEARCHER" },
    include: {
      grantLinks: { include: { grant: true } },
      payouts: true,
    },
    orderBy: { name: "asc" },
  });
  return (
    <div>
      <p className="text-xs uppercase tracking-[0.2em] text-rail-700">Investigators</p>
      <h1 className="mt-1 font-display text-4xl">Researchers</h1>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {researchers.map((r) => (
          <div key={r.id} className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-card">
            <div className="flex items-start justify-between">
              <div>
                <div className="font-display text-xl">{r.name}</div>
                <div className="text-sm text-ink-600">{r.email}</div>
                <div className="mt-1 text-xs text-ink-600">
                  {r.payoutBank} · ****{r.payoutAccountLast4}
                </div>
              </div>
              <StatusBadge value={r.kycStatus} />
            </div>
            <div className="mt-3 text-xs text-ink-600">
              {r.grantLinks.length} grant(s) · {r.payouts.filter((p) => p.status === "SENT").length} sent payouts
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
