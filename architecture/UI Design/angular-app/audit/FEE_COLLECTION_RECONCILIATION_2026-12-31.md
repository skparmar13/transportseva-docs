# Platform fee statements and collections · 31 December 2026

The new Laravel feature test passed 222 assertions against transportseva_employee_test using database transactions, fake local evidence and blocked outbound HTTP. Two parties issued their own ₹1,003 statements on the same synthetic booking. The test read both authenticated statements and the Finance dashboard endpoint after each change, comparing rupees against integer paise, status and party-specific exceptions.

| Event | Shipper unpaid | Carrier unpaid |
| --- | ---: | ---: |
| ₹500 and ₹300 reports pending | ₹1,003 | ₹1,003 |
| Both receipts confirmed | ₹503 | ₹703 |
| Shipper collection reversal requested | ₹503 | ₹703 |
| Second reviewer approved reversal | ₹1,003 | ₹703 |
| ₹100 shipper credit | ₹903 | ₹703 |
| Second reviewer approved credit reversal | ₹1,003 | ₹703 |

The counterparty could not open the other statement. The reconciliation endpoint denied a general administrator and denied the Finance user after role removal. The approved collection reversal preserved ₹500 in reversal history.

All four Angular reconciliation component tests passed in Chrome Headless. A separate mocked dashboard response checked a ₹125.50 pending carrier report alongside ₹300 verified and ₹703 unpaid. The browser component test used synthetic data independently of the Laravel API test. No live collections, bank calls, refunds or journal posting occurred.

The combined billing and reversal suites passed 74 tests with 706 assertions, including the new scenario.

## Repeat locally

Run the first command from the API workspace with APP_ENV=testing and DB_DATABASE=transportseva_employee_test. Run the second from the Angular workspace.

```powershell
php vendor/bin/phpunit tests/Feature/PlatformFeeReversalTest.php tests/Feature/PlatformFeeBillingTest.php
npx.cmd ng test --watch=false --browsers=ChromeHeadless --include=src/app/features/payments/reconciliation.component.spec.ts
```
