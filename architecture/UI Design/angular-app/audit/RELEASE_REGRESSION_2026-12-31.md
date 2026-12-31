# TransportSeva release regression · 31 December 2026

**Local regression passed. Hold public release.** Approved staging, deployment and rollback rehearsal, provider sandbox acceptance and Finance approval remain open. These checks used isolated local schemas, synthetic accounts and mock payments.

| Check | Result |
| --- | --- |
| Laravel marketplace | 1,055 passed with 11,903 assertions |
| Legacy modules | 25 passed with 166 assertions |
| Fleet and booking schema reset | 4 passed with 4 assertions |
| Angular ChromeHeadless | 971 passed |
| Route, source and staging checker tests | 29 passed |
| Production build | 655.90 kB initial, above the 500 kB warning and below the unchanged 1 MB error limit |
| Production Chrome release selection | 13 public and 9 authenticated checks. 21 passed first time, one passed on retry. No skips. Both driver scenarios then passed without retries. |

## Evidence and corrections

The three JUnit reports matched all 1,084 unique PHPUnit discovery IDs after normalizing named and numbered dataset labels. Total assertions were 12,073. No skipped cases, failures or errors remained. Local API evidence is in .phpunit.cache/reg31-discovery.xml, reg31b-legacy.xml, reg31b-schema.xml and reg31c-main.xml.

The initial PHP process exhausted 512 MB. The final main run used CLI OPcache and a process-only 2 GB limit. Separate profiles initially lacked view cache directories. Create framework/views, framework/cache/data, framework/sessions and logs under the selected storage path. Keep the legacy and destructive schema-reset profiles separate as in the [release runbook](RELEASE_ACCEPTANCE_2026-12-28.md). The marketplace profile used transportseva_employee_test with legacy-modules excluded and FleetBookingModuleTest filtered out. Those two groups used newly created ts_legacy_20261231_1300_test and ts_release_20261231_1300_test respectively.

A notification test reused a registration attached to an active trip. It now generates a registration per fixture. The fee test now places the initial collection reversal ten seconds before the credit and returns to real time for the credit, avoiding ambiguous same-second ordering and future-dated authentication. The first forward-clock attempt returned 401. Both corrected cases passed together and in the full main run. Production safeguards were unchanged.

Chrome covered cancellation and admin resolution, continuing a disputed trip, freight reconciliation, three transporter booking combinations, driver consent and POD, transporter LR and fleet review, and driver access edge cases. The first driver POD check timed out while trip records were loading. The two trip reference assertions now use the same 60-second wait as the active-trip check. Both driver journeys passed the focused rerun. Measure trip lookup latency on staging. A longer test wait does not establish acceptable production latency.

The production build used dist/checkout-qa and TS_CHECKOUT_QA_BUILD=1 with playwright.release.config.ts. Keep test-results/reg31-full.json and test-results/release-browser.json private. The full browser selection was not repeated after the focused wait change. The staging checker tests exercise checker logic only. No staging infrastructure or live financial operations were accessed.
