import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { loadGrants } from "@/lib/queries";
import { prisma } from "@/lib/db";
import { Money } from "@/components/Money";
import { StatusBadge } from "@/components/StatusBadge";
import { asBigInt } from "@/lib/money";

export default async function DashboardPage() {
  const user = await requireSession();
  const grants = await loadGrants(user);
  const payouts = await prisma.payout.findMany({
    where:
      user.role === "RESEARCHER"
        ? { researcherId: user.id }
        : user.role === "FUNDER"
          ? { grant: { funderOrgId: user.organizationId ?? "__none__" } }
          : {},
    include: { grant: true, researcher: true },
    orderBy: { createdAt: "desc" },
    take: 6,
  });
  const sent = payouts.filter((p) => p.status === "SENT");
  const active = grants.filter((g) => g.status === "ACTIVE").length;

  return (
    <div>
      <div className="flex flex-col items-stretch gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-[0.2em] text-rail-700">Overview</p>
          <h1 className="mt-1 font-display text-3xl md:text-4xl">Hello, {user.name.split(" ")[0]}</h1>
          <p className="mt-2 max-w-xl text-sm text-ink-600">
            {user.role === "FUNDER"
              ? "Create grants, hold funds per milestone, and release payouts when evidence clears."
              : user.role === "RESEARCHER"
                ? "Submit milestone evidence and track DEMO payouts to your account on file."
                : user.role === "INSTITUTION_OFFICE"
                  ? "Endorse grants from your institution’s research office."
                  : "Operate the rail: KYC, API keys, ledger integrity, audit."}
          </p>
        </div>
        {user.role === "FUNDER" || user.role === "ADMIN" ? (
          <Link
            href="/grants/new"
            className="rounded-full bg-rail-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-rail-500 sm:py-2"
          >
            New grant
          </Link>
        ) : null}
      </div>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        <Stat label="Grants in view" value={String(grants.length)} />
        <Stat label="Active" value={String(active)} />
        <Stat
          label="Recent SENT payouts"
          value={String(sent.length)}
          hint="DEMO rail"
        />
      </div>
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <section>
          <h2 className="font-display text-2xl">Grants</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-card">
            {grants.length === 0 ? (
              <p className="p-6 text-sm text-ink-600">No grants yet.</p>
            ) : (
              <ul className="divide-y divide-ink-900/5">
                {grants.slice(0, 6).map((g) => (
                  <li key={g.id}>
                    <Link href={`/grants/${g.id}`} className="block px-5 py-4 hover:bg-ledger">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="font-medium">{g.title}</div>
                          <div className="text-xs text-ink-600">{g.funderOrg.name}</div>
                        </div>
                        <div className="text-right">
                          <Money amount={g.totalAmount} currency={g.currency} />
                          <div className="mt-1">
                            <StatusBadge value={g.status} />
                          </div>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
        <section>
          <h2 className="font-display text-2xl">Payouts</h2>
          <div className="mt-4 overflow-hidden rounded-2xl border border-ink-900/10 bg-white shadow-card">
            {payouts.length === 0 ? (
              <p className="p-6 text-sm text-ink-600">No payouts yet.</p>
            ) : (
              <ul className="divide-y divide-ink-900/5">
                {payouts.map((p) => (
                  <li key={p.id} className="px-5 py-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-mono text-xs">{p.reference}</div>
                        <div className="text-sm">{p.grant.title}</div>
                      </div>
                      <div className="text-right">
                        <Money amount={asBigInt(p.amount)} currency={p.currency} />
                        <div className="mt-1">
                          <StatusBadge value={p.status} />
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-ink-900/10 bg-white p-5 shadow-card">
      <div className="text-xs uppercase tracking-widest text-ink-600">{label}</div>
      <div className="mt-2 font-display text-3xl">{value}</div>
      {hint ? <div className="mt-1 text-xs text-copper-600">{hint}</div> : null}
    </div>
  );
}
