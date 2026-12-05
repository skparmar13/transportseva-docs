# TransportSeva V1 backend development plan

## Current implementation status — 05/12/2026

This section is the current roadmap. The phases below originated as an earlier
architecture proposal; their existence is not evidence that a screen or external
integration is complete. Dated execution reports describe the scope actually
tested. Local verification is not production sign-off.

### Accepted design

- Retain direct freight payment: the shipper pays the booked carrier the full
  agreed freight. Each party separately owes its own TransportSeva platform fee.
- Recipient bank details are versioned and require documented manual admin
  review before payment instructions are shared. A reported transfer is not a
  confirmed receipt. Recipient acknowledgements and documented independent
  admin receipt findings reduce unpaid freight and remain separately labelled.
  See the [direct-payment contract](deployment/DIRECT_RECIPIENT_PAYMENT_CONTRACT.md).
- Trip progress, freight receipts, platform-fee collection and security-token
  disposition are separate states. Delivery closure does not prove payment,
  refund or fee collection.
- Truck Owners provide vehicles; Shippers and Transporters can post loads.
  Company tenancy/staff/billing remain a separate scope. Staff enforcement is
  activated locally only; broader activation requires a reviewed deployment.
- The implemented backend is Laravel/PHP with MariaDB. No database replacement,
  reset or import is part of this roadmap update.

### Completed Indian-transport workflow queue

All items explicitly queued in the commercial-terms report are now implemented
and locally tested through delivery-exception handling:

| Area | Evidence |
| --- | --- |
| Versioned commercial terms and bilateral acceptance | [27/11 report](e2e/COMMERCIAL_TERMS_RUN_2026-11-27.json) |
| Separate trip, receipt, fee and token status projections | [28/11 lifecycle report](e2e/BOOKING_LIFECYCLE_RUN_2026-11-28.json) |
| Vehicle/driver documents, validity and payload checks before departure | [28/11 dispatch report](e2e/DISPATCH_COMPLIANCE_RUN_2026-11-28.json) |
| LR/GR linked to booking and POD | [28/11 consignment report](e2e/CONSIGNMENT_RUN_2026-11-28.json) |
| Invoice/challan, applicable e-way bill and weighbridge source records | [28/11 trip-document report](e2e/TRIP_DOCUMENTS_RUN_2026-11-28.json) |
| Approved extra charges and detention claims | [29/11 report](e2e/EXTRA_CHARGES_RUN_2026-11-29.json) |
| Admin cancellation, linked re-award, replacement and transshipment history | [30/11 recovery report](e2e/BOOKING_RECOVERY_RUN_2026-11-30.json) |
| Shortage, damage, partial receipts and exceptional POD closure | [02/12 delivery report](e2e/DELIVERY_EXCEPTIONS_RUN_2026-12-02.json) |
| Cargo-claim financial decisions, separate compensation awards and explicitly agreed freight offsets | [03/12 cargo financial report](e2e/CARGO_FINANCIAL_CLAIMS_RUN_2026-12-03.json) |
| Disputed direct-freight receipt adjudication, retained evidence and linked corrected reports | [04/12 receipt-review report](e2e/RECEIPT_ADJUDICATION_RUN_2026-12-04.json) |
| Separate party fee statements, payment evidence, reconciliation and retained adjustments | [05/12 platform-fee report](e2e/PLATFORM_FEE_BILLING_RUN_2026-12-05.json) |
| Separate compensation-award settlement reports, recipient confirmation and disputed-receipt review | [05/12 compensation-settlement report](e2e/COMPENSATION_SETTLEMENT_RUN_2026-12-05.json) |

The 02/12 delivery work passed 31 delivery-specific backend tests, 615 frontend
tests and four visible Chrome scenarios. The 03/12 financial follow-on passed
25 claim-specific backend tests, 119 broader regressions, 633 frontend tests and
three visible Chrome scenarios. These test sets overlap and must not be added
together as unique test counts.

Claims retain owner requests, carrier positions, private loss evidence, linked
corrections/withdrawal and independent admin decisions. Exact bilaterally agreed
offsets reduce only unreserved unpaid freight; separate compensation remains an
explicitly unpaid obligation. Original freight, fees, POD quantities and actual
receipt amounts are preserved. Compensation settlement capture, post-award
reversal and independent government/document verification are not implemented
by this feature. The dedicated cargo-review grant was activated locally only;
generic Finance screens and non-local staff enforcement remain unchanged.

The 04/12 receipt-adjudication work passed 126 broader backend regressions,
then 50 final receipt/commercial-terms tests after fixing admin booking access
and advance-before-dispatch integration. It also passed 659 frontend tests,
three visible Chrome journeys, 18 source-audit checks and the production build
(with the existing bundle-size warning). These backend sets overlap. Fresh
loads LD-000073–LD-000075 retain full/partial/no-receipt findings and linked
corrections. The verified backup and row-hash check preserved all 1,076 original
audited rows across 31 tables; schema growth was additive, 130 to 133 tables.
No new users, bank versions or staff memberships were created for these runs.

The 05/12 platform-fee follow-on passed 182 broader backend regressions, 36
final fee-specific tests, 678 frontend tests, 18 source-audit checks and three
visible Chrome journeys (then reopened the same records for final checks).
The production build passed with the existing bundle-size warning. Backend
sets overlap. Fresh load LD-000076 / booking TS-2RFVPR8GYR has two separate
₹1,003 statements: synthetic owner collection ₹1,003; carrier net collection
₹300 plus a retained ₹703 fee credit. Partial/rejected reports, corrections,
credit reversal and collection reversal were exercised without changing freight
or creating token orders. The fee-focused booking remains awaiting tokens.
All 1,147 original audited rows across 34 tables were preserved, with additive
schema growth from 133 to 138 tables. No new users, bank versions or memberships
were created. Tax invoices remain disabled by explicit owner instruction.

### Remaining work and recommended order

These are remaining implementation/release items, not claims that they are
already built. Cargo financial decisions and direct-freight receipt
adjudication are implemented within their documented boundaries. An admin
receipt finding retains the original disputed report, records full/partial/no
receipt, and releases only the unreceived reservation. Released references stay
quarantined; a linked corrected report needs a fresh reference. Final finding
reversal and extra-charge receipt adjudication remain separate work.

| Order | Remaining item | Required result |
| --- | --- | --- |
| 1 | Remaining financial evidence and approved tax invoicing | Platform-fee statements/reconciliation and separate compensation settlement evidence are implemented. The owner explicitly deferred statutory tax invoices pending approved billing identity and tax treatment. Authorised award reversals and compensation/final-freight-receipt finding reversals still need their own retained correction records. Extra-charge receipt adjudication remains separate. Token refund/retention execution remains separate from recording a decision. |
| 2 | Remaining screen cutover within the chosen release scope | Replace or keep disabled the remaining prototypes, including legacy Driver/Admin Trips/Documents and sample Driver dashboard data. Public marketing figures and Company/workspace prototypes need explicit scope decisions. Use the [screen assessments](audit/screen-assessments.json), not a blanket “all screens working” claim. |
| 3 | Staging and release acceptance | Provision approved infrastructure, supervise queues/scheduler, configure private storage and monitoring, restore DB plus files/keys in isolation, and execute security, performance and complete role/route acceptance on staging. Review non-local staff grants and lockout recovery before enforcement. See the [staging/restore plan](deployment/STAGING_AND_RESTORE_PLAN.md). |
| Deferred by owner | Real external-service activation | Actual SMS/email delivery, live token/payment-provider execution and physical AIS-140 moving-device validation require providers/infrastructure and authorised real tests. They remain deferred; controlled local tests do not establish production delivery, transfers or real GPS operation. |

Recommended next development task: disputed extra-charge receipt adjudication,
keeping the approved charge, reported transfer and confirmed receipt distinct.

## Earlier phased architecture plan

The following sections retain the original planning structure. Current accepted
decisions and the status table above take precedence over older proposals or
undated phase exit criteria.

## 1. Objective

Replace the Angular mock services with authenticated, tenant-safe APIs while preserving the approved V1 model:

- No customer, transporter, truck-owner or driver subscription plans.
- Revenue comes from booking Platform fees and optional AIS-140 device services.
- No stored-value wallet.
- A regulated payment provider handles booking tokens and their refunds; freight follows the approved direct-recipient model above.
- TransportSeva stores booking, payment, ledger, commission and audit records.

The Angular prototype is the workflow specification. Production APIs must enforce every rule again on the server; browser state is never trusted for money, role or status transitions.

## 2. Recommended foundation

- Versioned REST API at /api/v1 with OpenAPI documentation.
- PostgreSQL with migrations and transactional constraints.
- Short-lived access tokens, rotating refresh tokens and staff MFA.
- Durable jobs for webhooks, refunds, notifications, reconciliation and AIS-140 reminders.
- Object storage for KYC, vehicle documents, POD and invoices.
- Structured logs, request IDs, metrics, traces and an immutable audit stream.

The framework can be selected separately; domain boundaries and API contracts must remain framework-independent.

## 3. Delivery phases

### Phase 0 — Contract freeze

1. Map each mock-service method to an API operation.
2. Finalize the role, staff and tenant permission matrix. The [29/10/2026 staff matrix](e2e/STAFF_PERMISSION_MATRIX_DRAFT_2026-10-29.md) is approved; its [local first-phase rollout](e2e/STAFF_PERMISSIONS_RUN_2026-10-29.md) is verified. Persisted Finance/Support assignment and safeguarded staff/grant editing remain pending in the [acceptance plan](e2e/STAFF_PERMISSION_TEST_PLAN.md).
3. Confirm the payment provider, supported methods, refund rules and settlement contract with compliance counsel.
4. Approve currency, tax, cancellation, dispute and Platform-fee policy versions.

Exit: approved OpenAPI draft, ERD, state machines and acceptance-test catalogue.

### Phase 1 — Platform foundation

Implement configuration/secrets, migrations, users, companies/workspaces, staff membership, roles, permissions, login, refresh, logout, password reset, OTP, staff-login separation, tenant guards, audit events, idempotency keys and standard errors.

Exit: a user can authenticate, access only an authorized workspace and see no other tenant's data.

### Phase 2 — Marketplace

Implement loads, public recent-load search, applications, structured offers, negotiation history, booking creation, vehicle/driver assignment, booking timeline and validated status transitions. Address search must use a provider-neutral place identifier, label and optional coordinates.

Exit: shipper → application → negotiation → accepted booking works through API and survives refresh.

### Phase 3 — Booking-token payments

Implement separate token orders per liable party, provider checkout, signed webhook verification, event deduplication, token states (created, pending, paid/protected, refund_pending, refunded, forfeiture_pending, forfeited), transporter rejection/full refund, configured cancellation refund, provider-failure retry and reconciliation.

Exit: every token order has a provider reference, immutable event history and an idempotent refund path.

### Phase 4 — Freight settlement and Platform fees

Snapshot rules at booking confirmation:

- final negotiated freight is the calculation basis;
- up to ₹10,000: configurable fixed fee per side (default ₹300);
- above ₹10,000: configurable percentage per side;
- configurable minimum, cap, tax, cancellation fee and refund rates;
- a Transporter liable on both sides owes both components.

Under the accepted direct-payment design (superseding the original pooled
settlement/net-payout proposal):

- freight transfer target = full agreed gross freight, paid directly to the carrier;
- the shipper and carrier separately owe their own platform fees to TransportSeva;
- assessed fees are not collected revenue until collection is evidenced;
- receipt confirmation, fee collection, adjustments and token dispositions retain separate audited records;
- delivery completion does not automatically receive money, settle fees, refund tokens or authorise a deduction.

Exit: totals reconcile for shipper, truck owner, Transporter-both-sides and partial milestones.

### Phase 5 — Disputes, refunds and offline collection

Implement dispute evidence and statuses (open, under_review, resolved), settlement locking, admin refund/waiver/forfeiture outcomes, refund reconciliation, authorized COD/offline payments, compensating ledger entries and audit trails.

Exit: adverse cancellation/dispute outcomes are reproducible from ledger and provider references.

### Phase 6 — Fleet, trips and AIS-140

Implement vehicles, drivers, documents, verification, trip/POD lifecycle, device inventory, assignment, activation, recharge, expiry, suspension, replacement, map/geocoding adapter, live-location ingestion and geofence events. AIS-140 invoices and payment history remain optional services.

Exit: device and trip records are independent of booking money state.

### Phase 7 — Admin, CMS and operations

Implement companies, TransportSeva staff, roles/permissions, CMS pages/blogs/testimonials/announcements, careers, newsletter subscribers, API credentials, reports, invoices, reconciliation and audit APIs.

Exit: every admin screen backed by a mock service has a paginated, authorized API.

### Phase 8 — Frontend cutover and release

Add Angular API adapters matching current mock-service interfaces, switch feature-by-feature, run migration/backfill and reconciliation, then run security, load, accessibility and end-to-end tests behind feature flags.

## 4. Core entities

user, workspace, workspace_member, role, permission, load, load_application, negotiation_offer, booking, booking_party, booking_token, payment_order, payment_transaction, payment_webhook, refund, dispute, settlement, settlement_milestone, commission_rule, commission_snapshot, commission_component, ledger_entry, payout, offline_payment, vehicle, driver, trip, pod, device, device_service, document, cms_content, career_job, career_application, newsletter_subscriber, notification and audit_event.

Money is stored as integer minor units with ISO currency, never as formatted strings.

## 5. API groups

- /auth/*
- /workspaces, /members, /roles
- /loads, /applications, /negotiations, /bookings
- /bookings/{id}/token-orders, /refunds, /disputes
- /payment-webhooks/{provider}, /settlements, /payouts, /ledger
- /vehicles, /drivers, /trips, /devices
- /cms, /careers, /newsletter
- /reports, /audit, /notifications

All money or state-transition writes require authorization, validation and an idempotency key.

## 6. Non-negotiable server guarantees

- Verify payment-webhook signatures and reject replayed events.
- Enforce tenant, role and object-level authorization.
- Validate allowed state transitions server-side.
- Use database transactions for settlement, Platform fees and ledger posting.
- Keep ledger entries append-only and reconcile them to provider transaction IDs.
- Never accept commission, payout or refund amounts from the browser.
- Redact secrets and personal/payment data from logs.
- Rate-limit authentication, search, webhooks and admin operations.
- Maintain backups and a tested recovery procedure.

## 7. Definition of backend readiness

Backend V1 is ready for production pilot only when all prototype journeys pass against real APIs; sandbox tests cover success, failure, timeout, duplicate webhook, refund and adverse dispute; tenant-isolation and permission tests pass; settlement totals reconcile for every liable-party combination; migrations, monitoring, audit logs and rollback procedures are documented; and legal/compliance review approves the selected payment flow and contracts.
