# Direct recipient payments — 22/11/2026

Implemented locally: versioned recipient bank capture, documented manual admin
review, private booking instructions, external-transfer reporting and recipient
confirmation/dispute. This records evidence supplied by the booking parties;
it does not move money or independently verify a bank account.

The owner approved these rules:

| Obligation | Payee / treatment |
| --- | --- |
| Full agreed freight | Shipper pays the canonical booking provider directly |
| Shipper platform fee | Shipper separately owes TransportSeva |
| Provider platform fee | Provider separately owes TransportSeva |
| Booking security tokens | Separate obligations; completion does not imply refund |

For ₹17,000 freight and ₹1,003 fee on each side, the recipient receives ₹17,000
in freight. The shipper separately owes ₹1,003 and the provider separately owes
₹1,003. The old calculated ₹15,997 provider net is not the direct-transfer target.
A freight receipt does not mark TransportSeva's ₹2,006 fees collected.

## Screens and authorization

1. An onboarded Truck Owner or Transporter opens their dashboard **Profile /
   Business Settings → Recipient bank account**. Enter holder, account twice,
   IFSC, bank name, consent and current login password. Account numbers remain
   strings, including leading zeroes. Saving creates a new `pending` version.
2. An explicitly authorized Super Admin opens **Recipient Bank Reviews**.
   A manual approval/rejection requires current password, review method,
   documented evidence/case reference and note. The result is
   `manually_reviewed`, never independently bank-verified. Evidence references
   are retained encrypted and available to authorized reviewers.
3. Only actual booking parties can use **Bookings → Direct freight payments**.
   Pending/rejected details are not shared as payment instructions. Following
   manual review, the payer acknowledges the current bank version with their
   password. A separate password-protected reveal shows the full account for
   60 seconds. Reveals are audited; admin reveal reasons are encrypted.
4. The shipper transfers through their own bank service, then reports amount,
   date, reference/UTR and loading/mid-trip/final stage. The recipient confirms
   actual receipt or disputes it with a reason.

The provider is `provider_uuid`, including Transporter-to-Transporter bookings.
An assigned driver's personal bank fields never become freight instructions.
Unrelated applicants, staff and public/generic booking APIs cannot read bank
instructions or the direct-payment ledger. The dedicated bank-review capability
does not grant access to the parties' receipt ledger.

## Balance and workflow rules

```text
Confirmed received = recipient-confirmed receipts + admin-verified receipt amounts
Confirmed unpaid = gross freight − confirmed received − approved cargo offsets
Available for another report = confirmed unpaid − pending reports − unresolved disputed reservations
```

Amounts awaiting confirmation or unresolved disputes remain reserved. Recipient
confirmation and independent admin findings record separate kinds of receipt
evidence. Explicitly approved cargo offsets reduce
the unpaid obligation separately and never become receipt amounts. Partial reports are allowed; duplicate
references/request keys, conflicting retries and excess amounts are rejected.
Booking row locks serialize report decisions; database unique constraints
protect reference/request identities. This is not proof of bank settlement.

Loading advance requires shipper-confirmed loading, capped at 40% of freight.
Mid-trip receipts require an in-progress trip and saved milestone, with that
milestone's cap. Final receipts require delivery and approved POD. Both security
tokens must be paid; after delivery, recorded refunds do not invalidate receipt
history. Cancelled/disputed bookings lock receipt actions.

Bank changes create a new pending version and invalidate use of old instructions
for new reports/reveals. Following review, the payer must acknowledge the new
version. Prior receipts retain the original bank-version reference. Ledger totals
cover all records; the receipt list is paginated at 20 per page.

Legacy `released_milestones`, `final_payment` and settlement flags are not imported
as recipient-confirmed receipts. Historical flags remain in storage and are
labelled separately. Under the gross policy, legacy release/final-payment writes
are rejected so they cannot bypass the new review/receipt checks. Operational
booking status, allocation release, POD, commission and token records are not
silently rewritten by receipt confirmation.

Submission, review, acknowledgement, report and receipt decision generate private
bell notifications with relevant routes, without bank numbers or UTRs.

## Storage and activation

Four additive tables: `recipient_bank_accounts`, `booking_bank_instructions`,
`direct_payment_receipts`, `recipient_payment_events`. Sensitive bank attributes,
review evidence/notes, transfer references, decision notes and admin reveal
reasons are encrypted using the application's encryption key. Keep that key in
the deployment's protected recovery material. Default responses are masked and
private/no-store; full details are never put in localStorage or notification data.

Only local `.env` is set to `TS_DIRECT_FREIGHT_ALLOCATION=gross`. Other deployments
default to `unconfigured`, requiring explicit activation. The local-only
`recipient-bank:prepare-access` command requires an existing mapped Super Admin
and verified database backup. It adds only `recipient.bank.review`; existing staff
memberships and other grants remain unchanged. Production deployment requires
reviewed migration/configuration and explicit grants; do not copy QA bank records.

## Remaining boundaries

### Cargo financial resolution — 03/12/2026

The booking now supports financial claims linked to acknowledged damage/shortage
or an admin-confirmed post-delivery exception. The owner requests an exact amount
and settlement method with private evidence; the carrier accepts or disputes it.
An independent authorised admin reviews the case and records an immutable
outcome. Claims may be withdrawn or corrected through linked new records.

Separate compensation awards do not reduce freight and remain unpaid until
separate settlement receipt evidence is recorded through the workflow below. A freight offset requires
the exact amount requested by the owner and explicitly accepted by the carrier,
a completed exceptional delivery, and admin approval. It is capped by the
unreserved unpaid freight after prior receipts and offsets. Original gross
freight, party fees, POD quantities and receipts remain unchanged. A disputed or
changed offset cannot be forced through; it needs rejection and a linked revised
claim. Admin can reject an unanswered claim without inventing carrier consent.

Pending cargo financial claims hold direct-payment actions. Resolving an
operational delivery review does not silently clear an unresolved financial
claim. The lifecycle distinguishes actual confirmed receipts from a balance
satisfied with an approved adjustment. Financial decisions are not tax credit
notes, bank transfers, insurance payouts or proof of legal liability.

The dedicated `marketplace.cargo.resolve` capability requires existing
independent dispute-review scope. It was granted to the existing local mapped
Super Admin only; generic Finance screens and deployment enforcement defaults
were not enabled. Other deployments need reviewed migration/configuration and
explicit grants. No original marketplace user, bank version or staff membership
was changed. See the [03/12 execution report](../e2e/CARGO_FINANCIAL_CLAIMS_RUN_2026-12-03.json).

### Outstanding integrations and administration

- Manual review needs genuine supporting evidence for genuine accounts. The
  retained QA account and review evidence are explicitly synthetic.
- Freight reports are party attestations; they do not establish receipt of
  platform fees or execution of token refunds.
- Final receipt findings have no reversal workflow in this feature. Extra-charge
  disputes use the dedicated adjudication workflow documented below. Do not
  simulate reversals by editing retained records or reusing transfer references.
- There is no automatic payout or bank-verification integration in this feature.
  Platform-fee evidence and reconciliation use the separate workflow below;
  recording a fee receipt does not execute or independently verify a transfer.

### Disputed direct-freight receipt adjudication — 04/12/2026

The dedicated **Disputed Receipt Reviews** queue opens the exact booking and
receipt, including cases without a separate general booking dispute. Actual
payers and recipients may append relevant redacted PDF/JPG/PNG evidence. An
independent reviewer needs `marketplace.receipts.resolve`, existing booking and
dispute-review authority, current password, supporting evidence, a documented
finding and an attestation that both parties were contacted.

The reviewer records received in full, partly received, or not received. A
separate immutable decision records the received and released amounts; original
receipt amount, reference, dispute and party evidence remain intact. Admin
verified amounts reduce unpaid freight but never appear as recipient
confirmations. Unreceived amounts release their reservation, without implying a
refund. The original transfer reference remains unavailable for reuse across
freight and extra charges. Linked corrected reports require a fresh reference,
current reviewed bank instructions, available balance and restored milestone
capacity. Corrections cannot consume the released amount twice.

Adjudicated loading advances count towards an agreed advance-before-dispatch
condition; unresolved or partially verified insufficient advances still block
departure. Booking row locks, request identities, evidence fingerprints and
file hashes protect decisions. Stale evidence requires refresh and a fresh
review. Findings can record historical facts during cancellation or cargo holds
without removing those holds or releasing operational actions.

Private evidence downloads and reference reveals require the same case scope.
References are masked by default; password-and-reason reveals expire after 60
seconds and are cleared on navigation/action. Bell links target the exact
booking and receipt and contain no full reference or account number.

Three additive tables retain evidence, resolutions and correction links:
`direct_receipt_evidence`, `direct_receipt_resolutions`, and
`direct_receipt_corrections`. Notes, source snapshots and review references are
encrypted; proof files remain private. The permission was activated only for the
existing local mapped Super Admin. Staff memberships, generic Finance access
and other-deployment enforcement defaults are unchanged. Manual findings do not
independently verify bank settlement or execute transfers/refunds. See the
[04/12 receipt-review report](../e2e/RECEIPT_ADJUDICATION_RUN_2026-12-04.json).

### Separate platform-fee billing and reconciliation — 05/12/2026

The owner approved non-tax statements and manual reconciliation now, with
statutory tax invoices disabled until the legal billing identity and tax
treatment are approved. The existing immutable booking fee is retained as the
statement basis; this feature does not recalculate tax, infer GST collected, or
issue a statutory invoice/credit note. Downloadable statement and adjustment
documents are explicitly non-tax HTML records.

Shipper, Transporter and Truck Owner **Platform fees** screens replace sample
payment figures with actual user-scoped records. Each booking side has its own
statement and billed party. A booking owner cannot access the carrier's fee
proof, and the carrier cannot access the owner's fee proof. The independent
local Super Admin uses **Platform Fee Reconciliation**, protected by the
dedicated `marketplace.fees.reconcile` capability. Generic Finance access and
other-deployment staff enforcement remain unchanged.

Statement creation is explicit and idempotent per booking/side after any
required commercial agreement. It preserves the fee snapshot, billed identity,
booking reference, currency and commission-policy version. Null/unknown fees
require review; a genuine zero fee remains zero. Booking cancellation or an
earlier commission-waiver decision does not itself create a fee credit.

The billed party reports a transfer already made to TransportSeva with date,
fresh reference, signed declaration and relevant redacted PDF/JPG/PNG proof.
The platform does not supply invented collection-bank instructions. Carrier
bank instructions remain exclusively for freight. Reported fee amounts are
reserved, not collected. An independent reviewer needs current password,
supporting platform collection evidence, review method/reference and an
attestation before confirming full, partial or no receipt. The original report
and proof stay retained. Only confirmed amounts count as fee collection.

Non-tax credits reduce only unpaid fees not already reserved by pending
reports. Credit reversals and collection reversals are exact, once-only linked
entries with separate evidence and reasons. They preserve original statements,
reports and decisions, and never imply a refund. Fresh corrected reports may
link a previously reconciled report's unreceived portion. References stay
quarantined across freight, extra charges and fees even after rejection or
reversal.

From 07/12, new credit/collection reversals require the two-admin request and
approval workflow documented below. The earlier direct adjustment endpoint
accepts new credits only; it rejects direct reversals. Historical reversal
entries remain unchanged and are not retroactively labelled as dual-approved.

```text
Net credit = credits − credit reversals
Verified fee collection = confirmed fee receipts − collection reversals
Unreconciled fee balance = original fee − net credit − verified collection
Available for another report/credit = unreconciled balance − pending reports
```

Booking row locks, unique identities, immutable financial records, stale-balance
fingerprints, evidence hashes and atomic notifications protect this workflow.
Private downloads are scoped to the billed party and independent reviewer.
Transfer references are encrypted, masked by default and only revealed to a
password-reauthenticated reviewer with a documented reason for 60 seconds.
Bell notifications open the exact fee statement and contain no full reference,
account number or private file path. Fee evidence never creates freight
receipts, token payments/refunds or automatic bank transactions. See the
[05/12 platform-fee execution report](../e2e/PLATFORM_FEE_BILLING_RUN_2026-12-05.json).

### Separate compensation settlement evidence — 05/12/2026

**Compensation settlements** records payments from the canonical booked carrier
to the booking owner against an approved separate-compensation award. It cannot
convert an agreed freight offset into cash compensation or turn an unanswered,
rejected or withdrawn claim into a payment obligation. Award, transfer report,
recipient confirmation and admin receipt finding remain separate records.

The carrier reports amount, date, fresh transfer reference, relevant private
redacted proof and a signed declaration. Independently agreed recipient
instructions are required outside this evidence workflow; carrier freight-bank
instructions point in the opposite direction and are never reused as
compensation instructions. This feature records transfers already reported by
parties and never initiates a payment or verifies a bank/provider settlement.

Only the booking owner can confirm receipt or dispute it, with current password,
supporting proof and a declaration. Partial settlements use separate reports.
An unanswered or disputed report reserves its amount and does not count as
received. A disputed report requires independent admin adjudication with
password, both-party review attestation, supporting evidence, method and case
reference. Full/partial/no-receipt findings retain the original report and
recipient dispute, count only the reviewed received portion, and release only
the unreceived reservation. A released amount does not imply a refund.

```text
Compensation received = recipient-confirmed compensation + admin-verified compensation
Outstanding compensation = original approved award − compensation received
Available for another report = outstanding compensation − pending/disputed reservations
```

Fresh corrected reports may link a finally reviewed report's unreceived amount.
Each parent has a once-consumed correction capacity; references remain reserved
across compensation, freight, extra charges and platform fees. Stale award or
receipt identities, changed proof, excess amounts, conflicting retries, foreign
parties, self-confirmation and ungranted staff actions are rejected. Root booking
locks, immutable settlement records and atomic notifications retain evidence
and prevent partial financial writes.

The award immediately appears as unpaid compensation in booking status. Later
receipt evidence updates compensation totals without reducing freight, collecting
platform fees, changing cargo quantities or refunding tokens. Historical facts
can be recorded without removing unrelated cancellation/cargo/dispute holds.

Private receipt history is paginated. Transfer references are encrypted and
masked by default; a scoped reviewer may reveal a reference for 60 seconds after
password reauthentication and a documented reason. Proof downloads are scoped
to the actual booking parties and independent reviewer, hash checked, no-store
and served with nosniff. Bell links open the exact booking and compensation
claim without disclosing full references, account numbers or private paths.

Four additive tables retain reports, recipient responses, independent findings
and encrypted reveal/audit reasons: `compensation_reports`,
`compensation_responses`, `compensation_reviews`, `compensation_events`.
The dedicated `marketplace.compensation.resolve` capability additionally requires
existing cargo/dispute/book-review authority and was activated only for the
existing mapped local Super Admin. Generic Finance access, staff memberships
and other-deployment enforcement remain unchanged.

Award reversal and final compensation-receipt reversal are separate future
workflows; neither can be simulated by editing retained records or recycling
references. Statutory invoices/credit notes, automated compensation payments,
refunds and independent bank verification are outside this feature. See the
[05/12 compensation execution report](../e2e/COMPENSATION_SETTLEMENT_RUN_2026-12-05.json).

### Disputed extra-charge receipt adjudication — 06/12/2026

**Extra-charge receipt reviews** retains the approved charge, original transfer
and recipient dispute. Actual booking parties may append private redacted
PDF/JPG/PNG evidence. An independent authorised admin records full, partial or
no receipt after contacting both parties, checking the approved-charge proof
and transfer evidence, entering a case/method reference and reauthenticating
with the current password. Charge approval is never replaced by a receipt
finding, and an admin finding never rewrites the original recipient position.

The received portion is labelled admin-verified separately from actual
recipient confirmations. Only the unreceived portion releases its reservation;
release is not a refund. Each charge and the booking's extra-charge totals use
the same effective balances:

```text
Confirmed extra charge = recipient-confirmed charge receipts + admin-verified amounts
Unpaid extra charge = original approved charge − confirmed extra charge
Available for another report = unpaid extra charge − unresolved pending/disputed reports
```

A linked corrected transfer must concern the same booking and approved charge,
use an unused reference and fit the parent's unused released amount as well as
the charge's available balance. Its request identity binds the original receipt.
The recipient confirms the new report through normal booking receipts. Current
manually reviewed bank instructions must still be acknowledged; bank rotation,
booking cancellation and operational/cargo/dispute holds still block new reports.
Historical disputed facts may be reviewed without lifting those holds.

The standalone paginated queue opens the exact booking and extra-charge receipt,
including cases without a generic booking dispute. It requires the dedicated
`marketplace.extra_receipts.resolve` capability plus existing independent booking
and dispute-review authority. The existing local Super Admin received that narrow
grant; generic Finance access, staff memberships and other deployments' defaults
remain unchanged. Actual parties see only their cases. Admin detail responses
omit bank instructions and mask transfer references; password-and-reason reveals
expire after 60 seconds and clear on navigation/actions.

Booking row locks, request identities, unique final findings, immutable records,
charge/receipt/evidence fingerprints, hash-checked private downloads and atomic
notifications protect review writes. New proof invalidates a stale review form.
Approved-charge and party evidence remain available through scoped downloads;
party history is paginated. Bell links target the exact extra-charge receipt.

Three additive tables retain party evidence, final findings and linked corrected
reports: `extra_receipt_evidence`, `extra_receipt_reviews`,
`extra_receipt_corrections`. Notes, review references, summaries and original
source snapshots are encrypted. Original references remain permanently reserved
across freight, extra charges, platform fees and compensation reports.

Freight, platform fees, compensation awards, approved extra-charge amounts and
booking tokens remain distinct. The original adjudication feature does not
reverse a final finding. The retained two-admin correction follow-on below
addresses extra-charge findings only. Statutory tax documents, automatic
transfers/refunds and independent bank verification remain outside this feature.
See the [06/12 execution report](../e2e/EXTRA_RECEIPT_REVIEW_RUN_2026-12-06.json).

### Two-admin extra-charge finding corrections — 06/12/2026

The owner approved two rules: a different authorised administrator must approve
a requested final-decision correction, and dependent reports/corrections block
the change for manual reconciliation. This first implementation applies those
rules to **extra-charge receipt findings**. It does not retrofit freight,
compensation, cargo-award or existing platform-fee reversal endpoints.

An independent administrator with both the existing extra-receipt review grants
and `marketplace.extra_receipts.correct` proposes an exact changed received
amount, from zero through the original report amount. The administrator supplies
a reason, both-party contact/case reference, declaration, private redacted proof
and current password. One request can be pending per receipt. A pending request
does not change balances or freeze payment reporting.

A different currently authorised administrator approves or rejects the exact
proposal with their own evidence, explanation, declaration and password. The
requester can withdraw it, but cannot approve or reject it. Approval rechecks
both administrators' current authority, source version/fingerprint, retained
proof hashes and dependent payments under the booking lock. No alternate amount
can be submitted through approval. Rejection and withdrawal retain history and
leave balances unchanged. Identical request retries are idempotent; altered
retries conflict.

Every decision and proposal is append-only. The original approved charge,
transfer, recipient dispute and original finding remain unchanged. Approved
corrections replace the effective received amount in version order; they are not
additional receipts. The booking totals, charge totals, queue label and released
correction capacity use the same effective result. Both the original finding and
the approved correction history remain visible to the actual parties and scoped
reviewers. Encrypted notes/references, private hash-checked downloads, transaction
rollback/file cleanup, request keys and exact receipt notifications apply.

Approval and new proposals are blocked if the source has any linked child
correction, or another report for the same charge recorded on/after the original
finding. Timestamp ties are treated conservatively as dependencies. Changed
earlier charge reports also invalidate a pending request's fingerprint, and
projected totals must still fit the approved charge. Later reports may be added
while a proposal is pending; they make approval fail rather than being silently
overwritten. A blocked proposal can still be rejected or withdrawn with intact
evidence. This release has no override or automatic reconciliation/refund path;
retained dependent records cannot simply be deleted to make a correction pass.

Historical corrections may be recorded while a booking is cancelled or on hold,
but they never clear those holds, modify trip progress, change freight/fees/tokens
or execute money. Any newly reported transfer still needs the normal current
reviewed bank instructions, eligibility, fresh reference and recipient decision.
Original references remain permanently quarantined.

Two additive tables retain requests and decisions:
`extra_finding_correction_requests` and `extra_finding_correction_decisions`.
Unique proposal decisions and approved source versions prevent duplicate effects.
The dedicated capability was activated locally for the existing Super Admin
role. With explicit owner approval, one clearly labelled second QA Super Admin
was created locally; existing users, passwords and role memberships were retained.

The platform-fee reversal upgrade is documented below. Remaining correction
rollout: freight receipt findings, compensation findings and cargo-award changes
with their own downstream dependencies. None is enabled by this extra-charge
feature. See the
[correction execution report](../e2e/EXTRA_FINDING_CORRECTIONS_RUN_2026-12-06.json).

### Two-admin platform-fee reversals — 07/12/2026

New **credit reversals** and **recorded-collection reversals** require a retained
request followed by a different independent authorised administrator's approval.
Both administrators need `marketplace.fees.reconcile` and the dedicated
`marketplace.fees.reverse` capability, and neither may be a party to the booking.
The approved local QA reviewers were reused; no users, passwords or memberships
were added or changed by this feature. Other deployments need reviewed grants
for two eligible people before using this workflow.

The requester chooses an exact positive original fee credit or collection
finding from the same billed statement. The server derives the reversal amount;
there is no editable amount, alternative source or approval override. The
requester supplies a reason, documented both-party contact/case reference,
declaration, redacted private PDF/JPG/PNG evidence and current password. Only
one request can be pending per statement, and pending requests do not change
balances or freeze normal fee reporting/reconciliation.

A different currently authorised admin approves or rejects the immutable
proposal with their own proof, explanation, reference, declaration and password.
Only the requesting admin may withdraw it. Rejection and withdrawal retain the
request and leave all fee balances unchanged. Approval rechecks both admins'
current authority, exact source identity/amount, retained proof integrity,
statement fingerprint, available accounting state and dependencies while
holding the booking and statement locks.

Later fee reports or adjustments for that statement block a new reversal request
or its approval. A corrected child of a collection report also blocks reversal.
Timestamp ties are treated conservatively as dependencies. Any other changed
fee evidence/balance invalidates a pending fingerprint. A blocked request can
still be rejected or withdrawn; there is no delete, bypass or automatic
reconciliation/refund action. Dependent records require separately reviewed
manual reconciliation.

Only successful second-admin approval appends the exact existing
`credit_reversal` or `collection_reversal` adjustment. The original statement,
report, finding and credit remain unchanged. The linked decision identifies the
requester, approver and posted adjustment, with retained before/after ledger
snapshots. Unique request keys, terminal proposal decisions and approved-source
identities prevent duplicate effects. Source, request, decision and posted
adjustment evidence are private and hash checked. Sensitive notes, references
and snapshots are encrypted. Failed transactions remove only newly uploaded
files and roll back the reversal, decision, events and notifications together.

Both the existing fee-review filter and the billed party's fee list show pending
reversals without labelling them as collected money. History and source choices
are paginated. Bell links identify the exact fee statement and reversal request;
only the billed party and eligible independent reviewers receive them. The
other booking party cannot read that billed statement or its reversal proof.
The original fee, net credits, net collection and unpaid balance remain visible.

The two additive tables are `platform_fee_reversal_requests` and
`platform_fee_reversal_decisions`. Earlier single-admin reversal adjustments
remain in their original history. New direct reversal calls to the old adjustment
endpoint are blocked, including attempts to skip the new capability/approval.
New fee credits and original collection reconciliation retain their existing
authorisation rules; this change upgrades reversals specifically.

No approval sends money, refunds a payment, releases an original transfer
reference, changes freight or tokens, lifts a booking hold or issues a statutory
tax document. Fresh reports still need new permanently reserved references and
normal reconciliation. See the
[07/12 execution report](../e2e/PLATFORM_FEE_REVERSALS_RUN_2026-12-07.json).

## Freight receipt-finding corrections

Final direct-freight findings now have append-only correction requests and
independent decisions in `freight_finding_correction_requests` and
`freight_finding_correction_decisions`. The original transfer report, recipient
dispute, original admin resolution and proofs remain unchanged. The current
verified/released amounts include only approved correction deltas. Original
received amounts remain visible beside the effective finding in receipt history.

An eligible independent reviewer needs `marketplace.receipts.correct` as well
as the existing receipt-review authorities. This grant is activated only on the
existing local QA Super Admin role; deployment grants remain a separate review.
The requester supplies the exact new received amount, redacted proof, reason,
documented both-party contact declaration and case reference, and their current
password. A different currently authorised admin approves or rejects with their
own evidence and password. Only the requester can withdraw. Neither a pending
proposal nor a rejection/withdrawal changes money or holds departure.

Loading completion/confirmation precedes advance reporting, so it alone does
not prevent correcting an advance finding. Approved changes affect the overall
freight ledger, the advance/mid-trip capacity and the accepted advance-before-
dispatch check consistently. Insufficient effective advance prevents departure.
After departure or a retained dispatch snapshot, an advance finding cannot be
changed implicitly. Trip completion after a finding, later freight reports,
incoming/outgoing corrected-transfer links, later saved milestones, awarded
freight offsets or legacy settled records block changes for manual
reconciliation. Timestamp ties are treated conservatively. Missing/reduced
milestones, over-reserved freight, revoked maker authority, changed proofs or a
stale financial/workflow fingerprint also prevent approval. Blocked/stale
requests can still be rejected or withdrawn with intact evidence.

The ledger treats a correction as replacement of the effective finding, never
an additional full receipt. Released reservation permits only a capped linked
fresh transfer through the normal reporting and recipient-confirmation flow;
the original reference remains permanently reserved. All mutations take the
booking lock. Request identities and unique final decisions prevent duplicate
effects. Proof integrity, encrypted notes/references/before-state snapshots,
private downloads and atomic event/notification rollback retain the audit trail.

The existing disputed-receipt queue includes a “Corrections awaiting second
admin” filter. Both booking parties can read their correction history; only
eligible independent admins can change it. Bell notifications identify the exact
booking and receipt, preserving normal role-scoped navigation. No correction
moves money, refunds a transfer, changes agreed freight or platform fees, adjusts
tokens, reopens delivery or removes an independent booking hold.

Local execution evidence: [09/12 freight finding-correction report](../e2e/FREIGHT_FINDING_CORRECTIONS_RUN_2026-12-09.json).

## Compensation receipt-finding corrections

Compensation remains a separate carrier-to-booking-owner obligation against an
approved `separate_compensation` award. Corrections never turn compensation into
freight received, an offset, fee collection, token release or an actual refund.

An existing final compensation receipt review can be corrected through the
append-only `comp_finding_correction_requests` and
`comp_finding_correction_decisions` tables. Both the original carrier report and
booking-owner dispute remain unchanged, along with the original award, admin
finding and evidence. Effective confirmed compensation includes approved deltas
only; the current finding and original received amount remain separately visible.

The requester needs `marketplace.compensation.correct` plus the existing
independent compensation, cargo, dispute and booking-review authorities. The
same currently authorised administrator cannot approve or reject their own
request. Only the maker can withdraw it. Both stages require a current password,
redacted proof, reason, case reference and a documented both-party contact
declaration. Pending, rejected and withdrawn requests have no balance effect.
Activation of the new grant is local only on the existing QA Super Admin role.

Approval takes the booking lock and rechecks the original award identity, source
finding, version/fingerprint, maker authority, claim/delivery/transfer proof
hashes and unreserved award capacity. An amount must differ from the effective
finding, remain between zero and the original report, and fit the award after
existing receipts and reservations. Later compensation reports, timestamp ties
and either side of a linked corrected-report lineage block changes for manual
reconciliation. Changed award identities fail closed. Unrelated freight or trip
changes do not alter a separate compensation finding or undo operational holds.

Released reservation supports only a capped fresh report through the normal
carrier-report and booking-owner-confirmation process. Original references stay
reserved. Request keys, terminal decisions and approved-source uniqueness avoid
double effects. Proofs stay private; sensitive notes, case references and
financial/source snapshots are encrypted. Failed transactions remove only their
new file and roll back the decision, workflow projection, audit and bell events.

The compensation award list has a pending-correction filter. Notifications carry
the exact booking, claim and report identity, with role-scoped navigation and
server-filtered history. Invalid report links are rejected before private reads.

Admin Bookings now avoids loading operational evidence panels when the existing
staff policy requires a recorded booking dispute or evidence permission. It
explains that boundary and leaves independent financial receipt review available.
This is a UI access fix; backend permissions and dispute requirements are retained.

Local execution evidence: [09/12 compensation finding-correction report](../e2e/COMPENSATION_FINDING_CORRECTIONS_RUN_2026-12-09.json).

## Cargo-award reversals

An approved cargo award can be reversed in full through retained requests and
independent decisions in `cargo_award_reversal_requests` and
`cargo_award_reversal_decisions`. Original claims, carrier positions, award
decisions, cargo quantities and evidence are unchanged. The original claim stays
locked; a reversal changes its effective financial amount to zero. It does not
reopen its delivery source for a replacement claim or reactivate a prior award.

The maker needs `marketplace.cargo.reverse`, cargo/dispute/booking review and
POD-evidence access, and must be independent of both booking parties. A different
currently authorised admin approves or rejects with their own proof and current
password. Only the maker can withdraw. Both stages require redacted evidence,
a reason, case reference and a documented both-party contact declaration.
Pending, rejected and withdrawn requests change neither balances nor holds.
The new grant is activated only on the existing local QA Super Admin role.

For `freight_offset`, approval removes the exact existing offset and restores
that amount to unpaid, reportable freight. Existing receipts remain intact.
Later freight reports/findings, settled legacy freight, later cargo financial
records or a delivery-review version different from the award's retained
version block reversal for manual reconciliation. Financial timestamp ties are
treated conservatively. The explicit retained delivery version distinguishes
the original supporting review from a later changed review.

For `separate_compensation`, an unpaid award becomes a reversed obligation with
zero currently payable compensation. It is labelled reversed rather than paid.
Any compensation report against that award blocks reversal, including an
unconfirmed report made while the reversal is pending. Confirmed receipts and
receipt-finding corrections are never silently unwound. Unrelated freight
receipts do not change that separate obligation. New compensation reports after
an approved reversal are rejected without reserving a new transfer reference.

Approval takes the booking lock and rechecks source identity/fingerprint,
dependencies, current maker authority, claim/delivery/request proof integrity
and the resulting ledger. Only then does it append the decision and recompute
the cargo and compensation projections. Unique request identities, one terminal
decision per proposal and one approved reversal per original award prevent
duplicate effects. Reversal notes, references and source/financial snapshots
are encrypted; downloads are private and hash checked. An event/notification
failure rolls back the decision/projections and removes only its newly uploaded
file. Original evidence stays retained.

The private admin reversal queue supports pending/resolved status, real paging
and booking search. Queue and bell links identify the exact booking, cargo claim
and reversal request, including historical requests beyond the first page.
Parties can read their own retained history, but cannot request or decide a
reversal. Original award amounts and current effects remain separately labelled
on the cargo and compensation screens.

No reversal transfers money, refunds a receipt, changes freight/fees/tokens,
alters POD quantities, clears an independent hold or issues a tax document.
Linked replacement claims now use the explicit controlled workflow below; a reversal
still does not implicitly create a new award or reopen an occupied source.

Local execution evidence: [14/12 cargo-award reversal report](../e2e/CARGO_AWARD_REVERSALS_RUN_2026-12-14.json).

## Explicit cargo replacement claims after reversal

The booking owner can create a new linked claim after an approved two-admin
reversal. The original claim, carrier response, award and reversal remain
immutable. The source remains occupied for ordinary submissions. Replacement
requires the latest predecessor UUID, exact approved reversal decision UUID,
current source/financial fingerprint, new evidence and loss estimate, and an
explicit acknowledgment that the original award is not being reinstated.

The replacement starts submitted with no inherited carrier consent or award.
The booked carrier records a fresh position. An offset requires explicit consent
to the exact new amount; a disputed amount cannot be offset. A current independent
admin with cargo-reversal review authority reviews the new claim, retained
history and fresh fingerprint before approving. Existing amount, unpaid-capacity,
operational hold and exceptional-POD checks still apply. A changed settlement
mode does not bypass dependencies of the original offset. Delivery-review changes,
original compensation reports and later relevant financial records fail closed
for manual reconciliation. Rejecting or withdrawing applies no award.

The booking lock serializes submissions and decisions. Idempotent retries return
the recorded child; a new request cannot fork an active/awarded source or skip a
later child. A rejected/withdrawn child needs an explicitly linked correction with
the same retained original reversal lineage and a fresh fingerprint. Notifications
open the exact child claim; its history link opens the original award/reversal.
Private proof is scoped and hash checked. A notification failure rolls back the
child, financial projection and newly uploaded file, preserving original records.

Only an approved new offset reduces unpaid freight. Separate compensation creates
a new unpaid obligation; the original remains reversed. Freight, fees, tokens,
delivery quantities and actual transfer/receipt records are not silently changed.

Local execution: [14/12 replacement-claim report](../e2e/CARGO_REPLACEMENT_CLAIMS_RUN_2026-12-14.json).
