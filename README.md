# GrantRail

Research funding infrastructure. GrantRail moves money and proves it reached the researcher.

This is not a paper repository, lab notebook, or workflow tool.

## Quick start

From /workspace/grantrail:

    npm install
    npm run dev

Open http://localhost:3002

`npm install` generates the Prisma client. The first `npm run dev` creates SQLite (`prisma/dev.db`) and seeds demo data if missing.

Other scripts: `npm run db:reset` (wipe + reseed), `npm test`.

Payouts always run in DEMO mode. There are no live payment keys.

## Demo logins

- Grant officer, Alpha Foundation — funder.alpha@grantrail.demo / Funder123!
- Grant officer, Beta Science Trust — funder.beta@grantrail.demo / Funder123!
- Researcher, KYC verified — researcher.ada@grantrail.demo / Research123!
- Researcher, KYC verified — researcher.chidi@grantrail.demo / Research123!
- Researcher, KYC pending — researcher.fatima@grantrail.demo / Research123!
- Researcher, KYC verified — researcher.kwame@grantrail.demo / Research123!
- Researcher, KYC verified — researcher.amina@grantrail.demo / Research123!
- Institution research office — office.unilag@grantrail.demo / Office123!
- Platform admin — admin@grantrail.demo / Admin123!

## Seeded grants

1. Malaria Genomic Surveillance Network (USD 15,000, Alpha to Ada and Chidi) — fully paid. Three milestones evidenced, approved, disbursed, SENT.
2. Climate-Resilient Cassava Breeding (NGN 45,000,000, Beta to Kwame and Amina) — mid-milestones. Nursery paid, mid-season evidence submitted, harvest pending.
3. Urban Air Quality Sensor Grid (USD 8,000, Alpha to Fatima) — blocked on KYC. Hardware milestone approved; payout status BLOCKED_KYC until admin verifies Fatima.

## Walkthrough

1. Sign in as funder.alpha@grantrail.demo.
2. Create a grant with three milestones that sum to the total, pick Ada, activate and hold funds.
3. Sign in as Ada, submit evidence on milestone 1.
4. As the funder, approve and disburse. GrantRail posts DISBURSEMENT then a DEMO PAYOUT.
5. Ada sees a payout record with reference, amount, destination last-4, status SENT.
6. Ledger shows allocation, hold, disbursement, payout and still reconciles.

## Domain

- Roles: funder / grant officer, researcher, institution research office, platform admin.
- Grant status: draft, active, paused, completed, clawback.
- Currencies: NGN and USD (minor units as BigInt).
- Milestone flow: pending to submitted (evidence) to approved (disbursement) to disbursed (payout sent). Reject sets REJECTED for resubmission.
- Ledger is append-only: ALLOCATION, HOLD, DISBURSEMENT, PAYOUT, CLAWBACK across FUNDER_RESERVE, GRANT_POOL, MILESTONE_HOLD, RESEARCHER_PAYABLE, RESEARCHER_PAID, CLAWBACK. Writes that break reconciliation are refused.
- KYC: first payout requires VERIFIED. Pending researchers get a payout record BLOCKED_KYC with no PAYOUT ledger row. Admin can verify; funder can retry.
- Institution endorsement is optional and does not gate activation.

## Integration API

Base URL: http://localhost:3002

Seeded partner key (demo only):

    grk_demo_researchflow_partner_seed_key_do_not_use_live

Issue more keys in the UI under API keys. The plaintext key is shown once.

Endpoints:

- POST /api/v1/grants — create grant plus milestones
- GET /api/v1/grants — list
- GET /api/v1/grants/:id — grant plus balances
- GET /api/v1/grants/:id/disbursements — disbursements and payout records
- GET /api/v1/researchers/:id/payout-status — KYC and payouts

Auth: Authorization header with the key, or X-API-Key.

OpenAPI: docs/openapi.yaml
Webhook contract: docs/webhooks.md
Example payloads: docs/examples/

Webhook events: grant.created, milestone.approved, disbursement.sent, disbursement.failed.
Signature header X-GrantRail-Signature (t=unix, v1=hex) over timestamp plus raw body. Retry schedule: 1m, 5m, 30m, 2h, 24h.

## Stack

Next.js App Router, TypeScript, Tailwind CSS, Prisma, SQLite. Port 3002.

## Tests

The test script covers ledger conservation, no payout before milestone approval, the KYC gate, access control, and webhook signature round-trip.
