import Link from "next/link";

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-ink-950 text-paper">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
        <div>
          <div className="font-display text-2xl">GrantRail</div>
          <div className="text-[11px] uppercase tracking-[0.2em] text-rail-300">
            Research funding infrastructure
          </div>
        </div>
        <Link
          href="/login"
          className="rounded-full bg-rail-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rail-400"
        >
          Sign in
        </Link>
      </header>
      <main className="mx-auto max-w-6xl px-6 pb-24 pt-10">
        <p className="text-xs uppercase tracking-[0.25em] text-copper-400">
          A different layer from the lab notebook
        </p>
        <h1 className="mt-4 max-w-3xl font-display text-5xl leading-tight md:text-6xl">
          Grants that move money — and prove it reached the researcher.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-paper/70">
          GrantRail is the payout rail for research funding. Milestone holds,
          an immutable ledger, KYC before first payout, and a signed webhook
          API so workflow tools like ResearchFlow can plug in later.
        </p>
        <div className="mt-8 flex gap-3">
          <Link
            href="/login"
            className="rounded-full bg-copper-500 px-5 py-2.5 text-sm font-semibold text-ink-950 hover:bg-copper-400"
          >
            Open the demo
          </Link>
        </div>
        <div className="mt-16 grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-ink-900 p-6">
            <div className="font-display text-xl">Milestone release</div>
            <p className="mt-2 text-sm text-paper/65">
              Never one lump sum. Each milestone is held, evidenced, approved, then disbursed.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-ink-900 p-6">
            <div className="font-display text-xl">Immutable ledger</div>
            <p className="mt-2 text-sm text-paper/65">
              Allocation, hold, disbursement, payout, clawback. Balances reconcile or the write is refused.
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-ink-900 p-6">
            <div className="font-display text-xl">Partner API</div>
            <p className="mt-2 text-sm text-paper/65">
              API keys, REST grant/payout endpoints, HMAC-signed webhooks with a documented retry schedule.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
