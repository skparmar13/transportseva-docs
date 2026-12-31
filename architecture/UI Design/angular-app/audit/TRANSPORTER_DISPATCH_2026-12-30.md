# Transporter dispatch acceptance · 30–31 December 2026

Run from the Angular workspace with a current checkout QA build in `dist/checkout-qa/browser`.

```powershell
npx.cmd ng build --configuration production --output-path dist/checkout-qa
$env:TS_CHECKOUT_QA_BUILD='1'
npx.cmd playwright test --config=playwright.release.config.ts --grep 'isolated transporter-dispatch'
```

The focused test starts with a confirmed synthetic booking, mock tokens, a reviewed bank fixture and unreviewed fleet records. It uses the same delivery policy version as new bookings. The isolated Laravel database is `ts_release_browser_20261227_test`. Files stay in local browser QA storage. The fixture removes the temporary staff role in teardown.

| Stage | Browser acceptance criteria |
| --- | --- |
| Assignment | Select the vehicle and driver, complete loading and obtain shipper confirmation. |
| LR | Check the missing LR warning, require carrier attestation and issue version 1 for ten coils. Verify the uppercase number after reload. |
| Fleet | Submit synthetic files and validity dates for each requested document. Keep departure blocked during review. Use the staff screen to review vehicle capacity and licence coverage. |
| Departure | Require operator confirmation after readiness passes. Start the trip, check the recorded evidence versions and timestamp, then verify the shipper sees the LR and in-transit status. |

## Result

Passed in Chrome on 31 December in 2.8 minutes. The saved dispatch record for QA-C-9kwh7djabrxq linked to both approved versions. Vehicle evidence included RC, insurance, fitness, permit and PUC. Driver evidence included the licence. The shipper saw the LR and trip in transit. A prior run stopped at the licence checkbox and left synthetic evidence pending. The test now uses the visible checkbox label.

The production build passed at 655.90 kB initial, above the 500 kB warning and below the unchanged 1 MB limit.

## Scope

The first run with the current booking policy exposed a broken Vehicle documents link. The transporter route is `/transporter/fleet/:id`. The dispatch component inserted an extra `vehicles` segment, preventing the carrier from reaching the upload form. The corrected link preserves the separate `/transporter/fleet/drivers/:id` route.

The consignment, transport document and dispatch compliance Laravel suites passed 66 tests with 498 assertions. The first integrated attempt reached LR issuance and exposed a case-sensitive test expectation. The first focused attempt exposed a missing delivery policy flag in the fixture. Synthetic records remain in QA. No live payment, external document verification, journal posting or staging deployment was performed.
