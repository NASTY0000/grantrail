import { readFile } from "fs/promises";
import path from "path";

export default async function IntegrationPage() {
  const examplesDir = path.join(process.cwd(), "docs", "examples");
  let created = "{}";
  try {
    created = await readFile(path.join(examplesDir, "grant.created.json"), "utf8");
  } catch {
    created = "{ /* examples land after first seed */ }";
  }
  return (
    <div className="max-w-3xl space-y-8">
      <div>
        <p className="text-xs uppercase tracking-[0.2em] text-rail-700">ResearchFlow later</p>
        <h1 className="mt-1 font-display text-4xl">Integration API</h1>
        <p className="mt-2 text-sm text-ink-600">
          GrantRail is the money layer. Workflow products authenticate with an API key
          and subscribe to signed webhooks. OpenAPI lives in <code>/docs/openapi.yaml</code>.
        </p>
      </div>
      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">REST</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          <li>
            <code>POST /api/v1/grants</code> — create a grant (milestones required)
          </li>
          <li>
            <code>GET /api/v1/grants</code> — list grants
          </li>
          <li>
            <code>GET /api/v1/grants/:id</code> — grant + ledger balances
          </li>
          <li>
            <code>GET /api/v1/grants/:id/disbursements</code> — disbursements and payouts
          </li>
          <li>
            <code>GET /api/v1/researchers/:id/payout-status</code> — KYC + payouts
          </li>
        </ul>
        <p className="mt-3 text-sm">
          Header: <code>Authorization: Bearer grk_demo_…</code> or <code>X-API-Key</code>.
        </p>
      </section>
      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">Webhooks</h2>
        <p className="mt-2 text-sm text-ink-600">
          Events: <code>grant.created</code>, <code>milestone.approved</code>,{" "}
          <code>disbursement.sent</code>, <code>disbursement.failed</code>.
        </p>
        <p className="mt-2 text-sm text-ink-600">
          Signature header <code>X-GrantRail-Signature: t=unix,v1=hex</code> over{" "}
          <code>{"${timestamp}.${rawBody}"}</code> using HMAC-SHA256 and the key’s webhook secret.
        </p>
        <p className="mt-2 text-sm text-ink-600">
          Retry: 1 minute, 5 minutes, 30 minutes, 2 hours, 24 hours (five attempts).
        </p>
      </section>
      <section className="rounded-2xl border border-ink-900/10 bg-white p-6 shadow-card">
        <h2 className="font-display text-2xl">Example · grant.created</h2>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-ink-900 p-4 text-xs text-paper">
          {created}
        </pre>
      </section>
    </div>
  );
}
