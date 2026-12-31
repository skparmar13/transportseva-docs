# TransportSeva V1 backend development plan

Current progress and next-context handoff (30/12/2026)
[PROGRESS_AND_NEXT_STEPS.md](PROGRESS_AND_NEXT_STEPS.md). This contains the ordered
remaining backlog, latest evidence, data-preservation notes and restart instructions.

[Release regression on 28 December](audit/RELEASE_ACCEPTANCE_2026-12-28.md)
accounted for 1,049 Laravel cases. All 25 previous errors passed in the
isolated legacy profile, and the other 13 tests in the affected batch passed
on the marketplace QA schema. Staging validation remains pending.

The [28 December local rehearsal](deployment/STAGING_AND_RESTORE_PLAN.md)
verified the isolated browser QA database restore, private evidence hashes,
booking and POD authorization, monitoring queries and a frontend configuration
rollback. Full staging recovery and cross-version rollback remain open.

## Current implementation status

The [Finance token review](audit/FINANCE_TOKEN_REVIEW_2026-12-28.md) is
complete locally. [Transporter acceptance](audit/TRANSPORTER_ACCEPTANCE_2026-12-28.md)
passed for all three role pairings. [Driver acceptance](audit/DRIVER_ACCEPTANCE_2026-12-29.md)
passed after correcting pending final POD status. The
[financial audit](audit/FINANCIAL_RECONCILIATION_2026-12-29.md) reconciled
the completed browser bookings and examined legacy ledger capabilities.
The [Finance dashboard](audit/FINANCE_DASHBOARD_2026-12-29.md) is complete
locally. The [accounting architecture](deployment/ACCOUNTING_JOURNAL_AND_EXPORT.md)
proposes a shadow journal and controlled export. Seven synthetic tests passed.
The [isolated export rehearsal](deployment/accounting-rehearsal.test.mjs)
passed five consecutive runs. The [Finance approval checklist](deployment/ACCOUNTING_INTEGRATION_APPROVAL.md)
and 12-rule register are ready for review. No accounting destination is selected.
Advanced recovery passed five consecutive runs covering overlapping batches,
worker termination, rejection recovery and replay. The [period tests](deployment/accounting-periods.test.mjs)
cover backdating, reviewed adjustments, period locks and audit history in isolated QA.
The [boundary tests](deployment/accounting-boundaries.test.mjs) verified both close/post
orders and local date transitions in SQLite. All 16 tests passed in three host timezones.
The [cutover rehearsal](deployment/accounting-cutover.test.mjs) verified opening
balances, overlapping history, duplicate prevention and cross-cutover corrections.
Restart recovery passed for both cutover modes before and after commit, including
source completeness and journal identity checks. Backup restoration and replay
passed in both modes. Seven fallback scenarios verified backup selection,
transaction recovery and refusal of incomplete restores. All 39 accounting
tests passed in isolated QA. Production disaster recovery remains unverified.
The [29 December product review](audit/PRODUCT_READINESS_2026-12-29.md)
identified [webhook safeguards](audit/CASHFREE_WEBHOOK_2026-12-29.md), now implemented
locally with 22 tests and 217 assertions passing across three suites.
[Cancellation refund recovery](audit/CANCELLATION_REFUNDS_2026-12-29.md) now
passes the combined 30-test selection with 282 assertions.
[Fresh onboarding and KYC acceptance](audit/FRESH_ONBOARDING_2026-12-29.md)
passed 26 tests with 472 assertions. [Admin KYC review and resubmission](audit/ADMIN_KYC_2026-12-30.md)
passed 26 Laravel tests with 729 assertions and five Angular tests.
[Checkout and linked-booking recovery](audit/CHECKOUT_RECOVERY_2026-12-30.md)
passed 48 Laravel tests, 74 Angular tests and three isolated Chrome journeys.
[Transporter LR and dispatch](audit/TRANSPORTER_DISPATCH_2026-12-30.md) passed in Chrome on 31 December.
[Driver invitation and active-trip access](audit/DRIVER_INVITATION_EDGES_2026-12-31.md) passed in Chrome and Laravel.
[Platform fee reconciliation](audit/FEE_COLLECTION_RECONCILIATION_2026-12-31.md) passed 74 Laravel and four Angular tests.
[Release regression](audit/RELEASE_REGRESSION_2026-12-31.md) passed locally across all three backend profiles, Angular, Chrome and the production build.
Next, investigate trip detail loading latency. Use local
fixtures while staging and Finance approvals remain pending.
Keep the report read-only while posting rules await approval.
The [product audit](audit/PRODUCT_READINESS_2026-12-28.md) defines release gates.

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
- Final financial corrections require a different authorised admin's approval;
  dependent payment reports/corrections block changes for manual reconciliation.
  This policy is implemented for extra-charge, direct-freight and compensation receipt findings
  and platform-fee reversals. Approved cargo awards also support retained two-admin reversals.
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
| Disputed extra-charge receipt evidence, independent adjudication and linked corrections | [06/12 extra-charge receipt report](e2e/EXTRA_RECEIPT_REVIEW_RUN_2026-12-06.json) |
| Two-admin extra-charge finding corrections, retained versions and dependent-payment blocking | [06/12 finding-correction report](e2e/EXTRA_FINDING_CORRECTIONS_RUN_2026-12-06.json) |
| Two-admin fee credit/collection reversals, pending-review queue and exact request notifications | [07/12 fee-reversal report](e2e/PLATFORM_FEE_REVERSALS_RUN_2026-12-07.json) |
| Two-admin direct-freight finding corrections, effective milestone/dispatch checks and retained proof | [09/12 freight-correction report](e2e/FREIGHT_FINDING_CORRECTIONS_RUN_2026-12-09.json) |
| Two-admin separate-compensation finding corrections, exact report bells and staff evidence visibility | [09/12 compensation-correction report](e2e/COMPENSATION_FINDING_CORRECTIONS_RUN_2026-12-09.json) |
| Two-admin cargo-award reversals for offsets and unpaid compensation, with dependency blocking and private review queue | [14/12 cargo-reversal report](e2e/CARGO_AWARD_REVERSALS_RUN_2026-12-14.json) |
| Explicit cargo replacement claims linked to approved reversals, with fresh carrier response and independent review | [14/12 replacement report](e2e/CARGO_REPLACEMENT_CLAIMS_RUN_2026-12-14.json) |
| Real Admin Trips and Trip Details, with operational totals, valid booking links and existing private POD boundaries | [14/12 Admin Trips report](e2e/ADMIN_TRIPS_RUN_2026-12-14.json) |
| Real Admin Documents over permission-scoped KYC/POD records, with exact review links and audited private downloads | [15/12 Admin Documents report](e2e/ADMIN_DOCUMENTS_RUN_2026-12-15.json) |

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

The compensation-settlement work executed on 05/12 and completed final evidence
and data-preservation verification on 06/12. It passed 214 broader backend
regressions (including 32 settlement-specific cases), 697 frontend tests,
18 source-audit checks and three visible Chrome journeys. The production build
passed with the existing bundle-size warning. On fresh load LD-000077 / booking
TS-2EUGOEKI2G, a synthetic ₹1,500.25 separate award is covered by ₹900.25
recipient-confirmed and ₹600 admin-verified receipts, with zero compensation
outstanding. Original reports/disputes and linked corrections remain retained;
₹17,000 freight remains unpaid and party fees uncollected. All 1,194 original
audited rows across 39 tables were preserved, with additive schema growth from
138 to 142 tables. The verified backup remains retained. No new users, bank
versions or staff memberships were created.

The 06/12 extra-charge receipt-adjudication work passed 271 broader backend
tests (including 36 review-specific cases), 717 frontend tests, 18 source-audit
checks and three visible Chrome journeys. The production build passed with the
existing bundle-size warning. Fresh load LD-000078 / booking TS-P0AFOCBF7Q has
two approved synthetic extra charges totalling ₹1,500: ₹900 admin-verified and
₹600 recipient-confirmed, with no unpaid extra-charge balance. Full, partial
and no-receipt findings, linked corrections, private proof and exact receipt
notification routing were exercised. All three original disputed reports remain
retained. The confirmed QA booking's ₹17,000 freight remains unpaid; party fees
remain separate and uncollected. Mock token statuses enabled these local tests;
no actual money moved. All 1,239 original audited rows across 43 tables were
preserved (normal user-login timestamps excluded), with additive schema growth
from 142 to 145 tables and the fresh backup hash reverified. No new users, bank
versions, vehicles, drivers or staff memberships were created. The dedicated
extra-receipt review grant was activated for the existing local Super Admin only.

The extra-charge finding-correction follow-on passed 318 broader backend tests
(including 27 new correction cases), 729 frontend tests, 18 source-audit checks
and three visible Chrome journeys, then reopened those same records against the
final code. The production build passed with the existing bundle-size warning.
On fresh load LD-000079 / booking TS-QEBKAMAMA0, the original ₹1,000 received
finding remains retained. A different administrator approved a correction to
₹400; a later ₹600 recipient-confirmed transfer covers the remaining extra
charge. Rejection and withdrawal left the approved balance unchanged. Further
finding corrections are blocked by the linked transfer. Freight ₹17,000 remains
unpaid, and party fees remain separate and uncollected; no real money moved.
All 1,279 original audited rows across 46 tables were preserved (normal login
timestamps excluded), with additive schema growth from 145 to 147 tables and
the fresh backup hash reverified. With explicit owner approval, one labelled
second QA Super Admin was created locally. Existing passwords, memberships,
bank versions, vehicles and drivers were retained. A migration index-length
error was repaired on only the two newly created empty tables, without dropping
or resetting original tables. This feature does not implement the remaining
freight, compensation, cargo-award or platform-fee reversal upgrades.

The platform-fee reversal work passed 73 final targeted backend tests: all 72
fee billing/reversal cases plus the repaired multi-charge regression case. The
broader 353-case run initially passed 352 cases; its sole failure selected the
first receipt instead of the receipt for the exact charge. That test selector
was fixed and the case passed in the final run; the complete broader suite was
not repeated. These sets overlap. All 746 frontend tests, 18 source-audit checks,
four visible reversal scenarios and three historical booking reopen checks
passed. An overnight browser timeout was rerun successfully. The production
build passed with the existing bundle-size warning.

Fresh load LD-000080 / booking TS-DLL9YOY7DS retains the original collection and
fee credits. A second admin approved a ₹500 collection reversal and a ₹1,003
credit reversal. Replacement evidence leaves owner net collection ₹500 and
provider net collection ₹200 plus a retained ₹300 fee credit; each party has
₹503 unreconciled fees. Six reversal requests retain two approvals, two
rejections and two withdrawals. Later fee reporting blocked another approval.
The pending review filter and exact statement/request bell links were verified.
No actual collection/refund occurred, no tokens were created, and ₹17,000 freight
remains unpaid. The booking remains awaiting tokens. All 1,315 original audited
rows across 48 tables were preserved (normal login timestamps excluded), with
additive schema growth from 147 to 149 tables and the fresh backup reverified.
The two existing QA admins were reused; no users, passwords, bank versions,
vehicles, drivers or role memberships changed. The new fee-reversal capability
was activated locally only. New direct single-admin reversals are blocked;
historical reversal entries remain unchanged.

The 08–09/12 freight finding-correction work passed 114 affected backend tests,
759 frontend tests, 18 source-audit checks and four visible Chrome scenarios.
The production build passed with the existing initial bundle-size warning.
The interrupted overnight run and a later browser-close/loading failure were
rerun from the saved checkpoint; neither was counted as a passing execution.

Fresh load LD-000081 / booking TS-VJQQUZ2OBQ retains its original
disputed advance and mid-trip findings. Two admins approved advance reduction
from ₹6,800 to ₹4,000 and restoration to ₹6,800. Insufficient advance blocked
departure; restored advance allowed it. Departure then blocked another pending
correction, which the second admin rejected. The mid-trip finding was corrected
from ₹1,000 to ₹400, followed by a separately recipient-confirmed linked ₹600
report. Effective freight received is ₹7,800 and unpaid freight ₹9,200. The
original ₹17,000 freight, ₹1,003 fee per party and separate mock tokens remain
unchanged. Private proofs, pending review filtering and exact receipt bell
navigation passed. All 1,377 original audited rows across 50 tables were preserved
(normal login timestamps excluded); schema grew additively from 149 to 151 tables
and the fresh backup was reverified.
No users, passwords, bank versions or role memberships changed. One fresh QA
vehicle and driver were created, and only the existing local QA Super Admin role
received the new correction grant. No actual money or phone review occurred.
The test booking intentionally remains in transit.

The 09/12 compensation finding-correction work passed 143 affected backend
tests, 776 frontend tests, 18 source-audit checks and four visible Chrome
scenarios. Production build passed with the existing initial bundle warning.
Fresh load LD-000082 / booking TS-DEMTCYYRQN completed the synthetic
damage/POD review and retains its separate ₹1,500.25 compensation award. The
original ₹1,000 disputed report and original finding are unchanged. An independent
admin approved an effective ₹400 finding; a fresh linked ₹600 transfer was then
confirmed by the booking owner. Compensation received is ₹1,000 and outstanding
₹500.25. Later linked reporting blocked another approval; two rejections and one
maker withdrawal retained unchanged money. Original freight ₹17,000 remains
unpaid, with separate uncollected ₹1,003 fees and mock booking tokens.

The compensation pending-review filter, private evidence and exact report bell
passed. Admin Bookings now explains the existing operational-evidence boundary
and avoids forbidden panel requests on a booking without a formal dispute;
financial reviews remain available. A recorded cargo-dispute booking still shows
its authorised operational panels. No backend authority was broadened.
All 1,426 original audited rows across 52 tables were retained (normal login
timestamps excluded), with additive schema growth from 151 to 153 tables and a
reverified backup. No users, passwords, bank versions or memberships changed.
Only the existing local QA Super Admin role received the new correction grant.

On 13/12/2026 the report and roadmap were finalized. The original MariaDB server
was restarted with its existing configuration and data directory. A read-only
recheck verified the booking, compensation balance, 13 proof hashes and backup
hash. The 18 source-audit checks passed again. The backend/frontend and visible
booking-flow test execution remains dated 09/12/2026.

The 13–14/12 cargo-award reversal work passed all 34 final targeted reversal
backend cases, 800 frontend tests, 18 source-audit checks and four visible Chrome
scenarios. The broader 177-case financial run passed 176 and found a missing policy
import in the new queue controller. That import was fixed; all 34 reversal cases
then passed. The other 143 cases passed in the broader run; that entire set was
not repeated. These counts overlap. Production build passed with the existing
initial bundle warning. The first browser attempt stopped before departure
while dispatch checks were loading; the verified local API was refreshed with
temporary opcode caching. A second attempt reached the correctly locked
carrier-accepted amount; the test was fixed to verify that value rather than
edit it, and resumed the same booking and claim. Failed attempts are excluded
from the final four passing scenarios.

LD-000083 / TS-OIKGNJCWFO: the original ₹2,000 freight-offset award is retained; a different admin approved its reversal and restored unpaid freight from ₹15,000 to ₹17,000.

LD-000084 / TS-BN7OYLTPC5: the original unpaid ₹1,500.25 separate award is retained; approved reversal cancelled its financial effect without recording any money received.

LD-000085 / TS-7UMFSSIZHJ: a ₹100 compensation report during a pending reversal blocked approval. The checker rejected the reversal; recipient confirmation leaves ₹1,400.25 due against the original ₹1,500.25 award.

All three trips remain closed with their original exceptional PODs, ₹17,000
freight, ₹1,003 fee per party and separate mock tokens. Five requests retain two
approvals, two rejections and one maker withdrawal. Private proof downloads,
the admin queue and exact claim/request bells passed, including historical
receipt/compensation reads. All 1,474 original audited rows across 54 tables were
preserved (normal login timestamps excluded); schema grew additively from 153
to 155 tables and the backup was reverified. No users, passwords, bank versions
or role memberships changed. One fresh QA vehicle and driver were reused across
the three new bookings. The new grant was activated locally only.

Original awards remain immutable and their delivery sources remain occupied.
Full reversal is terminal; linked replacement claims need a separate controlled
workflow. No money/refund or implicit replacement award was created.

On 14/12/2026 controlled linked replacement claims passed 88 backend cases
(29 replacement cases and 59 original cargo/reversal regressions), 806 frontend
tests, three visible Chrome scenarios and 18 source-audit checks. Production
build passed with the existing initial bundle warning. Two initial test-harness
failures were corrected before any claim submission; the final three passed.

LD-000083 / TS-OIKGNJCWFO now retains the original reversed ₹2,000 award
and a separately reviewed ₹1,000 replacement offset. Only the new offset counts;
unpaid freight is ₹16,000. LD-000084 / TS-BN7OYLTPC5 retains the original reversed
₹1,500.25 award and a new ₹750.25 unpaid compensation obligation; its freight
remains ₹17,000 unpaid. Fresh carrier responses, exact child notifications,
original-reversal navigation and private evidence access passed.

No users, roles, grants, loads, bookings or receipts were created/changed in the
main database by this task, except the intended new claim/response/award records
and two existing QA booking workflow projections. The 1,536-row baseline across
56 audited tables retained every original claim, award, reversal and other row;
only those two financial projections and normal login timestamps were allowed
to change. Other booking fields and operational projections were separately
verified unchanged. All 155 tables remain; 16 proof hashes and backup hash passed.

Admin Trips and Trip Details were connected and locally verified on 14/12/2026.
All 68 backend cases (18 new Admin cases and 50 portal/staff regressions), 816
frontend tests, three visible Chrome scenarios and 19 source checks passed.
The build passed with the existing initial bundle warning. Initial test-fixture
and expectation errors were corrected before the final complete backend run.

The Admin list showed 71 real bookings. TS-OIKGNJCWFO supplied the
completed trip, saved assignment, recorded timeline and valid booking-review
navigation. Its existing dispute allowed original POD access; the downloaded
bytes matched the stored original SHA-256. A non-dispute record exposed neither
private metadata nor a download. Missing/zero/retry states and marketplace-user
denial passed; the original Shipper trip endpoint remained usable by its owner.

The current mapped Super Admin and booking capability are required for these
read routes even with broad enforcement off. Narrow staff access was not widened.
POD metadata, quantities and downloads retain the existing evidence capability
and formal dispute requirement. No new trips, users, grants or schema were made.
All 1,542 original audited business rows across 56 tables remained unchanged
(normal login timestamps excluded), and all 155 tables remain. Private read
audit entries are expected. Backup and original POD hashes were reverified.
Company legacy trip pages remain separate work; Driver Trips was subsequently completed as recorded below.

Admin Documents was completed locally on 15/12/2026. All 92 backend cases
(24 Admin Documents cases plus existing trip/document/staff regressions), 834
frontend tests, three visible Chrome scenarios and 20 source checks passed.
Production build passed with the existing initial bundle warning.

The hub showed 4 KYC records and 10 POD records inside current authorised review
scope. Existing KYC profile 9108a5e3-9c6f-45be-9ac0-c94ea0fb79f7 opened the exact review card,
including its recorded approved state. TS-OIKGNJCWFO supplied the disputed POD
and matching trip/booking links. Both downloaded originals matched stored hashes.
Non-dispute evidence and marketplace users were denied; a controlled read failure
proved private rows clear and Reset filters restores the allowed default scope.

KYC view and download permissions remain separate. POD keeps current independent
booking/evidence authority and a recorded dispute; no broader staff grants were
added. The hub returns metadata without PAN/GST fields or storage paths. Review
decisions and resubmissions remain in the existing KYC/booking workflows.
No users, roles, grants, documents, bookings or business records were created or
changed. All 1,546 baseline rows across 57 audited tables, including KYC
profiles, remained unchanged (normal login timestamps excluded). All 155 tables
remain; backup and both original hashes passed. Private read audit events are
expected. Company/Driver document prototypes remain separate work.

Driver Trips was completed locally on 16/12/2026: 101 backend tests,
852 frontend tests, three visible Chrome scenarios and 21 source checks passed.
Production build passed with the existing initial bundle warning (969.40 kB).

Carrier invitations, invitation-only Driver signup, phone OTP, mandatory profile
and email verification, explicit acceptance and real assignment were verified.
Trips and history use exact canonical carrier/registered-driver/account links;
earlier closed history and unrelated Drivers are denied. Notifications open the
exact assignment. Carrier revocation clears a previously open trip and retains
the physical assignment. Drivers see operational details and POD status only.

Two ordinary QA Driver accounts, two registered drivers and three labelled
synthetic operational booking/load/application fixtures were created. Completion
and pending POD status were controlled fixture updates, not a real delivery or
a fresh full commercial booking test. No payments or original business rows
were changed. All 1,546 original audited rows and all 155 original tables remain;
two additive consent tables bring the schema to 157 tables. Backup hash passed.
See [the test report](e2e/DRIVER_TRIPS_RUN_2026-12-16.json) and
[the invitation workflow](deployment/DRIVER_ACCOUNT_INVITATIONS.md).

### Remaining work and recommended order

These are remaining implementation/release items, not claims that they are
already built. Cargo financial decisions and direct-freight receipt
adjudication are implemented within their documented boundaries. An admin
receipt finding retains the original disputed report, records full/partial/no
receipt, and releases only the unreceived reservation. Released references stay
quarantined; a linked corrected report needs a fresh reference. Extra-charge
receipt adjudication is also implemented. Direct-freight finding corrections
now reconcile effective advance/mid-trip amounts and block dependent departure.
Compensation finding corrections now preserve separate award and receipt accounting. Extra-charge findings now support
retained corrections approved by a second admin, provided no dependent later
charge reports or linked corrections block the change.

| Order | Remaining item | Required result |
| --- | --- | --- |
| 1 | Remaining financial corrections and approved tax invoicing | Extra-charge, direct-freight and compensation receipt finding corrections and platform-fee reversals now use two-admin approval and dependency blocking. Cargo-award reversals now retain original records and block dependent records. Explicit linked replacement claims are now implemented; sources remain closed to implicit reopening. The owner explicitly deferred statutory tax invoices pending approved billing identity and tax treatment. Token refund/retention execution remains separate from recording a decision. |
| 2 | Signed-in screen acceptance | All 145 active routes have reviewed source wiring. Transporter and driver journeys passed locally. Repeat on staging and verify Finance access. Leave Company tenancy and Offline Customers out of V1 unless approved. |
| 3 | Staging and release acceptance | Provision approved infrastructure, supervise queues/scheduler, configure private storage and monitoring, restore DB plus files/keys in isolation, and execute security, performance and complete role/route acceptance on staging. Review non-local staff grants and lockout recovery before enforcement. See the [staging/restore plan](deployment/STAGING_AND_RESTORE_PLAN.md). |
| Deferred by owner | Real external-service activation | Actual SMS/email delivery, live token/payment-provider execution and physical AIS-140 moving-device validation require providers/infrastructure and authorised real tests. They remain deferred; controlled local tests do not establish production delivery, transfers or real GPS operation. |

17/12 update: Driver Documents is complete for masked licence metadata.
Follow the marketplace-first order in [the handoff](PROGRESS_AND_NEXT_STEPS.md).
Phase 1.4 completed locally on 18/12/2026. Owners can cancel open, unbooked
loads with a private reason. Applicants receive notifications and the API
protects against concurrent acceptance.

Phase 1.5 completed locally on 18/12/2026. Dated open loads expire after
the pickup day in India. Laravel's scheduler runs `loads:expire` every minute
when enabled.

Phase 1.6 completed locally on 18/12/2026. Shippers and Transporters can
review and publish a new load from their own listing in My Loads.
Phase 1.7 completed locally on 18/12/2026. Applicants can withdraw pending
or negotiating applications with confirmation. Withdrawal preserves history
and prevents reapplication to the same load.

Phase 1.8 completed locally on 18/12/2026. Both parties can recover an
interrupted booking from Load Details without repeating acceptance.
Phase 1.9 completed locally on 19/12/2026. Load Details distinguishes
individual token payments from confirmation.

Phase 1.10 completed locally on 19/12/2026. My Loads follows recorded
ownership, closed loads require participation and provider actions require
the appropriate role.

Phase 1.11 completed locally on 19/12/2026. All four [booking journeys](e2e/BOOKING_FOUR_WAY_2026-12-19.md)
passed through approved POD and full synthetic freight confirmation.

Phase 2.1 completed locally on 19/12/2026. Load Board searches across
pages by city, material or load ID and combines pickup, drop and vehicle
filters.

Phase 2.2 completed locally on 19/12/2026. Pickup date and maximum payload
filters work together before pagination.

Phase 2.3 completed locally on 19/12/2026. Load discovery and applications
use a shared fleet match based on current availability, vehicle type and
payload. Application submission rechecks the selected registration.
Dispatch review remains separate.

### Marketplace Phase 3 — Booking and trip experience

Phase 3.1 (20/12/2026) adds a limited shipment summary to booking responses
and direct trip navigation for shippers, transporters and truck owners.
Missing or mismatched loads show an unavailable state. Booking actions use
the participant side supplied by the server.

Phase 3.2 (20/12/2026) adds server search and stable pagination, fetches
linked bookings directly and loads secondary panels on demand. Four local
Chrome journeys opened trips immediately after expansion without the previous
network idle wait. Trip data still took 22–24 seconds to appear.

Phase 3.3 (20/12/2026) prioritizes immediate trip navigation over automatic
panel loading. The session check previously queued behind five workflow
reads. Auto-expanded cards now wait 1.2 seconds before starting them, with
an immediate action button and bypasses for targeted evidence links.
All four final local Chrome journeys opened trips in 2.40–2.45 seconds.
Requests already running can still affect later navigation.

### Marketplace Phase 4 — Financial ledger

Phase 4.1 (20/12/2026) provides a read-only ledger of recipient-confirmed
freight. Shippers, transporters and truck owners can review all-time sent
and received totals and open the matching booking. Existing receipts are
the source of truth. This view does not issue tax invoices, post accounting
entries, initiate transfers or imply provider settlement.

Phase 4.2 (20/12/2026) reconciles reviewed freight with booking totals.
Only approved correction differences affect the original finding. Each
receipt contributes once. Released amounts are excluded from confirmed
freight. The ledger shows separate recipient and reviewed subtotals.

Phase 4.3 (20/12/2026) adds booking balances with payable and receivable
filters. The endpoint batches reviews and active freight offsets by booking
and shares the direct payment calculation. Pending and disputed reports
reserve freight without reducing unpaid amounts.

Phase 4.4 (20/12/2026) adds read-only booking-token history by participant.
The current status and last recorded refund outcome are separate from
administrative decisions. The page does not reconstruct prior attempts,
issue refunds or change freight and fee totals.
Append-only journal posting and provider reconciliation remain separate work.

### Marketplace Phase 5 — Available vehicles

Implemented locally on 20/12/2026. Providers publish a route and availability
date for a registered vehicle. Load posters see only the opted-in listing,
excluding their own fleet and currently allocated or unavailable vehicles.
The marketplace matches city names, exact type, payload and date. An undated
load may match any current listing date. The server checks availability and
ownership again when inviting. Duplicate invitations for a listing and load
are idempotent. Providers can review invitations from the marketplace and
apply through load details. Dispatch compliance remains a separate check.

### Marketplace Phase 6 — Trust and safety

Phase 6.1 (21/12/2026) displays approved business KYC on authenticated
marketplace records. API responses omit documents, identifiers and review
notes from the approval signal. Vehicle listings and invitations honor the
existing optional KYC requirement. Withdrawal remains available.

Phase 6.2 (22/12/2026) adds confidential reporting on loads, applications,
vehicle listings and bookings. The API determines the reported account from
the authorized record. Only a SUPER_ADMIN with both support management and
dispute resolution grants can review cases. Opening details, starting review
and closing a report are audited. Closing a case has no automatic effect on
the reported account, contractual disputes or payments.

### Phase 7.1 — Admin dashboard review queues (22 December 2026)

The dashboard now returns submitted and under-review safety counts only for
eligible reviewers, excluding their own cases as reporter or subject. Bank
review counts use the latest account version per recipient and require
`recipient.bank.review`. The dashboard returns counts without case or bank details.
No new grants or migrations were needed. Local checks passed in 25 Laravel tests,
32 Angular tests and one Chrome journey using a simulated reviewer.

### Phase 7.2 — Customer Management (22 December 2026)

The read-only screen at `/admin/customers` uses `GET /api/admin/customers`.
It lists non-deleted shipper accounts only, newest first, with UUID as the
tie-breaker. Optional `search` matches full name, email or phone literally
(100 characters maximum). The `page` parameter starts at 1 with 20 rows per page.
The API, navigation and route require a mapped active Super Admin with
`admin.customers.view` even when general enforcement is off.

Existing roles have not been granted access. To preview the role-wide grant
locally, run `php artisan dashboard:prepare-access --customers-only --actor=<uuid>`
with a mapped Super Admin who has role inspection access. After approval, keep
`--customers-only` and add `--apply --backup=<dump> --backup-sha256=<hash>`
to grant customer access, record the audit event and notify eligible staff.
The tool is restricted to local and testing environments.

### Phase 7.3 — Transporter Management (22 December 2026)

`/admin/transporters` uses `GET /api/admin/transporters` with the same search
and pagination parameters as the customer directory. Only registered transporter
accounts are listed. Vehicle totals count non-deleted marketplace vehicles by
owner. In-transit totals count provider bookings and are omitted without
`marketplace.bookings.view`.

The route and API require an active mapped Super Admin with the separate
`admin.transporters.view` grant. Existing roles remain unchanged. Preview with
`php artisan dashboard:prepare-access --transporters-only --actor=<uuid>`.
For approved local activation use the backup and apply options documented in
Phase 7.2, keeping only the transporter flag. The two directory flags are mutually exclusive.

### Phase 7.4 — Driver Management (22 December 2026)

`/admin/drivers` reads `GET /api/admin/drivers` with `source=accounts` (default)
or `source=fleet`, optional literal search and 20 records per page. Accounts
support name, email and phone search. Fleet rows support name and phone search
and show the fleet owner and licence expiry. Licence numbers, addresses and
document files are excluded. A phone match does not establish an account link.

An active mapped Super Admin needs `admin.drivers.view` for either source.
No existing grants changed. Preview locally with
`php artisan dashboard:prepare-access --drivers-only --actor=<uuid>`.
Approved activation uses the Phase 7.2 backup and apply options with the
driver flag alone. The directory flags are mutually exclusive.

### Phase 7.5 — Route Management (22 December 2026)

The local and isolated test databases have the new `admin_transport_routes`
table from `2026_12_22_120000_create_admin_transport_routes.php`. The catalogue
is independent of load posting, pricing and booking history.

`GET /api/admin/routes` supports city or route ID search, status filtering and
20 rows per page. POST creates a directional city pair. PATCH on the numeric
route ID requires the current version and accepts either route details or
an Active/Archived status change. Duplicate pairs and stale edits return 409.
Each successful write records an audit event in the same transaction.

Access requires a mapped active Super Admin with `admin.routes.manage`.
No existing role was changed. Preview locally with
`php artisan dashboard:prepare-access --routes-only --actor=<uuid>`.
This grants write access when applied. Use the Phase 7.2 approval and backup
procedure with the route flag alone.

### Phase 7.6 — API Management (23 December 2026)

The local and isolated test databases have the new `integration_credentials`
table. The `/admin/api` screen uses GET and POST on `/api/admin/api-credentials`
and PATCH on a credential UUID with its current version and action
(`rotate` or `revoke`). The list returns masked identifiers and last-use
metadata, 20 rows per page. Issuance and rotation return the secret once.
Only a digest and masked identifier persist. Security events record changes
without key material. Revocation is permanent.

Use the `X-API-Key` header on `GET /api/integrations/sandbox/status` or
`GET /api/integrations/production/status` for the matching environment.
The only integration permission is a connectivity check. Keys cannot
authenticate staff sessions or access marketplace data.

An active mapped Super Admin needs `admin.api.manage`. Existing grants are
unchanged. Preview locally with
`php artisan dashboard:prepare-access --api-only --actor=<uuid>`.
For approved activation follow the Phase 7.2 backup and apply procedure
with only the API flag. This grants credential management rights.

### Marketplace Phase 8.1 — Vehicle Availability (23 December 2026)

`PATCH /api/marketplace-vehicles/{uuid}/availability` accepts `expected_status`
and `status` with values `available`, `maintenance` or `inactive`. Only the
owning transporter or truck owner can change a vehicle. A changed status or
active booking allocation returns 409. Pending or negotiating applications
on open loads must be withdrawn before leaving available status.

The transaction withdraws current and future marketplace listings when the
vehicle goes offline or into maintenance. Returning to service makes the
vehicle eligible for matching but does not republish it. Existing bookings
and compliance evidence are unchanged. No migration is required.

### Marketplace Phase 8.2 — Driver Availability (23 December 2026)

`PATCH /api/marketplace-drivers/{uuid}/availability` accepts `expected_status`
and `status`, each either `available` or `inactive`. Only the owning transporter
or truck owner may change a roster record. The transaction locks the driver
and checks active booking assignments and reservations. A stale status or
a confirmed, in-transit or disputed assignment returns 409.

Off-duty drivers are excluded from assignment. Existing account links are
retained and linked access resumes only if the link remains valid upon
reactivation. No migration or existing roster changes were needed.

### Marketplace Phase 8.3 — Fleet Readiness and Document Expiry (23 December 2026)

Both provider portals link to `fleet-readiness`. The owner-scoped
`GET /api/fleet-compliance/readiness` checks the latest review for each
registered vehicle and driver using the dispatch assessment and India calendar
date. Assets are assessed in batches and the complete owner summary is
filtered in the browser. The response excludes evidence files, licence
numbers, phone numbers and booking identifiers.

The warning window includes today through day 30. Validity includes the
reviewed expiry date. An available asset can be ready while renewal is due.
Assigned or inactive assets are excluded from the ready count. The booking
checklist still verifies departure date, payload and vehicle-specific licence
coverage. No migration or scheduled notification was added.

### Marketplace Phase 8.4 — Fleet Document Renewal Reminders (24 December 2026)

Laravel schedules `fleet:renewal-reminders` daily at 09:00 Asia/Kolkata.
Keep the Laravel scheduler running in each deployment. Use
`php artisan fleet:renewal-reminders --dry-run` for a count without delivery.
The local preview found no reminders due. No schema changes are needed.

Only the latest approved evidence matching an existing asset and active
provider qualifies. Exempt documents are skipped. Documents on one asset
with a common expiry share an inbox entry. The reminder windows are 8–30
days remaining, 2–7 days, tomorrow, today and expired. Missed runs catch up
only the current window. A stable notification UUID prevents repeats per
owner, asset, expiry date and window. The expiry date remains valid through
the end of the India calendar day.

The bell and inbox support English and Hindi and link to the provider's own
vehicle or driver profile. Delivery is in-app only. The transporter vehicle
link now resolves to `/transporter/fleet/{uuid}`.

### Marketplace Phase 9.1 — Notification Inbox Search and Filters (24 December 2026)

`GET /api/notifications` and `GET /api/notifications/unread` accept optional
`category` (Booking, Payment, Trip, Document or System) and `search` (up to
100 characters). Search matches stored titles and messages literally before
pagination. Client-side translations and private metadata are outside the
search. The authenticated account scopes every result. The response includes
filtered totals and the account-wide unread count.

The inbox retains filters during refresh and pagination and recovers when
the last unread page disappears. Account-wide mark-all is hidden during
search or category filtering. The write endpoint rejects filter parameters.
Real SMS and email delivery remain deferred.

### Marketplace Phase 9.2 — Notification Refresh and Read-State Synchronization (24 December 2026)

The Angular bell and inbox refresh after successful single and bulk read
acknowledgements. A newer request takes precedence for the account-wide
unread count. The inbox replaces outstanding page requests and retains the
current filters. Hidden tabs skip periodic polling and refresh when visible.

Tabs on the same origin use a storage change signal containing only a
timestamp and request sequence. Each tab fetches its own authenticated
records. Sign-out cancels pending requests and clears inbox and bell data.
The existing 15-second polling interval remains the fallback for other
devices. No API or schema change was needed.

### Marketplace Phase 10.1 — Careers Publishing (24 December 2026)

Applied `2026_12_24_100000_create_career_openings.php` to the local and
isolated test databases. Deploy this migration before enabling the new
endpoints elsewhere. The public and administrative pages use separate
component-scoped stores. Existing localStorage samples were not imported.

`GET /api/public/careers` returns published roles through their closing
date in India. The editor reads and creates drafts at `/api/admin/careers`.
PATCH on the opening UUID requires the saved version and an explicit action.
Unpublish before editing, reopen closed roles as drafts, and publish only
with an HTTPS application URL. Removal is soft and limited to drafts and
closed roles. Mutations record audit events. Both lists use 25-row API pages.

An active mapped Super Admin needs `admin.careers.manage`. No existing
grants changed. Preview with `php artisan dashboard:prepare-access --careers-only --actor=<uuid>`.
Use the Phase 7.2 backup and apply procedure with only the careers flag for
approved activation. No actual vacancy was published during testing.

Phase 10.2 CMS and Blog Publishing (25 December 2026) added /api/admin/cms
and /api/public/cms, sanitised rich text, version checks, audit records and
draft-only removal. Super Admin access requires admin.cms.manage. The
dashboard:prepare-access --cms-only option is available for controlled rollout.
No existing grants were changed. The local public feed returned zero entries.

Phase 10.3 connected contact content and customer stories to the public CMS
feed and updated help and policy fallback behaviour. Next, review remaining
public content before final production acceptance. The About page now uses
published company content and a bilingual fallback. All 13 public routes
passed local Chrome smoke tests. Local production-build checks progressed
through booking, dispatch, delivery, freight reconciliation, token history and
the cancellation decision UI. Fee collection was verified separately in Laravel.
The in-transit dispute and continue-trip forms passed in Chrome on 26 December.
Both portals reopened the original trip. The [26 December screen audit](PROGRESS_AND_NEXT_STEPS.md#screen-inventory-26-december-2026)
found 149 API-connected routes among 180 screens, including seven shared Company
routes pending authorization review. Backend mode subsequently excluded nine
sample financial routes and ten GPS prototypes. The [27 December inventory](audit/progress-route-inventory-2026-12-27.json)
counts 143 screens after onboarding, Admin and Company redirects. Backend mode omits
Company Management and System Settings from navigation and routes both bookmarks
to guarded Staff Access. Booking tracking remains available without the demo GPS
service. Company bookmarks resolve to the verified personal or staff portal.
Company tenancy remains deferred. Finance and Support passed isolated sidebar,
route guard and Laravel permission checks on 27 December. Finance has audit
screen access but no approved event categories. No grants were expanded.
On 27 December the private KYC and POD download review closed gaps between
marketplace and document hub URLs. Both require matching storage folders and
current staff permissions. Staff reads are audited. Local tests cover revocation
without a new login, cross-account and cross-booking isolation, and original bytes.
Password recovery now consumes each OTP once and issues a single-use reset
token. Local release-mode checks covered expiry, throttling, session revocation
and sandbox isolation. Live delivery and queue workers still need staging
acceptance. The 27 December production build passed after deferring the Hindi
dictionary. Initial size fell from 1,002.67 to 654.19 kB at the existing 1 MB
limit. The 500 kB warning remains. The [production browser check](audit/production-language-smoke.mjs)
verified language loading, saved preferences and fallback. The [staging runbook](deployment/STAGING_AND_RESTORE_PLAN.md)
now covers environment checks, private storage, auth/notifications/default
workers, scheduler monitoring, backups and rollback. Local configuration checks
were tested on 27 December. The local environment fails staging gates as expected.
Next, run the checks on approved staging infrastructure and record worker,
monitoring, restore and rollback evidence. No deployment has been made.
The [current backlog](PROGRESS_AND_NEXT_STEPS.md#current-status-and-remaining-work)
tracks release checks and deferred integrations.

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
