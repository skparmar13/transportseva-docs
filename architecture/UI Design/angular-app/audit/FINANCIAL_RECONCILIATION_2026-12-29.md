# Financial reconciliation and journal posting gaps

29 December 2026 · Local synthetic QA · INR

**The six completed bookings reconcile to ₹19,000 outstanding freight.**
Five are fully confirmed. The sixth is the [driver acceptance](DRIVER_ACCEPTANCE_2026-12-29.md)
booking, which ended after delivery approval and revocation, before receipt
reporting. Its ₹19,000 balance is expected. Keep it as an unpaid test case.
There is no evidence here of missing customer money.

## Snapshot and cross-check

The [read-only SQL](../deployment/reconcile-browser-qa.sql) ran on
`ts_release_browser_20261227_test`. It groups receipts and tokens separately
before joining them to bookings. A second read-only transaction used Laravel's
`RecipientPaymentService::ledger` with the stored allocation or gross QA
default. Both methods agreed on the completed freight totals.

| Completed bookings only | Result | Interpretation |
| --- | ---: | --- |
| Agreed gross freight | ₹1,14,000 | 6 × ₹19,000 under accepted direct-gross terms |
| Confirmed direct receipts | ₹95,000 | 10 receipts across 5 bookings |
| Reported or disputed reservations | ₹0 | No amount waiting for confirmation |
| Effective freight offsets | ₹0 | No approved cargo deductions |
| Unpaid and available to report | ₹19,000 | 1 booking, no receipt |
| Poster fee amounts | ₹6,726 | 6 × ₹1,121 |
| Carrier fee amounts | ₹6,726 | 6 × ₹1,121 |
| Fee statements issued | 0 | ₹13,452 recorded in booking terms. No statement collection established |
| Paid mock security tokens | ₹12,000 | 12 orders. Kept separate from freight and fees |

Across all 15 bookings, 26 paid mock token orders total ₹26,000, including
₹4,000 on two cancellations. The [Finance review](FINANCE_TOKEN_REVIEW_2026-12-28.md)
found two refund and two retention decisions on those cancellations. A decision
does not prove a transfer. Two bookings awaiting tokens, one confirmed, three
in transit, two cancelled and one disputed were excluded from completed freight.
Two active bookings with agreed gross terms have ₹38,000 of contract value.
This audit does not assume it is already due. Seven fixtures have no accepted
terms, including partial test runs and deliberately seeded disputes.

No receipt or token exceptions were reported by the QA checks. The snapshot
had no extra charges, fee adjustments, claims, compensation reports, receipt
reviews or corrections. Their absence is a coverage limit. The SQL deliberately
returns NULL for completed unpaid totals if claims or receipt resolutions exist.
It is a baseline for this fixture, not a general accounting report.

To repeat in the Angular workspace using the configured local QA login, run

```powershell
Get-Content deployment/reconcile-browser-qa.sql | mysql.exe '-h127.0.0.1' '-uroot' '--database=ts_release_browser_20261227_test' --batch
```

Check the exit status, exception counts and matched receipt count before using
the totals. Later browser journeys append fixtures and change the baseline.

## Financial regression

On 29 December, **357 tests passed with 3,956 assertions** in 13 Laravel
test classes using database transactions on `transportseva_employee_test`.
Coverage included direct receipts and adjudication, extra charges and review
corrections, cargo claims and award reversals, linked replacements, compensation
settlements and corrections, fee billing and reversals, and marketplace
cancellation decisions. This verifies local application behavior. No bank or
provider settlement was independently confirmed.

## What the application records

Follow the [direct recipient contract](../deployment/DIRECT_RECIPIENT_PAYMENT_CONTRACT.md).
The poster pays the carrier directly. Using the ₹17,879 legacy provider payout
field for a ₹19,000 gross contract would understate the freight target by ₹1,121.
The ₹20,121 shipper payable combines different recipients. Neither field is
proof of collection. Code references below are relative to the API checkout.

| Area | Current source and calculation | Reconciliation boundary |
| --- | --- | --- |
| Freight | `app/Services/RecipientPaymentService.php` and `BookingDirectPaymentController::balances` combine recipient confirmations and effective admin findings. Subtract approved cargo offsets and confirmed amounts from the agreed basis. | Pending and unresolved disputes reserve reporting capacity and remain unpaid. A released reservation is not a receipt. Flag negative or overallocated inputs before clamping. |
| Extras | `Modules/Booking/Services/ExtraChargeService.php` and `ExtraReceiptReviewService` reconcile approved amounts and corrected findings. | Keep extras separate from the original quote. Do not count unresolved reports twice. |
| Cargo and compensation | `CargoClaimService::offset` excludes reversed awards. `CompensationSettlementService::ledger` tracks the effective award, confirmations and reservations. | One award must not reduce freight and also create a separate compensation balance for the same amount. Retain reversal and replacement links. |
| Platform fees | `PlatformFeeService::ledger` subtracts net credits and verified collections after reversals. Pending reports reduce available capacity. | Separate each party's statement from its fee snapshot. Issuance, credits, collection and reversals need distinct evidence. |
| Tokens | `BookingTokenOrderController`, `CashfreeWebhookController` and `DisputedTokenReviewController` expose order state and decisions. | Match by order, party and provider event. Repeated disputes can refer to one order. Reconcile settlement evidence separately from decisions and mock events. |
| Legacy settlement | `MarketplaceBookingController::settle` can create a pending snapshot. The workflow blocks legacy final payment under gross configuration or an existing bank instruction. | No settlement rows existed. A pending settlement or completed trip cannot substitute for a receipt. Check legacy allocation configurations before enabling journal integration. |

## Journal readiness and recommended sequence

The Payment module already has `ledgers` and `ledger_entries`. Its
`LedgerController::createEntry` inserts a single debit or credit and updates
running totals. The inspected schema has no transaction-group key or unique
source-event key. No marketplace posting integration was found. The QA schema
had zero ledger entries, invoices and generic payments. These tables alone
do not establish balanced, immutable or replay-safe posting.

| Order | Deliverable | Acceptance |
| --- | --- | --- |
| 1 | Read-only reconciliation and exception report | One row per booking with separate freight, extras, compensation, fees by side and token state. Distinguish unissued statements from unpaid statements. Show disputed reservations, missing evidence and mismatches. Require active Finance access, redact personal data and test against adjusted and unadjusted fixtures. |
| 2 | Approve posting scope with the accounting owner | Decide whether V1 needs an internal journal or an external accounting export, who signs off, which fee event triggers recognition, how tokens are classified, the opening date and period-close rules. Preserve direct freight as third-party evidence unless the approved accounting contract says otherwise. |
| 3 | Build a dry-run event mapping | Use immutable source IDs and versions, currency, integer paise, effective time and links to original events. Validate equal debit and credit totals per transaction and currency. Reject duplicates, unsupported events and missing accounts. Require a separate reversal instead of editing posted history. |
| 4 | Rehearse and authorize posting | Test concurrent retries, atomic failure, late callbacks, partial collections, reversals, closed periods and export replay. Reconcile opening plus movements to closing balances and provider statements. Obtain approval before enabling writes or backfill. |

No journal entries, invoices, payment instructions or customer records were
created by this audit. Live provider settlement, tax treatment and production
accounting approval remain open.
