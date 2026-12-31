# Interrupted checkout and booking recovery · 30 December 2026

**Passed in isolated QA.** The production build emitted a 655.90 kB initial bundle under the unchanged 1 MB limit. The 500 kB warning remains.

## What changed

- Laravel locks the booking and party token, checks the commercial agreement and reserves a provider order reference before network I/O. The reference carries a stable UUID for order creation. Refunds retain their separate request key. The existing booking-creation retry test verified one booking and the same UUID for a repeated request.
- Recovery looks up the saved reference first. An active matching session can resume. A provider-paid response sends the browser to payment verification without reopening checkout. An expired or mismatched session stops. Unknown results retain the reference. Only an explicit simulated order_not_found response permits resending a new-format order with its original key. Legacy references are lookup-only.
- Status confirmation requires a matching order ID, INR amount, currency and successful payment. Booking state and token identity are checked again under lock. Late cancellation prevents handing out an active session.
- Load details and linked bookings share the Angular checkout flow. Existing unpaid orders can be resumed from the exact booking. No card details or SDK session are persisted for recovery. Sign-in returns to the matching shipper or truck-owner bookings page or transporter requests page, dropping unrelated parameters. One transient linked-booking read retry is allowed. Authorization failures are not retried.

## Evidence

| Check | Result |
|---|---|
| CheckoutRecoveryTest, MarketplaceWorkflowTest, BookingCommercialTermsTest, BookingTokenRefundTest and CashfreeWebhookTest | 48 Laravel tests, 527 assertions |
| Angular checkout, authentication interceptor, role guard, booking performance and load ownership | 74 tests in Chrome Headless |
| [Production bundle browser rehearsal](checkout-recovery-smoke.mjs) | Shipper, truck owner and transporter passed |

The browser rehearsal injects a temporary 503 on the exact booking lookup, interrupts checkout, clears browser storage and reloads. Sign-in restores the same booking. Retrying verifies the token once. Another reload confirms the payment action is gone. All API responses are local fixtures. Unrelated booking panels receive an unavailable response. The Laravel tests separately use rollback transactions and faked provider HTTP calls.

Run the browser check from the Angular workspace with Chrome available.

```powershell
npx.cmd ng build --configuration production --output-path dist/checkout-qa
node audit/checkout-recovery-smoke.mjs
```

## Remaining release checks

Repeat against the integrated staging stack. The original intermittent lookup timeout has no confirmed root cause. Verify actual session expiry, simultaneous requests, provider retries and the precise missing-order response against [Cashfree order creation](https://www.cashfree.com/docs/api-reference/payments/latest/orders/create-order) and [order lookup](https://www.cashfree.com/docs/api-reference/payments/latest/orders/get-order) in the approved sandbox. No live transactions or deployments were performed.
