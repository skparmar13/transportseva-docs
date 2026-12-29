# TransportSeva V1 product readiness · 28 December 2026

**Continue local development. Hold public launch.** The core marketplace has
local evidence from load posting through delivery and final reconciliation.
The clearest remaining product gap is finance follow-up after a token decision.
Staging infrastructure and external services have separate acceptance gates.

## Evidence and limits

Rebuilt the backend-enabled inventory with `node audit/screen-source-audit.mjs --emit`.
All 26 source checks passed. Every route record, including component hashes,
matched the [27 December snapshot](progress-route-inventory-2026-12-27.json).
The 143 screens use 72 components. Pricing is static. The other 142 have API
wiring. Shared components count once per route in the table.

| Area | Screens | Evidence and remaining acceptance |
| --- | ---: | --- |
| Public | 13 | All 13 navigation smoke tests passed. Check deployed CMS content, public policies and server rendering. |
| Authentication | 6 | Local language and recovery checks passed. Exercise delivery, expiry and recovery with approved channels. |
| Shipper | 25 | The shipper posted a load, approved delivery and reconciled freight in synthetic journeys. Verify staged documents and balances. |
| Transporter | 31 | API wiring reviewed. Repeat a full job as transporter in both eligible roles. Offline Customers is a planned navigation item. |
| Truck owner | 27 | Booking, dispatch, cancellation and continued-trip journeys passed. Monitor the earlier intermittent linked-booking timeout. |
| Driver | 9 | Includes carrier links, trips, POD and document metadata. Verify assignment consent, revoked access and a driver upload in a signed-in session. |
| Admin | 32 | Local dispute decisions and access checks passed. Validate actual staff grants, denials and lockout recovery before enabling staff access. |

The [regression report](RELEASE_ACCEPTANCE_2026-12-28.md) records 1,049 Laravel
cases across runs, 957 Angular tests and 16 selected browser cases. These do
not cover every authenticated route in a deployed browser. The
[recovery rehearsal](../deployment/STAGING_AND_RESTORE_PLAN.md) verified
164 tables, 20 files and two PODs using synthetic data. It exercised a
configuration rollback within one build.

## Highest-priority product gap

The API's `Modules/Booking/Http/Controllers/MarketplaceDisputeController.php`
stores owner, provider and commission decisions by dispute UUID.
`BookingTokenOrderController::refund` deliberately blocks party-initiated
refunds for bookings with dispute history. The ordinary refund service and
Cashfree webhook exist. Neither supplies a Finance worklist for these decisions.
The [token history](../src/app/features/payments/token-history.component.ts)
correctly separates a decision from a completed payment.

On the isolated restore, four resolved synthetic disputes matched eight
paid orders. Two owner orders had refund decisions, two provider orders
had retain decisions and four orders had no-action decisions. This is
expected fixture behavior. It does not indicate real money owed.

**Completed after the audit — [read-only Finance review of disputed booking tokens](FINANCE_TOKEN_REVIEW_2026-12-28.md).**

1. Return a paginated entry per dispute and party. Include booking reference,
   recorded time, decision, order state, amount and currency where available.
   Flag absent or ambiguous orders for review. Preserve prior decisions when
   a booking has multiple disputes. Avoid double counting repeated attempts.
2. Restrict both the API and admin screen to approved Finance permissions.
   Test direct API denial for Support and marketplace users. Exclude bank
   data, private documents, provider secrets and unrelated contact details.
3. Filter by booking, party, decision and payment state. Show pending decisions,
   refund pending, failed attempts and completed refunds separately. Exclude
   no-action decisions from the default follow-up count but keep them searchable.
4. Prove the list has no accounting, provider, order or booking side effects.
   Test the four QA decisions above, missing orders, repeat disputes, retries,
   pagination, empty results and role boundaries. Keep the current dispute
   refund block. Live execution needs its own authorized workflow.

## Prioritized release gates and scope

| Priority | Work | Completion evidence |
| --- | --- | --- |
| P0 before staging acceptance | Approved hosts, database, secrets, storage, worker supervision and monitoring | HTTPS and origin checks pass on the actual host. Three queues drain, one scheduler runs and alerts reach an operator. |
| P0 before public launch | Staff and recovery controls | Validate least-privilege grants, lockout recovery, KYC and POD access, restore from off-host backups with keys, and timed rollback across releases. |
| P0 before enabling transactions | Token processing and reconciliation | Agree who handles refund and retention decisions. Verify duplicate requests, provider failures, callbacks, final balances and audit history in an approved sandbox before live execution. |
| P1 while waiting | Expand isolated browser journeys | [Transporter](TRANSPORTER_ACCEPTANCE_2026-12-28.md) and [driver](DRIVER_ACCEPTANCE_2026-12-29.md) journeys passed locally. Monitor the linked-booking timeout on staging. |
| P1 before sign-off | Product reconciliation and accounting | [Local gap analysis](FINANCIAL_RECONCILIATION_2026-12-29.md) and [Finance report](FINANCE_DASHBOARD_2026-12-29.md) complete. Decide whether journal posting is required at launch. |
| Deferred | Statutory invoices, live provider activation, physical GPS, Company tenancy and subscriptions | Require explicit scope or provider approval. Keep disabled features out of V1 acceptance. Offline Customers is optional unless promoted into scope. |

The 654.19 kB initial bundle is below the 1 MB limit and above the 500 kB
warning. Retain the budget. Prioritize measured performance on staging.
