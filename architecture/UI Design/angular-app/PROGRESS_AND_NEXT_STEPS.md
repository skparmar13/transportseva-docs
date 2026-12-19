# TransportSeva progress and continuation plan

Updated: **19/12/2026**, Asia/Calcutta. Start here in a new context window, then
read [the development plan](BACKEND_DEVELOPMENT_PLAN.md). This file records local
implementation evidence and pending work; it is not production acceptance.

## Latest completed task

**Marketplace Phase 2.3 (19/12/2026).** Load Board shows fleet matches and
offers a Matches my fleet filter before pagination. The application picker
and submission endpoint use the same provider-owned vehicle, type, availability
and payload rules. An approved latest review can lower the declared payload.
Without an approved latest review, matching uses declared capacity.
Availability reflects the current fleet, even for future pickups. Applying
does not reserve a vehicle or replace dispatch compliance checks.

27 isolated backend tests passed (478 assertions), plus 29 focused Angular
tests and two [visible Chrome checks](e2e/load-discovery.spec.ts) against the
local API. Browser checks opened the matching picker without submitting bids.

**Marketplace Phase 2.2 (19/12/2026).** The Load Board now supports exact
pickup dates from today in India onward and an inclusive maximum payload
in tonnes with up to two decimal places. Undated loads remain visible when
the date filter is empty. Both filters combine with search, route and
vehicle type before pagination. Clear filters restores the first page.

23 isolated backend tests passed (331 assertions), plus 28 focused Angular
tests and two [headed Chrome checks](e2e/load-discovery.spec.ts) against
the local API using transporter and truck-owner QA accounts.

**Marketplace Phase 2.1 (19/12/2026).** Load Board searches the full open
inventory before pagination, excludes the viewer's own loads and returns
20 results per page. Search supports city, material and load ID with or
without the displayed #. Pickup, drop and vehicle filters work together.
My Loads and the public feed retain their separate scopes.

22 backend tests passed (307 assertions), plus 27 focused Angular tests
and two [visible Chrome searches](e2e/load-discovery.spec.ts) using existing
transporter and truck-owner accounts and live local data.

**Marketplace Phase 1.11 (19/12/2026).** All four [booking journeys](e2e/BOOKING_FOUR_WAY_2026-12-19.md)
passed in visible Chrome against the local API. Four fresh labelled bookings
completed with approved PODs and 13 synthetic receipts totalling ₹73,500.
Each balance was zero. The suite now issues an LR and exercises the current
delivery receipt and owner approval workflow. Phase 1 is complete locally.

**Marketplace Phase 1.10 (19/12/2026).** My Loads now uses posted_by_uuid
alone. Closed and overdue load details are limited to the owner and applicants.
Applicants can see their own outcome. Competing offers, booking details,
messages and token orders remain scoped to the relevant parties. Private
load, application and offer routes require marketplace roles and use no-store
responses. Public listings and dedicated staff and driver workflows remain separate.

21 isolated backend tests passed (292 assertions), plus 23 Angular checks
and four visible Chrome scenarios covering [portal access](e2e/marketplace-access.spec.ts),
withdrawal and booking recovery. Browser checks used local sign-in and
simulated marketplace responses. The four-way run is recorded above.

**Marketplace Phase 1.9 (19/12/2026).** Load Details shows both parties'
token states, the viewer's actual payable amount and a refresh action.
Confirmation requires both paid tokens and a confirmed booking. Verification
locks the booking and rechecks the provider order before recording payment.
Added missing expired report labels discovered during the full build.

The isolated mock-payment workflow passed 93 assertions. 24 Angular checks,
the development build and two [headed Chrome scenarios](e2e/booking-recovery.spec.ts)
passed. Browser checks simulated marketplace responses on the local QA site.
Live payments remain untested.

**Marketplace Phase 1.8 (18/12/2026).** Load Details checks the specific
load for a booking after acceptance. Either party can use Complete booking
if creation was interrupted. Failed lookups offer Check again. Retries keep
the accepted offer, reuse the existing booking and protect archived records.
No migration was needed.

Two isolated backend tests passed (28 assertions including rollback during
terms setup and simultaneous retries), plus 22 focused Angular checks and
two [Chrome scenarios](e2e/booking-recovery.spec.ts) with local sign-in,
simulated marketplace APIs and a lost booking response.

**Marketplace Phase 1.7 (18/12/2026).** Truck owners and transporters can
withdraw their own pending or negotiating applications from Load Details.
Withdrawal is final under the existing one-application rule. It retains
history and the total application count, notifies the owner once and
serializes with acceptance. No schema change was needed.

Two isolated backend tests passed (38 assertions including a two-process
race), along with 20 focused Angular checks and one [visible Chrome check](e2e/application-withdraw.spec.ts)
using local transporter sign-in and simulated load and application responses.

**Marketplace Phase 1.6 (18/12/2026).** In My Loads, owners can repost
expired or cancelled loads and duplicate other loads. The editable draft
copies cities, goods, vehicle type, weight and budget. Pickup date, exact
addresses, notes and customer information require fresh entry if needed.
Confirmation uses the existing create endpoint and leaves the source intact.
Two [copy checks](e2e/load-copy.spec.ts) and two edit checks passed in visible
Chrome with local sign-in and simulated load APIs. No real loads were posted.

**Marketplace Phase 1.5 (18/12/2026).** Open loads expire at midnight in
India after their pickup day. Undated loads stay open. Board queries and
write guards enforce the cutoff immediately. Laravel schedules `loads:expire`
every minute to persist expiry, close pending and negotiating applications
and notify owners and affected applicants. Run Laravel's scheduler every
minute in deployment. History and reports retain expired records.

Applied the status migration locally and on the isolated test database.
19 backend tests passed (194 assertions) and 63 Angular checks passed.
Verified schedule registration. Ran expiry only in isolated tests.

**Marketplace Phase 1.4 (18/12/2026).** Shippers and Transporters can cancel
their own open, unbooked loads from Load Details. The required reason stays
private to the owner. Pending applications close with notifications and
history is retained. Cancellation and acceptance lock the same load.
Booked loads continue through the existing recovery workflow.

Applied the cancellation migration locally and in the isolated test database.
Two focused backend tests passed (26 assertions), including concurrent
acceptance, along with 62 Angular tests. The [headed Chrome check](e2e/load-cancel.spec.ts)
created and cancelled one labelled local QA load as a shipper and verified
the saved reason after reload.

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
updated to expect locked booked loads.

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

1. **Next** Booking and trip experience.
2. Financial ledger.
3. Available vehicles, trust and safety, Admin operations, fleet operations,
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
> BACKEND_DEVELOPMENT_PLAN.md. Continue with booking and trip experience.
> Preserve existing work and main transportseva records.

Reference release tooling:
[staging and restore plan](deployment/STAGING_AND_RESTORE_PLAN.md).
