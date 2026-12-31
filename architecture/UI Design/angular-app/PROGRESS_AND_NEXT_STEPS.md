# TransportSeva progress and continuation plan

Updated **31/12/2026**, Asia/Calcutta. Start here in a new context window, then
read [the development plan](BACKEND_DEVELOPMENT_PLAN.md). This file records local
implementation evidence and pending work; it is not production acceptance.

## Current status and remaining work

**31 December 2026. [Release regression](audit/RELEASE_REGRESSION_2026-12-31.md) passed locally. Hold public launch.**
All 1,084 Laravel cases, 971 Angular tests and 29 source and checker tests passed.
Chrome passed 21 checks first time and one on retry. Both driver checks passed
again without retries. Production initial size was 655.90 kB.

**31 December 2026. [Platform fee reconciliation](audit/FEE_COLLECTION_RECONCILIATION_2026-12-31.md) passed locally.**
Both parties' statements matched the Finance endpoint through partial collections,
collection reversal and credit reversal. Laravel passed 74 tests with 706 assertions.
Four Angular dashboard tests passed separately in Chrome Headless.

**31 December 2026. [Driver invitation and access edge cases](audit/DRIVER_INVITATION_EDGES_2026-12-31.md) passed locally.**
Chrome verified phone mismatch, expiry, replacement consent and active-trip revocation.
Laravel passed 28 tests with 180 assertions. The carrier retained the active trip.

**31 December 2026. [Transporter LR and dispatch](audit/TRANSPORTER_DISPATCH_2026-12-30.md) passed locally.**
Fixed the vehicle document link. Chrome covered assignment, loading, LR issue,
staff review of six documents, departure restrictions and shipper visibility.
The related Laravel suites passed 66 tests with 498 assertions.

**30 December 2026. [Interrupted checkout and booking recovery](audit/CHECKOUT_RECOVERY_2026-12-30.md) passed locally.**
48 Laravel tests, 74 Angular tests and three isolated Chrome portal journeys passed.
Production build initial size was 655.90 kB. Integrated staging and Cashfree sandbox
acceptance remain pending.

**30 December 2026. [Admin KYC review and resubmission](audit/ADMIN_KYC_2026-12-30.md) passed locally.**
The API preserves the previous submission on storage failure and enforces the
admin form's minimum feedback length. All 26 selected Laravel tests passed
with 729 assertions and five Angular component tests passed.

**29 December 2026. [Fresh onboarding and KYC acceptance](audit/FRESH_ONBOARDING_2026-12-29.md) passed locally.**
All four roles completed API signup and verification. Both driver-specific signup
steps now require a matching invitation. The combined Laravel run passed 26
tests with 472 assertions. Browser signup and external delivery remain unverified.

**29 December 2026. [Ordinary cancellation refund recovery](audit/CANCELLATION_REFUNDS_2026-12-29.md) implemented locally.**
Eight new fake-provider cases passed. The combined run passed 30 Laravel tests
and 282 assertions. Verify the provider's missing-refund response and concurrent
sessions before live activation. Disputed refunds remain blocked.

**29 December 2026. [Cashfree webhook safeguards](audit/CASHFREE_WEBHOOK_2026-12-29.md) implemented locally.**
The webhook, cancellation and booking lifecycle selection passed 22 Laravel
tests with 217 assertions. Provider sandbox acceptance remains pending.

**29 December 2026. [Full product readiness review](audit/PRODUCT_READINESS_2026-12-29.md) complete. Hold public launch.**
All 26 source checks passed across 145 routes.
Carrier LR and dispatch browser coverage passed on 31 December.
Staging and Finance approvals remain pending.

**29 December 2026. [Finance reconciliation dashboard](audit/FINANCE_DASHBOARD_2026-12-29.md) complete locally.**
Finance Managers can inspect booking balances and exceptions at
`/admin/reconciliation`. The API matched the six completed QA bookings.
The [accounting architecture](deployment/ACCOUNTING_JOURNAL_AND_EXPORT.md)
is drafted for owner review. Seven synthetic preview tests passed.
The [isolated accounting export rehearsal](deployment/accounting-rehearsal.test.mjs)
passed five consecutive runs. Six journals reconciled at ₹4,621 per side.
The [Finance approval checklist](deployment/ACCOUNTING_INTEGRATION_APPROVAL.md)
and [12-rule register](deployment/accounting-mapping-review.csv) are ready.
Advanced recovery testing passed five consecutive runs with overlapping batches,
worker termination, rejection holds and duplicate replay. Six unique journals
reconciled. The [closed-period rehearsal](deployment/accounting-periods.test.mjs)
covers late entries, independent approvals, duplicate requests and audit history
in isolated SQLite. The [concurrent close and calendar tests](deployment/accounting-boundaries.test.mjs)
verified both lock orders. All 16 accounting tests passed under three host
timezones. The [opening balance rehearsal](deployment/accounting-cutover.test.mjs)
matched snapshot and historical replay balances at ₹1,021 receivable.
Both modes recovered from three worker interruption points. Source and journal
checks detected gaps despite matching balances. The [backup rehearsal](deployment/ACCOUNTING_JOURNAL_AND_EXPORT.md)
restored both modes, replayed two later transactions each and reconciled
₹1,021 receivable with no duplicates. The [fallback tests](deployment/accounting-cutover.test.mjs)
recovered from earlier verified copies and blocked incomplete recovery.
All 39 accounting tests passed in isolated QA.
Finance review and destination selection remain pending.
Posting, external delivery and live payments remain disabled.

**29 December 2026. [Financial reconciliation and journal gap analysis](audit/FINANCIAL_RECONCILIATION_2026-12-29.md) complete.**
SQL and Laravel agreed on ₹19,000 outstanding across six completed synthetic
bookings. This is the driver journey that ended before receipt reporting.
No fee statements were issued for the ₹13,452 recorded in completed booking
terms. The read-only dashboard now shows these amounts separately.

**29 December 2026. [Driver acceptance](audit/DRIVER_ACCEPTANCE_2026-12-29.md) passed locally.**
Verified consent, trip visibility, carrier POD submission, driver status-only
access and revocation. Fixed pending final receipt status.

**28 December 2026. [Transporter browser acceptance](audit/TRANSPORTER_ACCEPTANCE_2026-12-28.md) passed.**
Three role pairings completed through POD approval and zero outstanding freight.
Driver acceptance followed on 29 December.

**28 December 2026. Finance token review completed locally.**
[Verification and access rules](audit/FINANCE_TOKEN_REVIEW_2026-12-28.md).
The [updated inventory](audit/progress-route-inventory-2026-12-28.json)
contains 144 screens, including 143 API-connected routes.

**28 December 2026. Local deployment rehearsal passed.** The
[runbook](deployment/STAGING_AND_RESTORE_PLAN.md) records the synthetic
restore of 164 tables and 20 private files, two authenticated POD downloads
with matching hashes and unrelated-user denials, monitoring queries and
frontend configuration rollback. No staging deployment occurred.

**28 December 2026. Legacy compatibility complete.** See the
[local regression report](audit/RELEASE_ACCEPTANCE_2026-12-28.md).
All 25 previous Laravel errors passed on the dedicated legacy schema.
The other 13 cases in the affected batch also passed. Combined with the
previous runs, all 1,049 distinct Laravel cases and 957 Angular tests have
passing results. Staging acceptance remains open.
The final production browser run passed all 16 selected cases, including
three booking journeys. Monitor the initial truck-owner lookup timeout on staging.

**Staging readiness, 27 December 2026.** The [staging and restore runbook](deployment/STAGING_AND_RESTORE_PLAN.md)
now includes the infrastructure checklist, browser and SSR configuration,
private storage, three worker queues, scheduler, monitoring, backup and rollback.
Laravel `staging:check` and the [browser configuration check](deployment/check-staging.mjs)
rejected the local development configuration as expected. No approved
staging target was available. No live deployment or restore was performed.

Four Laravel preflight tests (29 assertions), three Node configuration tests
and 15 SQL restore guard cases passed. Aggregate monitoring queries ran on the
isolated test database. The read-only local inventory found 164 tables.
The local scheduler lists load expiry and fleet reminders. Worker health,
actual delivery, off-host backups and recovery times remain unverified.

**Production build, 27 December 2026.** Production build passed after loading
the Hindi dictionary on demand. A saved Hindi preference loads the dictionary
before rendering. If the download fails, English remains available and the
saved preference is retained. The initial bundle excludes the 349.59 kB Hindi
chunk, which Hindi users still download.

| Production browser build | Before | After |
| --- | ---: | ---: |
| Initial size | 1,002.67 kB | 654.19 kB |
| Estimated transfer | 194.95 kB | 165.02 kB |
| Unchanged 1 MB limit | Failed | Passed |

The initial bundle shrank by 348.48 kB (34.8%). The 500 kB warning remains.
The earlier 999.44 kB measurement predates this comparison. The focused Chrome
suite passed 202 tests and the source audit passed 26. Reproduce with
`npm run build -- --configuration production --stats-json` followed by
`node audit/production-language-smoke.mjs` in the Angular workspace with Chrome.
The built login page passed English startup, Hindi loading and reuse, preference
restoration, a blocked dictionary request and recovery after reload.

**Account recovery, 27 December 2026.** Password recovery codes and reset tokens
are each single-use. A lost verification response requires a new code after
the cooldown. Codes expire after ten minutes. Reset tokens expire after five
minutes or at the original code deadline, whichever comes first. Recovery
responses containing credentials use private, no-store caching. The browser
clears expired credentials and explains interrupted verification in English
and Hindi.

Local verification passed 25 Laravel tests (258 assertions), 60 focused
Chrome tests and 26 screen audit checks. Coverage includes cooldowns, attempt
limits, shared throttling, revocation of access and refresh tokens, sandbox
rejection and production-mode queued email with fake delivery. Live SMS,
SMTP and queue worker acceptance remain pending.

**Private documents, 27 December 2026.** Private KYC and proof-of-delivery (POD)
downloads now check the account or booking storage folder and return private,
no-store attachments with content sniffing disabled. The older marketplace
URLs use the same staff authorization and audit checks as the document hub.
Staff need current KYC download authority or independent POD review authority
with a recorded dispute, even when general staff enforcement is disabled.

Authorized participants keep access to their own originals. Structured delivery
receipts still require a matching acknowledged file hash. Files stored outside
the expected folder return unavailable and require separate data review.
No files were migrated. Local tests used synthetic files, transaction-isolated
Laravel records and simulated Angular responses.

Verification passed 99 focused Chrome tests and an initial 78 Laravel tests
(782 assertions). After consolidating the file checks, overlapping Laravel
runs passed 18 tests (184 assertions) and 15 tests (174 assertions).

**Finance and Support, 27 December 2026.** Finance and Support permission checks passed
locally with staff enforcement enabled. Staff sign-in, workspace redirects and
the portal logo now use an allowed destination. The Admin guard consults the
same route policy as the sidebar, including dedicated restrictions that apply
even with general enforcement off.

| Role | Home under enforcement | Other allowed screens |
| --- | --- | --- |
| Finance Manager | Audit Logs | Staff Access, Notifications |
| Support Agent | Support Tickets (assigned only) | Contact Enquiries, Audit Logs, Staff Access, Notifications |

Finance has no approved audit event categories in the current Laravel filter.
Its audit list is therefore empty under enforcement. Both roles remain blocked
from fee reconciliation, unrestricted bookings, staff roles and ticket assignment.
No permission grants or deployment settings changed.

Verification used transaction-isolated Laravel test users (49 tests, 619 assertions),
simulated Angular identities (52 backend-mode and 44 demo-mode Chrome tests)
and 26 source checks.
This does not verify deployment configuration or a live sign-in across both systems.

**Company isolation, 27 December 2026.** Backend mode now routes Company bookmarks
through a verified session to the user's own dashboard or required profile.
Missing and unsupported identities go to login. Laravel has Company records,
but its UserType enum has no Company identity. The Company shell, menu and
screens remain available in demo mode only. Multi-user tenancy is deferred.

The [27 December inventory](audit/progress-route-inventory-2026-12-27.json)
counts 143 screens across 72 components. There are 142 API-connected screens
and one static page. The 14 excluded Company routes comprised seven shared
API screens, five prototypes and two mixed screens. This measures route wiring.
Server authorization and production readiness require separate verification.

Company isolation passed 26 source checks and focused Chrome suites
(47 backend, 38 demo). Router tests used simulated identity responses and
isolated destinations. No Laravel permissions or Company records changed.

**Admin, 27 December 2026.** Backend mode hides Company Management
and System Settings from Admin navigation and search. Both bookmarks redirect
to guarded Staff Access. Even Super Admin grants cannot enable the demo screens.
Real company administration and editable platform settings remain separate work.

All 25 source checks and focused Chrome tests passed (40 backend, 37 demo).
Bookmark tests used real portal guards with simulated identity responses and
an isolated destination component. No live staff accounts were changed.

The intermediate Admin inventory counted 157 screens across 78 components. Settings was
already excluded from the count as a placeholder.

**Onboarding, 27 December 2026.** Backend mode resolves workspace selection,
business registration and profile setup bookmarks through a server session check.
Personal accounts reach their own profile or, for a ready workspace, dashboard.
Staff go through the Admin dashboard guard. Missing or unsupported identities
return to login. The demo registration form no longer submits company records
to the API. My Loads opens the current portal profile directly.

The intermediate onboarding inventory counted 158 screens across 79 components.

Onboarding verification passed 24 source checks and focused Chrome suites
(52 backend, 49 demo). Redirect tests used simulated identity responses
and isolated destination routes. Portal guards were tested separately.

**GPS, 27 December 2026.** Backend mode excludes ten sample GPS
routes and seven menu links. Admin, Transporter and Truck Owner no longer expose
device lists or details. These three portals and Shipper no longer expose
geofences. Direct visits use the portal's Coming Soon page. Tracking loads
the booking tracker directly without initializing the demo GPS service.
Hardware integration remains deferred.

The intermediate GPS inventory counted 161 screens across 82 components.

GPS verification passed all 23 source checks and focused Chrome suites
(35 backend, 32 demo). The router harness checked portal child URLs separately
from role guards. Booking tracker tests used isolated test data.

**Finance, 26 December 2026.** Backend mode excludes nine sample finance
routes and their menu items. The six portal ledgers, Admin payments and invoices,
and Company payments now use the existing Coming Soon fallback on direct visits.
Shippers, transporters and truck owners have direct freight and token history
links alongside platform fees. Demo mode retains the prototype routes.
The [pre-change inventory](#screen-inventory-26-december-2026) remains a baseline.
The intermediate finance audit counted 171 screens across 85 components.

Verification recorded 27 December. All 22 source checks passed. Focused Chrome
tests passed in backend mode (34 with `--configuration=backend`) and demo mode
(31). The router harness exercised portal child URLs separately from the role
guard tests. No signed-in Laravel sessions or live payments were used.

| Order | Work | Current state |
| --- | --- | --- |
| 1 | Screen inventory, legacy finance and GPS access | Backend mode excludes 19 prototype routes. |
| 2 | Release screen and access review | Onboarding, Admin and Company redirects complete. No active screens classified as mixed or prototype. |
| 3 | Staff and security acceptance | Finance, Support, private KYC/POD downloads and account recovery checked locally. Repeat with deployed services in staging. |
| 4 | Performance and production build | Passed at 654.98 kB. The existing 500 kB warning remains. |
| 5 | Local regression | Complete across isolated runs. Keep the 25 legacy cases in their dedicated test profile. |
| 6 | Finance token review | Complete locally. The read-only worklist links dispute decisions to current token status. |
| 7 | Transporter and driver journeys | All three transporter pairings and the driver consent, POD and revocation journey passed locally. |
| 8 | Staging and operations | Local recovery and frontend configuration rehearsal passed. Await approved target, service credentials, staff mappings and recovery owners. Verify TLS, workers, alerts, KYC and key recovery, and full release rollback on staging. |
| 9 | Financial reconciliation | Dashboard and exception reporting complete locally. Repeat staff access checks and measure query performance on staging. |
| Separate scope | Financial accounting, tax invoices and live integrations | Shadow journal and export proposal drafted. Owner approval pending before writes. Tax invoices require approval. SMS/email, live payment execution and GPS are deferred. |

See [local acceptance evidence](#start-the-next-context-here) and the
[staging plan](deployment/STAGING_AND_RESTORE_PLAN.md). Update this summary
and the handoff together after each verified milestone.

## Earlier safety reporting milestone

**Marketplace Phase 6.2 (22/12/2026).** Report concern is available on
other participants' visible loads, applications received on owned loads,
available vehicle listings and participant bookings. My safety reports shows
the reporter's own case summaries. One open case per reporter and record
is allowed. Reports do not change bookings, payment states or account access.

Safety reports in Admin requires an active SUPER_ADMIN with both
support.tickets.manage and marketplace.disputes.resolve. Case details are
audited on access. Closing a case requires starting review and recording a
private note. Descriptions and notes are encrypted. No staff grants changed.
Local and test databases received the additive migration
`2026_12_21_100000_create_marketplace_safety_reports.php`.

Local verification passed 41 Laravel tests (625 assertions), 110 Angular
tests and four Chrome journeys. Participant journeys used local sign-in
and simulated complaint submission. The admin journey used simulated API
responses. Isolated Laravel tests verified persistence, permissions, review,
privacy and audit records. No real complaints were submitted or closed.

## Previous marketplace work

**Marketplace Phase 6.1 (21/12/2026).** Authenticated load and vehicle boards,
load details, received applications and invitations now identify accounts
with approved business KYC. Only an approval flag is shared. Business KYC
does not verify cargo, vehicles or payments. English and Hindi guidance
explains this distinction and warns against sharing OTPs or UPI PINs.

The existing optional KYC rule now covers vehicle publication and invitations.
When required, listings without current approval are hidden. Providers can
still withdraw their own listings. The environment setting was unchanged.
Local checks passed 27 Laravel tests (441 assertions), 35 Angular tests and
three headed Chrome journeys with simulated listing and invitation responses.

**Marketplace Phase 5 (20/12/2026).** Available vehicles is now in the
shipper, transporter and truck-owner portals. Transporters and truck owners
can publish and withdraw one dated route per available vehicle. Only opted-in
vehicles appear. The board omits registrations, account IDs and GPS data.
Shippers and transporters can filter by route, date, type and payload, then
invite the provider to apply for a matching open load. Providers open the
load from Invitations and use the existing application flow. An invitation
does not create a reservation, application or booking.

Local and isolated test databases received the additive migration
`2026_12_20_100000_create_marketplace_vehicle_listings.php`. Other environments
need that migration before serving the new endpoints. No existing fleet was
published. Listings expire after the selected India calendar day. Busy
vehicles are hidden, and invitations require a current listing and open load.

Local verification passed 30 Laravel tests (462 assertions), 22 Angular
tests and three headed Chrome journeys. Chrome used the local API for initial
reads and browser fixtures for publishing, matching, invitations and withdrawal.
The isolated Laravel tests exercised the actual database writes and checks,
including ownership, expiry, busy vehicles, verified payload and prior applications.

**Marketplace Phase 4.4 (20/12/2026).** Platform fees → Booking tokens
shows the signed-in participant's recorded orders, filtered by order status,
with 20 rows per page. GET /api/account/booking-tokens checks party UUID
and booking side. Each row links to the booking and separates the latest
dispute decision from payment, refund and forfeiture status. No provider
IDs, checkout credentials or private dispute notes are returned.

This is a current-state history across orders. Order timestamps are not
payment execution dates. A failed refund can leave a paid order with an
uncompleted attempt. No history of superseded attempts is reconstructed.
Local verification passed 17 Laravel tests (302 assertions), 41 Angular
tests and four headed Chrome participant journeys. No live payments or
refunds were initiated.

**Marketplace Phase 4.3 (20/12/2026).** Platform fees → Freight ledger →
Booking balances lists confirmed, in-transit, completed and disputed bookings,
including those with no receipts. Participants can filter by payable or
receivable and open the exact booking. GET /api/account/freight-balances
returns 20 bookings per page, with monetary values in integer paise.

Outstanding freight deducts effective confirmed receipts and approved,
unreversed freight offsets. Pending and unresolved disputed receipts remain
outstanding but reduce the unreserved balance. Separate compensation,
platform fees and tokens stay outside freight. Missing allocations and
inconsistent amounts are flagged. This view does not authorize transfers.

Local verification passed 122 Laravel tests with 1,547 assertions, 36 Angular
tests and four headed Chrome journeys. Coverage includes unreported freight,
pending and disputed receipts, corrected decisions and cargo offset reversals.

**Marketplace Phase 4.2 (20/12/2026).** Freight ledger totals now include
recipient confirmations plus effective admin findings. Each reviewed receipt
appears once with approved changes applied. Released amounts remain separate
from payment totals and do not indicate a refund. Reviewed entries link to
the booking and receipt. This read-only view does not move money.

Local verification passed 86 Laravel tests with 1,018 assertions, 35 Angular
tests and four headed Chrome participant journeys. A dedicated test compared
both parties' ledger entries to the booking through a pending proposal, an
approved reduction and a subsequent restoration.

**Marketplace Phase 4.1 (20/12/2026).** Platform fees → Freight ledger
shows participant-confirmed freight across bookings in English and Hindi.
GET /api/account/freight-ledger returns sent and received totals, direction
filters and 20 rows per page. The totals cover all confirmed receipts for
the viewer regardless of filter. The read model uses existing receipt
records and verifies both booking parties and the recipient decision.
It excludes pending reports, disputes, administrative findings, tokens,
fees and cargo offsets. No money moves and no accounting journal is written.
Local verification passed 10 Laravel tests, 34 Angular tests and four
headed Chrome journeys covering both sides of both marketplace pairings.

**Marketplace Phase 3.3 (20/12/2026).** A local truck-owner trace showed the
session check waiting about 16 seconds behind booking reads. Auto-expanded
bookings now show the summary and timeline first and allow 1.2 seconds for
navigation before starting workflow reads. Manual expansion, Show booking
actions now and targeted receipt or cargo links bypass this delay. Pending
reads pause during navigation and resume on cancellation. Already started
work is unaffected. Session verification remains mandatory.

86 Angular tests and four headed Chrome journeys passed. Immediate trip
opening measured 2.40–2.45 seconds in the final local run, down from the
previous 22–24 seconds. The browser checks require zero background panel
reads before the trip opens and verify panel mounting on return. Set
TRIP_TIMING=1 for request timings. This does not measure late clicks after
workflow reads begin or production performance.

**Marketplace Phase 3.2 (20/12/2026).** Search by booking or load reference,
pickup or drop city, and material. The list returns 20 rows per page and
stores search and page in the URL. Direct links fetch only the exact booking.
Receipt review, delivery, claims, recovery and extra charges load on demand.
Receipt and claim deep links open their panels automatically.

Local checks passed for 20 Laravel tests (including 101 bookings), 83 Angular
tests and four Chrome journeys across runs. Immediate trip opening took
22–24 seconds locally without waiting for network idle. Shipper search,
no matches and clearing passed. Older commercial scenarios were adapted
for panel buttons but their write workflows were not rerun.

**Marketplace Phase 3.1 (20/12/2026).** Booking cards show the linked load
reference, route, material, weight, vehicle requirement and pickup date when
available. The API checks load ownership and fetches summaries in one batch.
The viewer side determines who posted the load even when both parties are
transporters. Trip details links use the participant's portal and booking UUID.
Local tests passed for 19 Laravel cases and 69 Angular cases.
All four headed Chrome journeys in e2e/booking-trip-navigation.spec.ts passed
on completed local fixtures after waiting for expanded booking requests to
settle. Each took 52–55 seconds including login and return to the same expanded
booking. Immediate navigation exceeded the initial 30-second check.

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

1. Booking and trip experience through Phase 3.3 verified locally.
2. Financial ledger through Phase 4.4 verified locally. Journal posting and
   live provider reconciliation remain separate work.
3. Available vehicles, business KYC signals and safety reporting implemented locally.
4. Phase 7.1 admin dashboard review queues verified locally on 22 December 2026.
   Authorized staff can open submitted and under-review safety cases separately
   and pending bank reviews for the latest account version per recipient.
   Checks passed in 25 Laravel tests, 32 Angular tests and one simulated Chrome journey.
5. Phase 7.2 customer management implemented locally on 22 December 2026.
   The read-only directory searches registered shipper names, emails and phones
   in pages of 20. Existing staff grants remain unchanged. See the backend plan
   for the separate customer access preview and activation procedure.
6. Phase 7.3 Transporter Management implemented locally on 22 December 2026.
   The read-only directory lists transporter accounts, registered vehicles and,
   for staff with booking access, in-transit provider bookings. Truck owners
   remain separate. No existing staff grants changed.
7. Phase 7.4 Driver Management verified locally on 22 December 2026.
   Registered accounts and fleet rosters have separate read-only views.
   The new driver grant remains opt-in for existing roles. Checks passed in
   28 Laravel tests, 36 Angular tests and one simulated Chrome journey.
8. Phase 7.5 Route Management verified locally on 22 December 2026.
   The persistent route catalogue supports search, filters, pagination,
   creation, editing, archiving and restoration. Existing grants, loads and
   bookings remain unchanged. Checks passed in 29 Laravel tests, 39 Angular
   tests and one simulated Chrome journey.
9. Phase 7.6 API Management verified locally on 23 December 2026.
   Staff can issue, rotate and revoke environment-specific credentials.
   Keys authorize the connection check only. No existing grants were changed.
   Checks passed in 30 Laravel tests, 42 Angular tests and one simulated
   Chrome journey covering issuance, rotation, revocation and staff access loss.
10. Phase 8.1 Vehicle Availability verified locally on 23 December 2026.
    Transporters and truck owners can mark their own unassigned vehicles
    available, under maintenance or offline. Taking a vehicle out of service
    withdraws live listings. Reactivation requires a new listing to advertise it.
    The final vehicle suite passed 13 Laravel tests, with 40 Angular tests and
    two simulated Chrome journeys also passing.
11. Phase 8.2 Driver Availability verified locally on 23 December 2026.
    Truck owners and transporters can mark unassigned drivers off duty and
    available again. Active bookings block changes. Accepted links remain
    recorded while linked access pauses. Checks passed in 28 Laravel tests,
    53 Angular tests and two simulated Chrome journeys.
12. Phase 8.3 Fleet Readiness and Document Expiry verified locally on 23 December 2026.
    Both provider portals show readiness, assignments, missing or blocked evidence
    and reviewed expiry dates. The 30-day warning includes documents valid today.
    Passed 24 Laravel tests, 42 Angular tests and two simulated browser journeys.
13. Phase 8.4 Fleet Document Renewal Reminders verified locally on 24 December 2026.
    The daily 09:00 IST Laravel task creates in-app reminders for reviewed
    vehicle and driver documents. Deployment requires the Laravel scheduler.
    The local dry run found zero reminders due. No live notifications were sent.
    Passed 27 Laravel tests, 45 Angular tests and two simulated Chrome journeys.
14. Phase 9.1 Notification Inbox Search and Filters verified locally on 24 December 2026.
    All and Unread support category and stored title/message search across pages.
    The bell count stays account-wide. The inbox returns to the last valid page
    after an acknowledgement removes the final result on a page.
    Passed 6 Laravel tests, 48 Angular tests and one simulated Chrome journey.
15. Phase 9.2 Notification Refresh and Read-State Synchronization verified
    locally on 24 December 2026. The inbox replaces pending reads after
    acknowledgement, and the bell ignores older unread counts. Same-browser
    tabs refresh after reads and clear stale content on sign-out.
    Passed 68 Angular tests and four simulated Chrome journeys.
16. Phase 10.1 Careers Publishing verified locally on 24 December 2026.
    The editor and public page now use server records. Existing browser
    samples were not imported. The public endpoint returned zero openings.
    Passed 31 Laravel tests, 35 Angular tests and a simulated Chrome journey.
   **Phase 10.2 CMS and Blog Publishing** (25 December 2026). Laravel now stores
   versioned CMS drafts and audits publishing, withdrawal and draft removal.
   Blog lists and links use published content in the selected language.
   Local and test migrations applied. No staff grants or sample imports.
   Passed 32 Laravel tests, 38 Angular tests and Angular template compilation.
   Chrome also verified draft privacy, publishing and withdrawal through a
   visitor's direct article link using simulated API responses.
   **Phase 10.3 Public Content Review** connected published customer stories
   and contact content in the selected language. Help searches report empty
   results and offer retry on failure. Published policies replace the built-in
   body. Angular compilation and 24 focused tests passed.
   **About page review** removed hard-coded company metrics and team profiles.
   Published English and Hindi profiles supply the story and search metadata.
   Angular compilation passed. Chrome verified publication and withdrawal
   with a simulated public feed on a fresh local build.
   All 13 public routes passed local Chrome smoke tests for direct entry,
   visible headings and navigation after fixes to policy table hydration and
   blog links without an article ID. Local production-build results appear below.

## Historical release checklist (17 December 2026)

Later Phase 7 and Phase 10 entries above supersede the Admin and CMS rows.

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

## Screen inventory (26 December 2026)

The [route snapshot](audit/progress-route-inventory-2026-12-26.json) covers backend-enabled
source selections. The 82.8% API connection rate measures route wiring only.
Shared components count once per route. Six wildcards and the Admin settings
placeholder are excluded. The planned Transporter customers link has no concrete route.

| Portal | Routes | API | Mixed | Prototype | Deferred prototype | Static |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Public | 13 | 12 | 0 | 0 | 0 | 1 |
| Auth | 9 | 6 | 2 | 1 | 0 | 0 |
| Admin | 39 | 32 | 0 | 1 | 6 | 0 |
| Shipper | 27 | 25 | 0 | 0 | 2 | 0 |
| Transporter | 35 | 31 | 0 | 0 | 4 | 0 |
| Truck owner | 31 | 27 | 0 | 0 | 4 | 0 |
| Driver | 10 | 9 | 0 | 0 | 1 | 0 |
| Company | 16 | 7 | 2 | 5 | 2 | 0 |
| Total | 180 | 149 | 4 | 7 | 19 | 1 |

- Verify direct URL access and sample data exposure for deferred financials,
  payments, invoices, devices and geofences. A planned menu label alone cannot enforce access.
- Review workspace selection, Admin companies and Company dashboard, trip list,
  trip detail, reports and documents. These seven routes select prototypes.
  The seven API-connected Company routes share screens and still need workspace authorization checks.
- Check mixed data sources in business registration, profile setup, Company staff and
  Company profile. A mock service import can represent a fallback. Verify runtime behavior.
- Public pricing is static content.

## Historical source inventory (16 December 2026)

The 16 December audit recorded **162 routed screen entries**: **113 classified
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
> BACKEND_DEVELOPMENT_PLAN.md. The production artifact passed local build
> and all 13 public-route checks with SSR enabled. Composer validation,
> production platform requirements and 15 restore SQL guard fixtures passed.
> Initial browser bundle measured 654.19 kB after optimization against a 1 MB error limit.
> Authenticated booking navigation passed in Chrome against the production
> artifact for the shipper, truck owner and both transporter roles. The test
> used existing synthetic accounts in the shared local database and allowed
> only login and reads. Booking lifecycle, recovery and marketplace workflows
> passed 47 Laravel tests with 489 assertions in transportseva_employee_test.
> Chrome passed e2e/isolated-booking.spec.ts against the local production build
> and transportseva_employee_test. Fresh shipper and truck-owner accounts logged
> in through the UI. Browser API calls posted a load, submitted and accepted a
> ₹19,000 quote and created an awaiting_tokens booking. Both portals displayed
> the matching booking and load. The follow-up Chrome run used the UI for
> every booking action. Zero budget disabled submission, ₹20,000 enabled it,
> and the carrier selected the fixture vehicle and quoted ₹19,000. The shipper
> cancelled and reopened the confirmation dialog before accepting. Both portals
> showed the booking. On 26 December 2026 the production-build Chrome journey
> passed both commercial approvals and mock token payments on the isolated
> database. The owner payment left the booking awaiting_tokens and the provider
> payment confirmed it. The isolated production-build Chrome run passed vehicle
> and driver assignment, carrier loading, shipper confirmation, blocked dispatch
> without LR, API-issued synthetic LR, fixture-approved compliance evidence,
> operator attestation, trip start and the shipper's In transit view. The run
> took 8 minutes. Laravel dispatch and allocation passed 34 tests, 324 assertions.
> On 26 December 2026 the isolated Chrome journey from posting through shipper
> POD approval passed in 3.9 minutes. Both portals showed Delivered. The test
> database recorded 10 received coils, delivered_clean, approved POD and a
> completed booking. All 47 Laravel delivery and consignment tests passed
> with 339 assertions. Final freight reconciliation passed in Chrome using
> synthetic gross freight and a reviewed test bank fixture. A ₹7,000 recipient
> confirmation left ₹12,000 outstanding. The second confirmation cleared the
> balance on both portals. Reports reserved amounts until confirmed. Laravel
> passed 88 payment, adjudication and correction tests with 1,097 assertions.
> On 26 December 2026 the isolated Chrome journey passed in 14.8 minutes.
> Both portals showed their own unissued fee statement and paid booking token
> after freight reconciliation. Laravel separately verified two fee collections,
> zero remaining fees, unchanged paid tokens and rejected completed-booking
> refunds. The focused suite passed 74 tests with 508 assertions.
> Cancellation and dispute decisions passed two Laravel tests (63 assertions).
> Authenticated checks covered pre-trip cancellation, in-transit continuation,
> repeat requests, authorization and blocked refunds. Two Chrome tests using
> simulated responses verified the paid status alongside Refund and Retain.
> On 26 December the isolated Chrome cancellation journey passed in 2.9 minutes.
> The shipper requested cancellation, the carrier saw the pending reason and the
> QA reviewer recorded cancellation, refund for the shipper, retain for the
> carrier and fee waiver. Both portals showed Cancelled and both tokens stayed
> paid without a refund ID. The browser used the test database's Admin role
> with default testing policy settings. Laravel tests cover enforced permissions.
> The in-transit dispute UI passed in Chrome with an isolated active booking.
> The shipper submitted a dispute, the carrier saw the reason, and the reviewer
> chose Continue. Both portals reopened the original trip with matching return
> links. Both tokens remained paid. The first navigation check exceeded 12s,
> then passed with the trip suite's 60s timeout. Pre-trip cancellation also passed.
> Next locally, investigate trip detail loading latency. Recheck on approved staging during deployment and rollback rehearsal. Keep live provider actions and journal posting off.
> When staging is available, validate the target and workers, then rehearse full recovery and rollback.
> Preserve existing work and main transportseva records.

Reference release tooling:
[staging and restore plan](deployment/STAGING_AND_RESTORE_PLAN.md).
