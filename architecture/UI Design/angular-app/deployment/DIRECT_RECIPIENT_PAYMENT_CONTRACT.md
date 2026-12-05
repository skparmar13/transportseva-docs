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
  receipt disputes need a separate adjudication workflow. Do not work around
  either boundary by editing retained records or reusing transfer references.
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
