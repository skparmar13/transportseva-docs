# TransportSeva progress and continuation plan

Updated: **17/12/2026**, Asia/Calcutta. Start here in a new context window, then
read [the development plan](BACKEND_DEVELOPMENT_PLAN.md). This file records local
implementation evidence and pending work; it is not production acceptance.

## Latest completed task

**Marketplace Phase 1, tasks 1.1–1.3 (17/12/2026).** Shippers and Transporters
can edit their own open loads from My Loads before the first application.
The API checks ownership, applicable KYC, status and application/booking history
under the load lock. Load responses reserve address fields, notes and customer
details for the owner. Scoped trip details show operational addresses after
confirmation, during transit, after completion and during a dispute with a
recorded trip start. The owner retains access. Public free text is not a
verified address or contact-redaction system.

Weight and budget must be positive with up to two decimals. Pickup dates
remain optional and cannot precede today's Indian date. City names must
contain a letter. Same-city trips are permitted. Vehicle types follow dispatch.
70 isolated backend tests passed (655 assertions), followed by a focused
6-test rerun (57 assertions) after adding location and vehicle validation.
Two [headed Chrome checks](e2e/load-edit.spec.ts) used local QA sign-in and
simulated load responses for both roles. The full booking matrix has been
updated to expect locked booked loads and awaits a fresh run.

**Driver Documents completed locally (17/12/2026).** The Driver route now
uses a real, read-only endpoint for masked licence metadata from effective
consented carrier links. Original files are unavailable; carrier KYC and PODs
remain excluded. Focused checks passed: 25 DriverTripAccess backend tests / 130
assertions and five Angular tests. Subsequent checks passed 26 backend tests / 156
assertions and one visible Chrome scenario covering linked and revoked accounts.
Expiry boundaries and private download denial are covered. See
[Driver Documents report](e2e/DRIVER_DOCUMENTS_RUN_2026-12-17.json). Original
files are not available; this is not a general document upload feature or
release-wide acceptance. The previous source inventory remains a dated snapshot.

**Driver Trips and Trip Details using real registered-driver assignments.**

- Carrier creates an invitation; a Driver completes invitation-only signup,
  phone OTP, mandatory Profile and email verification, then explicitly accepts.
- Assigned Trips, Trip Details, completed history and POD status use scoped APIs.
  The sample Driver dashboard redirects to Assigned Trips.
- Drivers receive operational details and POD status only. Freight, payments,
  carrier KYC, private POD metadata and original downloads stay restricted.
- Acceptance includes current active assignments and stamps future assignments
  with the accepted account/link identity. Earlier closed history is excluded.
  Ending a link removes account access and retains physical assignment/history.
- Assignment notifications open the exact trip; link notices open the exact
  carrier-link or registered-driver record.

Latest checks: **101 backend tests / 874 assertions, 852 frontend tests,
3 visible Chrome scenarios and 21 source checks passed.** Production build
passed with the existing initial bundle warning: 969.40 kB against 500 kB.

Evidence: [Driver Trips report](e2e/DRIVER_TRIPS_RUN_2026-12-16.json) and
[invitation workflow](deployment/DRIVER_ACCOUNT_INVITATIONS.md).
The history/POD browser scenario used a controlled synthetic completion of a
new labelled booking fixture; it did not perform a real delivery or repeat a
full commercial marketplace lifecycle.

## Marketplace-first execution order

1. **Next 1.4** Cancel an eligible unbooked load with a reason, retained history,
   applicant notifications and protection against concurrent offer acceptance.
   Keep booked cancellation on the existing recovery workflow.
2. 1.5–1.7 Expiry, reposting/duplication and application withdrawal.
3. 1.8–1.11 Acceptance recovery, accurate token status, access checks and
   four-way booking regression.
4. Load discovery and matching, booking/trip experience, then financial ledger.
5. Available vehicles, trust and safety, Admin operations, fleet operations,
   notifications, public content and final production acceptance.

## Earlier release checklist (reference order)

| Order | Work | Current state | Completion requirement |
| --- | --- | --- | --- |
| 1 | Driver Documents | **Completed locally** at `/driver/documents` | Masked linked licence metadata only; no original downloads are implemented. Release-wide security acceptance remains separate. |
| 2 | Remaining Admin operational screens | **Excluded from release (17/12):** Customers, Transporters, Drivers, Routes and API Management now route to Coming Soon and are marked planned in navigation. | Implement real scoped records/actions and explicit permissions before re-enabling. Staff grants were not widened. Twelve existing staff-access unit tests passed; direct-route browser acceptance remains pending. |
| 3 | Admin settings | **In progress:** Admin settings route disabled and navigation marked planned (17/12). The shared screen offered an account business profile in backend mode and prototype company, branches, staff, roles and subscription controls in mock mode; none constitutes approved platform configuration. | Identify approved platform settings and editing authority, then implement server persistence and authorization. Personal/business profile persistence is not platform settings. |
| 4 | Public content and admin publishing | CMS, blog/help/legal content and careers use browser-local content stores | Shared server persistence and authorised publish/unpublish workflows, or approved static content with editing disabled. Review legal copy before publishing. |
| 5 | Public marketing and pricing | **Completed locally (17/12)**. Home and footer describe available workflows. Pricing explains free registration, direct freight and separate booking fees in English and Hindi. Removed sample statistics, partner names, tracking and app promotion, and unused plan data from the pricing component. | 13 homepage tests and one [visible Chrome pricing scenario](e2e/public-marketplace.spec.ts) passed. Next sprint covers CMS persistence and authorised publishing. |
| 6 | Company tenancy/workspaces | Separate scope; identity/membership model unresolved | Decide release inclusion first. If included: real company ownership, memberships, staff roles and workspace switching, then Dashboard, Trips/Details, Documents, Reports and associated settings. Admin Companies depends on this model. |
| 7 | Legacy authentication paths | Workspace Selection is prototype; Business Registration is mixed; Profile Setup is a compatibility redirect | Connect or disable unsupported entry paths. Preserve mandatory owning-portal Profile/email verification and verify old links redirect safely. A compatibility redirect does not require recreating the old optional profile form. |
| 8 | Release performance and security acceptance | Pending final application-wide acceptance | Address bundle budget; verify role/route access, private files, input/error handling, concurrency, queues and dependencies. Run visible full marketplace regressions after the remaining cutovers. Prior feature tests are not a final release-wide sign-off. |
| 9 | Staging, restore and operations | Local tooling prepared; no approved staging server/domain/database | Provision reviewed staging; configure HTTPS/private storage/workers/scheduler/monitoring; restore database **plus files and keys** in isolation; prove application boot, smoke tests, backups and rollback. Review non-local staff mappings and lockout recovery before enabling enforcement. |
| Deferred | Real SMS/email delivery | Providers/authorised recipients deferred by user | Configure approved providers and send authorised delivery/recovery tests when resumed. Local sandbox verification is already tested. |
| Deferred | Payment integrations and financial legacy screens | Real provider execution deferred; standalone ledger/invoice prototypes remain | Connect approved records or disable legacy sample screens. Booking receipt/fee workflows are implemented; token refund/retention execution remains separate from recording a decision. |
| Deferred | AIS-140 hardware, device inventory and geofences | Booking-scoped simulated tracking tested; physical ingestion/device administration unverified | Configure approved devices/provider, authenticated binding and real moving-device checks when resumed. |
| Approval needed | Statutory tax invoices | Intentionally disabled | Approved legal billing identity and tax treatment required. Separate fee statements, reconciliation and retained corrections are already implemented. |

Do not reopen completed receipt adjudication, financial correction or cargo
award reversal work merely because older plan headings mention it as pending.
Those features have dated reports in the development plan. A dedicated Driver
dashboard would be an additional feature decision; the current real Trips
landing route is intentional.

## Current source inventory

The fresh source audit contains **162 routed screen entries**: **113 classified
as API-connected** and **49 in other categories**. The other categories include
19 deferred prototypes, restricted prototypes, browser-local/static content and
compatibility/mixed screens. Counts include shared components and Company routes;
they do not prove permissions, business correctness or production readiness.

Full per-route snapshot:
[16/12 source inventory](audit/progress-route-inventory-2026-12-16.json).
Assessments: [screen-assessments.json](audit/screen-assessments.json).
The Driver dashboard implementation is legacy/inactive; its current route
redirects to Trips. Legacy shared Trips now serves Company, not Driver.

## Data, working tree and test continuity

- Workspace: `C:\laragon\www\ts\transportseva-docs\architecture\UI Design\angular-app`.
  Backend: `C:\laragon\www\ts\transportseva-api`.
- UI: `http://localhost:4300`; API: `http://localhost:8080/api`.
- Main local database: **transportseva**. PHP regression database:
  **transportseva_employee_test**, with guarded transactional fixtures for the
  new Driver access tests. Do not change the live API to use the regression DB.
- Latest preservation check: all **1,546 original audited rows across 57
  tables** remained unchanged (normal login timestamps excluded). All 155
  original tables remain; two additive consent tables bring the total to 157.
  This is the documented audit scope, not a claim to hash every row in all tables.
- Latest QA additions: two ordinary Driver users, two registered drivers and
  three labelled load/application/booking fixtures. No privileged user was added.
- QA credentials are local only:
  [.local-runtime/driver-trips-20261215/credentials.json](.local-runtime/driver-trips-20261215/credentials.json).
  Primary Driver remains linked; secondary Driver login works but its link was
  revoked deliberately for the negative test.
- Primary QA booking: **QA-DT-B-WFIRTSQQ4L**, UUID
  `239532ce-d4fe-4cda-a93c-9bde95dd98c4`; primary Driver trip route:
  `/driver/trips/239532ce-d4fe-4cda-a93c-9bde95dd98c4`.
- Backup: `.local-backups/transportseva-before-driver-trips-2026-12-15.sql`,
  3,263,615 bytes, SHA-256
  `069b8f9437c5e68df059e0abd70e3762272afb78bcb7abfd71ace478ba32b32c`.
- Preserve existing uncommitted frontend **and backend** work, including earlier
  completed tasks. Do not reset/drop/reimport the main database. Use additive
  migrations and fresh labelled QA records for tests.
- The approved model is direct gross freight from Shipper to carrier, with each
  party paying its own platform fee; reviewed bank instructions; independent
  two-admin financial corrections; Truck Owners provide vehicles only.
- Admin dispute decisions remain with authorised Admins. Staff enforcement is
  local only. Driver access stays operational/POD-status only.
- Browser tests should be visible (`--headed`). Disable screenshots/traces/video
  that might capture passwords, invitation codes or private documents.
- Real service activation remains deferred until requested; do not repeat those
  deferrals as fresh tasks on every update.

## Start the next context here

> Read PROGRESS_AND_NEXT_STEPS.md and the current section of
> BACKEND_DEVELOPMENT_PLAN.md. Continue with marketplace task 1.4 above.
> Preserve existing work and main transportseva records.

Reference release tooling:
[staging and restore plan](deployment/STAGING_AND_RESTORE_PLAN.md).
