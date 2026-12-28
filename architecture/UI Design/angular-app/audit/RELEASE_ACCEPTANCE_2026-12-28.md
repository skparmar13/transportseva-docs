# TransportSeva local release acceptance · 28 December 2026

**Decision — hold release pending staging.** The legacy errors were resolved in a targeted rerun.

| Check | Local evidence |
| --- | --- |
| Angular default configuration, ChromeHeadless | 957 passed |
| Route and source checks | 26 passed |
| Staging checker tests | 3 passed |
| Production login language smoke | English startup, Hindi loading and reuse, saved preference and offline fallback passed |
| Production browser selection | 16 passed in 11m 6s on the final run, zero skipped or flaky |
| Laravel | All 1,049 discovered cases have passing results across runs. Initially 1,024 passed and 25 errored. |
| Marketplace concurrency | All 12 races passed, included in the Laravel count |

## Laravel coverage and triage

The subsequent [local recovery rehearsal](../deployment/STAGING_AND_RESTORE_PLAN.md)
passed on synthetic data, including both final PODs. The staging environment
and full deployment rollback remain unverified.

The transaction group passed 951 tests. Schema-reset tests ran on a separate
local MySQL schema, `ts_release_20261227_2125_test`. Ten initial errors in
another group came from tests requiring the designated `transportseva_employee_test`
database. The 38-case rerun there passed, including the concurrency group.
The four JUnit reports under the API's local `.phpunit.cache/release-*.xml`
were combined by class and method, keeping the final result for each dataset.
After normalizing numbered dataset labels, the case list matched PHPUnit
discovery with zero missing or extra cases.

| Initial error | Cases | Verified resolution |
| --- | ---: | --- |
| Legacy factory inserts users.name | 17 | Use UUID and first/last name fields. The unverified factory also passed a rolled-back marketplace schema check. |
| Missing Identity Company model | 6 | Use the Company module and complete company fixtures. |
| EWayBill validation service unavailable | 2 | Load the module provider in the legacy test application. |

## Compatibility rerun

The legacy group passed **25 tests and 166 assertions**. The remaining
batch passed **13 tests and 28 assertions** on the disposable marketplace
schema. Comparing JUnit class and method names against both parts of the
original report found zero differences. The other 1,011 cases retain their
earlier results.

The legacy profile loads the five disabled module providers and enables the
Subscription flag only in the test application. It uses the repository's
company-scoped department, designation and customer migrations. Those schemas
conflict with the marketplace versions. Passing this profile does not establish
that both sets of modules can be deployed together.

To reproduce from the API checkout, use a separate PowerShell session,
an empty local MySQL database named `ts_legacy_YYYYMMDD_HHMM_test` with
numeric date and time, and no cached Laravel configuration. The example
uses the retained synthetic QA database. Refresh Composer's autoloader if
the Subscription namespace is missing.

```powershell
composer dump-autoload --no-scripts --no-plugins
$env:APP_ENV = 'testing'
$env:DB_HOST = '127.0.0.1'
$env:DB_CONNECTION = 'mysql'
$env:DB_DATABASE = 'ts_legacy_20261228_1010_test'
$env:MAIL_MAILER = 'array'
$env:TS_SMS_SANDBOX = 'true'
$env:TS_EMAIL_OTP_SANDBOX = 'true'
$env:LARAVEL_STORAGE_PATH = Join-Path $PWD '.phpunit.cache/release-storage'
php vendor/bin/phpunit --group legacy-modules
```

Keep schema resets on a disposable database. Do not run an unfiltered
RefreshDatabase suite on the shared QA schema. The affected modules are
disabled locally. No tests were removed or production modules enabled.

## Browser scope

The first run passed 13 public navigation checks and cancellation with
admin resolution. A truck-owner booking lookup timed out during the
in-transit dispute. The freight journey stopped at dispatch despite a
subsequent CLI check finding no outstanding issues. The harness now
sets the same storage path explicitly for CLI and HTTP, records lookup
statuses on failure and checks the dispatch response after evidence review.
Both journeys passed the focused rerun and the complete 16-case rerun.
The original timeout remains unexplained. Monitor it on staging.

The three journeys cover cancellation and token decisions, a dispute
resolved by continuing the trip, and load posting through assignment,
dispatch, delivery, POD, approval and final freight reconciliation.

Run `npx playwright test --config=playwright.release.config.ts` with the
production browser build, local Chrome, the Laragon API checkout and a migrated
`ts_release_browser_20261227_test` schema. Use free ports 4311, 8097 and 8098.
The harness serves client-rendered pages and uses synthetic accounts,
mock payments and sandbox messaging. It leaves QA records and local files
for diagnosis. Keep raw reports private.

This selection excludes other browser scripts pointed at the ordinary development
API. It does not validate SSR, live providers, supervised queues, monitoring,
backup restoration or rollback. Repeat acceptance against approved staging
before deployment.
