# Booking token callback safeguards · 29 December 2026

The API endpoint `POST /api/payment-webhooks/cashfree` uses `Modules/Booking/Http/Controllers/CashfreeWebhookController.php`. The implementation is limited to incoming callbacks. Checkout, refund initiation and disputed-token authorization remain separate work.

## Local contract

- Require the Cashfree provider and a nonblank signing secret. Authenticate the timestamp and raw body before decoding. Only the signed JSON contributes payment facts.
- Bind the provider order to the current booking and the exact owner or provider. Require both order and payment amounts to match the token in INR. Compare positive amounts in integer paise. Refunds require the original order, matching refund reference, INR and the full requested token amount.
- Lock the booking and token rows before applying a transition. Keep the delivery record, order, booking and database notifications in one transaction. An identical delivery ID and payload can be acknowledged again. Conflicting reuse returns 409. Without a delivery ID, deduplicate by raw body digest across timestamp changes. Distinct delivery IDs can leave distinct audit records. State guards prevent repeat notifications.
- Only successful payments on awaiting-payment orders for bookings awaiting tokens can advance payment. Confirmation requires paid owner and provider orders and the existing commercial terms check. Failed payments do not undo payment. Refund outcomes update pending refunds only. Late successful payments against closed bookings require investigation.
- See [ordinary cancellation recovery](CANCELLATION_REFUNDS_2026-12-29.md) for outbound refund reservation and retry handling. A payment movement ledger remains separate.

## Repeat in the API workspace

The combined run passed 22 tests and 217 assertions, including eight new webhook cases.

Use the designated local `transportseva_employee_test` database, uncached testing configuration and PHP 8.3. The new feature tests use rollback transactions, synthetic identifiers and a test-only secret. They prohibit stray Laravel HTTP requests.

```powershell
php vendor/bin/phpunit tests/Feature/CashfreeWebhookTest.php tests/Feature/MarketplaceCancellationRequestTest.php tests/Feature/BookingLifecycleTest.php
```

Before enabling provider traffic, verify the subscribed callback types, field paths, currency, amount precision, retry identity and delayed delivery behavior in an approved sandbox. Exercise simultaneous deliveries and reconcile unexpected or late payments. No live credentials or provider calls are needed for the local suite.
