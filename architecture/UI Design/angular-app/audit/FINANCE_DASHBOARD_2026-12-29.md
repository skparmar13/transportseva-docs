# Finance reconciliation dashboard · 29 December 2026

Open **Admin → Finance reconciliation** at `/admin/reconciliation` in backend mode.
The screen requires an active Finance Manager with the active
`marketplace.finance.view` grant. The API checks current membership on each
request, including when general staff enforcement is off. No new role
assignment, journal entry, settlement or refund is performed.

## Using the report

The default view shows completed bookings, ten per page. Search by partial
booking reference, change the booking status or select a specific exception.
Selecting an exception resets the status to all bookings. Apply a status
afterward to narrow that search. The server applies the following filters
before pagination.

| Filter | What to investigate |
| --- | --- |
| Completed without a freight receipt | A completed booking has no direct receipt. Check whether reporting is still pending. |
| Completed with unissued fees | A positive booking fee has no statement on at least one side. |
| Open dispute | The booking is disputed or its latest dispute is open or under review. |
| Party mismatch | The booking has identical parties or the freight receipt payer or recipient differs from the booking. |
| Paid token missing | An active or completed side has no matching order beyond the awaiting-payment state. Check the displayed order state. |

**Only flagged on this page** filters the current page locally. The matching
booking count spans all pages. Summary cards total visible freight balances
only, with the included count shown. Unavailable balances are excluded.
Reserved amounts remain part of unpaid freight. The unreserved balance
does not establish that a transfer is currently permitted.

Expand a booking to compare the agreed basis, cargo offsets, confirmations,
review releases and disputes. Each party has a separate token and fee view.
The latest token decision is shown when available. Use the
[token worklist](FINANCE_TOKEN_REVIEW_2026-12-28.md) for prior decisions.
An unissued fee has no statement balance. Net credits and collections include
the effects of reversals. Extra charges and compensation remain independent
of direct freight. A dash indicates an unavailable or inapplicable value.
The POD check looks for a recorded path, not file integrity.

## Verification

- The read-only `GET /api/admin/reconciliation` accepts `q`, `status`, `review`
  and `page`. Responses use integer paise and private no-store caching.
- 55 staff and platform-fee tests passed with 529 assertions. Three additional
  adjustment tests passed with 30 assertions, including offset isolation,
  pending compensation and approved versus undecided extra charges.
- A separate transactional test on the browser QA database passed 27 assertions.
  The six completed bookings matched the [independent audit](FINANCIAL_RECONCILIATION_2026-12-29.md)
  at ₹1,14,000 gross, ₹95,000 confirmed and ₹19,000 unpaid. Filters returned
  one completed booking without a receipt, six with unissued fees, one open
  dispute, zero party mismatches and zero missing paid tokens.
- 24 Chrome Headless tests and 26 route checks passed. The production build
  measured 654.98 kB initial against the unchanged 1 MB limit and 500 kB warning.
- The [inventory](progress-route-inventory-2026-12-29.json) covers 145 routes,
  144 API-connected and one static. Signed-in Playwright checks against the
  deployed staff directory and production-volume timing remain pending.
