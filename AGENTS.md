# Agent Instructions

## Project Context

- This repository is a SvelteKit operations portal for vending businesses with machines across
  multiple cities and physical locations.
- It manages location reserve stock, machine slots, products, purchase and selling prices, refill
  planning, service visits, cash collection, employees, and immutable actor-attributed audit history.
- The current estate model assumes passive machines. Employees establish facts by physically
  counting stock during service visits.
- The current server stack uses TypeScript, SvelteKit, Drizzle ORM, Better Auth, Cloudflare D1, and
  Bun. Confirm the intended hosting runtime before changing adapters or database access.

## Core Truth Model

The distinction between verified facts and derived information is the product's most important
invariant.

- A **verified count** is a physical count submitted by an identified employee at a known time.
- A **telemetry observation** is data reported by a machine or integration provider, with its own
  source, event time, receipt time, and confidence.
- An **estimate** is a derived value based on verified counts, telemetry, movements, or historical
  depletion.
- Never relabel telemetry or an estimate as physically verified.
- Never silently overwrite a verified count with telemetry.
- Preserve the employee, timestamp, and evidence source for every stock fact.
- When sources disagree, show the discrepancy and provide an explicit, audited reconciliation
  workflow.

## Extending the Portal for Connected Machines

Treat internet-connected machines as an additive capability, not a replacement for the manual
operating model.

1. Support hybrid estates: `manual`, `connected`, and temporarily unavailable integrations must work
   side by side.
2. Keep the existing physical service and refill workflow available for every machine.
3. Put vendor-specific behavior behind a provider adapter. Domain code must not depend directly on
   one manufacturer's payloads, authentication, or terminology.
4. Ingest telemetry as immutable, idempotent events. Deduplicate using provider and external event
   identifiers, and retain event time separately from server receipt time.
5. Derive current machine state from events; do not use a mutable provider payload as the only
   historical record.
6. Track integration health explicitly: last successful contact, last event time, failure state,
   retry state, and staleness threshold. Do not claim a machine is online unless the provider offers
   evidence that supports that claim.
7. Fall back honestly when telemetry is stale. Display the last known observation and its age, then
   use a clearly labelled estimate or verified count.
8. Reconcile vends, cashless payments, refunds, restocks, and stock observations according to the
   guarantees of the specific provider. Do not assume all machine events are complete or ordered.
9. Preserve price snapshots and historical financial calculations. New telemetry must not rewrite
   completed service visits or earlier margins.
10. Store integration credentials only in an approved secret store or server environment. Never
    expose credentials to browser code, logs, audit payloads, screenshots, fixtures, or Git.
11. Verify webhook signatures, reject replayed events, validate machine ownership/mapping, and bound
    payload sizes before persistence.
12. Make retries, backfills, rate limits, partial provider outages, duplicate delivery, and
    out-of-order delivery explicit parts of the design and tests.

Before implementing a provider, establish:

- Vendor and protocol/API documentation.
- Polling, webhook, or streaming transport.
- Authentication and credential rotation model.
- Event ordering, uniqueness, retry, and retention guarantees.
- Whether stock, vend, price, payment, door, and fault events are reported.
- Machine identity and slot/product mapping rules.
- Expected volume, latency, rate limits, and backfill behavior.
- Which values are authoritative, observational, or merely advisory.

## Repository Orientation

- `src/lib/server/db/schema.ts`: D1/Drizzle domain schema.
- `src/lib/domain/`: deterministic business calculations.
- `src/lib/server/`: database, authentication, request, audit, and snapshot helpers.
- `src/routes/(app)/machines/`: machine configuration, history, and service workflow.
- `src/routes/(app)/inventory/`: location and machine inventory operations.
- `src/routes/(app)/refills/`: refill estimation and planning.
- `scripts/seed.sql`: deterministic local demonstration data.
- `drizzle/`: versioned SQL migrations.
- `README.md`: setup, screenshots, and operator-facing project overview.

## How To Work Here

- Read existing schema, routes, domain calculations, tests, and audit patterns before proposing
  changes.
- For a connected-machine project, first produce a decision-ready plan covering provider contracts,
  data provenance, ingestion, reconciliation, security, migration, UI states, and rollback.
- Prefer additive migrations and small, reviewable checkpoints. Existing manual machines and their
  history must continue working throughout the change.
- Keep trusted calculations and credentials server-side.
- Put deterministic normalization and reconciliation logic in testable domain modules; keep route
  handlers thin.
- Every state-changing operator action must remain authenticated, attributed, and audited.
- Define verification before implementation and report every command run and every skipped check.

## Common Commands

```sh
bun install
bun run dev
bun run lint
bun run check
bun test
bun run build
bun run db:generate
bunx wrangler d1 migrations apply DB --local
bun run db:migrate:remote
bun run db:seed
```

## Guardrails

### Always

- Preserve verified-count provenance and historical price snapshots.
- Design for duplicate, late, missing, and out-of-order telemetry.
- Keep manual workflows operational when integrations fail.
- Add focused tests for normalization, idempotency, staleness, reconciliation, and authorization.
- Preserve unrelated user changes in a dirty worktree.

### Ask First

- Selecting a machine vendor, protocol, or provider SDK.
- Choosing polling versus webhooks, staleness thresholds, or source precedence.
- Changing the hosting adapter, authentication model, D1 access strategy, or deployment topology.
- Adding dependencies, external services, queues, scheduled jobs, or secret storage.
- Applying migrations, importing production events, rotating credentials, or deploying.
- Defining automatic reconciliation that changes inventory or financial records without human review.

### Never

- Replace verified physical counts with unlabelled telemetry.
- Present stale observations as live state.
- Let browser input choose the audit actor, event source, trusted timestamps, or financial snapshots.
- Commit secrets, real provider payloads containing sensitive data, `.env`, or local D1 state.
- Destructively rewrite historical visits, movements, audits, or price snapshots.
- Mix provider-specific payloads directly into core domain or UI code without normalization.
- Deploy, mutate remote D1, or contact real machines merely to test an assumption.

## Approval Boundary

Do not edit files, install packages, run migrations, commit, deploy, delete data, contact real
machines, or perform other mutating work without explicit written approval. A request to investigate,
review, explain, or produce a plan is not implementation approval.
