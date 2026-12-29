# Ordinary cancellation refund recovery · 29 December 2026

## Scope

Only the corresponding booking party can request the full INR token amount after ordinary cancellation. Any dispute history blocks this endpoint. Cancellation itself never dispatches a refund. The implementation uses the existing token order, unique provider refund reference and refund amount. No migration, new staff grant, background worker or live transaction was required.

## Recovery behavior

1. POST to the existing token order refund endpoint. BookingTokenRefundService locks the booking and order, verifies eligibility, and saves refund_pending with a TS_R2_ reference before network I/O. The order UUID is the stable request key for this one full refund.
2. The first call sends the reserved reference. Duplicate POSTs within a minute of the order update return pending without dispatch. A completed refund returns the existing result. Timeouts, malformed responses and uncertain outcomes stay pending.
3. GET on the token status endpoint checks a pending refund by reference without creating one. Retrying POST after the cooldown checks the provider before any replay. Only a 404 with the explicit simulated code refund_not_found allows a new-format attempt to resend the same reference, key and amount. Legacy attempts remain lookup-only. A generic 404 or unavailable provider never authorizes replay.
4. A matching SUCCESS marks refunded and creates one notification. A matching FAILED restores paid while retaining the reference and blocking another ordinary refund. Refer this outcome to Finance. Late responses cannot overwrite a completed callback. Pending and unrecognized results remain unresolved.
5. For unresolved cases compare the recorded order, refund reference, currency and amount against provider evidence. Never clear the reference to force a retry. Recovery is driven by requests or callbacks. No automatic polling is scheduled.

## Verification and limits

The combined run passed 30 tests with 282 assertions, including eight new refund cases.

Run from the Laravel API checkout using the designated transactional test database and uncached test configuration.

```powershell
php vendor/bin/phpunit tests/Feature/BookingTokenRefundTest.php tests/Feature/CashfreeWebhookTest.php tests/Feature/MarketplaceCancellationRequestTest.php tests/Feature/BookingLifecycleTest.php
```

The new tests use Laravel HTTP fakes and synthetic accounts. They cover an overlapping request inside dispatch, timeout and lookup, an interrupted reservation, safe replay, unknown and legacy responses, webhook completion before a stale response, evidence mismatch, failure review, authorization and configuration. The overlap case is an interleaving in one process. Independent database sessions, provider behavior and deployment remain unverified.

Check [Cashfree Create Refund](https://www.cashfree.com/docs/api-reference/payments/latest/refunds/create-refund) and [Get Refund](https://www.cashfree.com/docs/api-reference/payments/latest/refunds/get-refund) in the approved sandbox. Verify the exact missing-refund error code before enabling live traffic. The fake's specific error code has not been confirmed against the provider.
