# Retained financial correction design

Status: direct-freight and compensation receipt-finding corrections are implemented
and locally verified on 09/12/2026. Extra-charge finding corrections and platform-fee
reversals also use the accepted two-admin policy. Cargo-award reversals remain next.
See BACKEND_DEVELOPMENT_PLAN.md and the dated execution reports.

A final disputed receipt finding may be corrected only through an additive,
audited maker/checker process. Preserve the original finding, transfer reference,
evidence and all previous correction decisions. Require independent authorized
staff, current credentials, a reason, private supporting evidence, and a source
version/fingerprint. A proposal alone must not change balances. Approval must
lock the booking, recheck authority, evidence integrity, current version and
all dependent balances, and commit the decision and notifications atomically.

The effective confirmed amount is the latest approved corrected amount, bounded
between zero and the original reported amount. Effective released amount is the
original amount minus effective confirmed amount. Apply the difference once to
the existing adjudication projection, unpaid freight, available reporting and
milestone calculations; preserve the distinction between admin findings and
recipient confirmations. Recompute the booking workflow projection under the
same lock. Never change original freight, fees, token state, or transfer records.

Fail closed when a linked correction or a later receipt could have consumed the
released capacity, or when adjusted confirmed amounts and existing reservations
or cargo offsets would exceed the freight or milestone basis. Timestamp ties
must be treated as ambiguous, not ordered by UUID. Previously completed dispatch
or delivery must not be silently undone if a corrected advance becomes deficient;
surface that historical exception for explicit operational review.

Acceptance must cover independent approval and denial, repeat/idempotent
requests, stale proposals, concurrent approvals and receipt reports, evidence
integrity, linked corrections, milestone and advance-before-dispatch effects,
cargo offsets, cancelled/completed bookings, visibility and private downloads,
and rollback on audit or notification failure. Verify backend, UI and browser
journeys before enabling the dedicated grant outside an isolated test scope.

Separate compensation uses carrier-to-owner reports against an approved award.
Approved deltas change compensation receipts only; later compensation reports or
linked corrected-transfer lineages block further implicit changes. Original
awards and findings remain immutable. Exact claim/report navigation and private
evidence are covered in the 09/12 compensation execution report.
