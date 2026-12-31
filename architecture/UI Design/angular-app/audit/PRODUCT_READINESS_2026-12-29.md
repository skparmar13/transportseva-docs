# TransportSeva V1 readiness review · 29 December 2026

**Hold public launch. Continue local development.** The core cross-role booking journey has passed with synthetic users and mock payments. The first engineering priority is safe booking-token processing. Finance approval and staging infrastructure can proceed independently. No further accounting simulation is on the critical path.

## Scope and evidence

Re-ran the Angular source audit and its 26 tests. All passed. Backend mode exposes 145 screens across 74 components, including 144 with API wiring and one static pricing screen. Source classification cannot establish permissions or successful transactions. The two additional screens since the [previous review](PRODUCT_READINESS_2026-12-28.md) are the Finance worklists.

Reviewed the reports linked below and inspected current routes, navigation, driver account linking, token refunds and payment callbacks. The [release regression](RELEASE_ACCEPTANCE_2026-12-28.md) recorded 957 Angular tests, 1,049 Laravel cases across separate profiles and 16 selected browser checks. Those suites were not rerun in this review. Legacy company migrations still require a separate profile. The [accounting rehearsals](../deployment/ACCOUNTING_JOURNAL_AND_EXPORT.md) exercised isolated SQLite fixtures only.

## Role readiness

| Role and screens | Demonstrated locally | Remaining gap and acceptance criterion |
|---|---|---|
| Shipper · 25 | Posted loads, booked a carrier, approved delivery and confirmed direct freight in [cross-role journeys](TRANSPORTER_ACCEPTANCE_2026-12-28.md). Cancellation and dispute paths have [browser evidence](RELEASE_ACCEPTANCE_2026-12-28.md). | Prove a newly onboarded shipper can resume an interrupted token payment after login, see the correct status and complete booking without a second charge. Verify the poster alone can approve the carrier's POD. |
| Transporter · 31 | Posted to a truck owner, carried a shipper load and booked a different transporter. Each [completed journey](TRANSPORTER_ACCEPTANCE_2026-12-28.md) reconciled ₹19,000. | Browser fixtures supplied bank and fleet evidence and created LR via API. Exercise review, rejection and resubmission through staff screens, then LR creation through the carrier UI. Verify each party's fee statement when issued. |
| Truck owner · 27 | Application, assignment, dispatch, delivery, cancellation and continued-trip flows passed. | An intermittent linked-booking lookup timeout remains unexplained after successful reruns. Repeat booking return, refresh and deep link through the carrier portal. Capture response status and timing. Verify dispatch remains blocked until evidence is approved. |
| Driver · 9 | [Consent and revocation](DRIVER_ACCEPTANCE_2026-12-29.md) passed with a verified driver. A carrier link covers active assignments. Carrier submits POD, driver sees status, poster approves. | Exercise new account verification, expired invitation, wrong phone, relinking and revocation during an active trip with the original session still open. Confirm private files and financial details remain inaccessible. Driver-authored POD would require an explicit policy change. |
| Admin · 34 | Dispute decisions, staff access, [token review](FINANCE_TOKEN_REVIEW_2026-12-28.md) and [reconciliation](FINANCE_DASHBOARD_2026-12-29.md) have local evidence. | Test the full compliance queue with fresh submissions, staff reassignment and permission withdrawal. Verify Support cannot see Finance records. Finance can review decisions but has no approved disputed-token execution process. |
| Public and authentication · 19 | Public navigation, language fallback and local account controls were exercised. | Verify deployed policy content, OTP and email delivery, expiry, recovery and role redirects. Confirm the planned Offline Customers menu and public onboarding copy describe the same scope. |

## Engineering priorities

Update after review — [Priority 1 implemented locally](CASHFREE_WEBHOOK_2026-12-29.md).
[Priority 2 implemented locally](CANCELLATION_REFUNDS_2026-12-29.md).
[Priority 3 onboarding and KYC submission](FRESH_ONBOARDING_2026-12-29.md)
passed locally at API level. [Staff rejection and resubmission](ADMIN_KYC_2026-12-30.md)
passed locally on 30 December. [Checkout and booking recovery](CHECKOUT_RECOVERY_2026-12-30.md)
passed isolated testing. [Carrier LR and dispatch](TRANSPORTER_DISPATCH_2026-12-30.md)
passed on 31 December. [Driver invitation and access edge cases](DRIVER_INVITATION_EDGES_2026-12-31.md)
also passed locally. [Fee statement reconciliation](FEE_COLLECTION_RECONCILIATION_2026-12-31.md)
passed locally. [Release regression](RELEASE_REGRESSION_2026-12-31.md) passed locally.
Investigate trip detail loading latency and confirm performance on approved staging.
The payment findings below describe the pre-fix code. Provider acceptance remains open.

Priority reflects potential impact. The sequence below separates source findings from acceptance coverage that still needs evidence.

| Order | Priority and owner | Work and definition of done |
|---|---|---|
| 1 | P0 before webhook exposure · Payments | Reject callbacks when provider configuration is absent or disabled. Check expected order, amount and currency before applying a movement. Test invalid configuration, mismatches, duplicate delivery and valid transitions using local fixtures. Rejected input must leave payment and booking state unchanged. |
| 2 | P0 before refund activation · Payments | For ordinary cancellations persist one stable refund attempt before provider dispatch. Cover concurrent requests, unknown outcomes, retries and callbacks arriving before the response. Verify one economic refund and consistent token history. Keep disputes blocked and use a fake provider. |
| 3 | P1 now · Marketplace and Admin | Run fresh onboarding through compliance approval, booking and driver link consent. Include a rejected document, corrected upload, expired invitation, role denials and active-trip revocation. Separate simulated delivery from staging-only channel checks. |
| 4 | P1 now · Booking and Fleet | Exercise interrupted checkout and linked-booking recovery across shipper, truck owner and both transporter roles. Include the transporter requests route, LR creation and readiness checks. Require repeatable completion with a single booking and no duplicate payment. |
| 5 | P1 before sign-off · Finance and QA | Issue both fee statements in isolated QA, partially collect, reverse a correction and compare both party views with Finance exceptions. Retest current staff grants and revoked access. Measure report latency with representative staged data. |
| 6 | P1 before sign-off · Release owner | Rerun current Angular, Laravel, production build and authenticated browser regression after fixes. Preserve separate schema profiles and the existing 1 MB initial budget. Archive failures and retries. |
| 7 | P2 scope decision · Product | Decide whether transporters need a saved offline customer directory. The planned navigation item is distinct from posting on behalf of someone else. Align onboarding wording with the supported workflow. |

### Why payments come first

- **Callback configuration.** API `routes/api.php:88` registers the Cashfree callback. `config/transportseva.php` takes the secret from the environment. In `Modules/Booking/Http/Controllers/CashfreeWebhookController.php`, the handler casts the configured value to a string and calculates the signature without first requiring a configured secret. Verify deployment safeguards and add a handler-level refusal. No deployed environment was tested.
- **Refund recovery.** `Modules/Booking/Routes/api.php:151–157` exposes the authenticated refund action. In `BookingTokenOrderController::refund` the party and dispute checks precede a provider call. A random refund reference is generated and pending state is saved after the call. `CashfreePaymentService::createRefund` generates a new request key. The callback looks up an already pending order by refund reference. A delayed response or interrupted save can therefore leave the application uncertain about provider acceptance. This is a source-level risk. No duplicate payment was observed or attempted.
- **Dispute boundary.** Party refunds remain blocked for dispute history. The Finance review and reconciliation screens are read-only. Keep those controls intact while defining the separate approval and execution process.

## External release gates

| Dependency | Evidence required |
|---|---|
| Approved staging infrastructure | Follow the [staging plan](../deployment/STAGING_AND_RESTORE_PLAN.md). Verify HTTPS and origins, private KYC/POD access, three worker queues, scheduler, alerts, off-host backup with key recovery and timed rollback across releases. |
| Finance and provider approval | Complete the [Finance checklist](../deployment/ACCOUNTING_INTEGRATION_APPROVAL.md), decide launch accounting scope, assign refund and retention owners, and reconcile an authorized sandbox run before enabling real transactions. |
| Operations and identity | Confirm real staff grants, permission withdrawal, lockout recovery, OTP/email delivery and incident ownership. Keep unverified channels disabled. |

No live payments, accounting export, new staff grants or deployment were performed. Physical GPS, subscriptions, company tenancy and statutory invoicing remain separate scope decisions. Revisit launch after the applicable gates have evidence and the payment risks are resolved.
