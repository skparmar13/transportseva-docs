# Staging preparation and restore plan

Reviewed locally on 28/12/2026. **Staging deployment remains blocked.** No
approved staging target is configured in this workspace. The recovery rehearsal
used synthetic browser QA data only. No remote release or external delivery occurred.

| Check | Local evidence | Required before staging acceptance |
| --- | --- | --- |
| Release artifact | Production build passed at 654.19 kB | Record reviewed revisions and immutable artifact digests. Replace the local browser configuration in the release copy. |
| Application configuration | Local settings failed the staging checks as expected | Supply approved frontend and API origins, separate DB host/schema, service identities and secrets. Run both checks below. |
| Private storage | Local private directory readable and writable outside the web root | Persistent staging volume, restricted service identities, protected downloads and backup restore evidence |
| Jobs | Scheduler lists load expiry and fleet reminders. Auth configuration and table checks passed locally. | Supervised auth, notifications and default workers, one scheduler, queue and delivery alerts |
| Recovery | 17 guard cases, 164 restored tables, 20 private files and 2 protected PODs passed locally. | Restore off-host backups, KYC and keys. Time recovery and rehearse a complete release rollback. |

## Release configuration checks

Use the [Laravel template](backend.staging.env.example), [Node template](ssr.staging.env.example)
and [public browser template](runtime-config.staging.example.js). Only the browser
template belongs in the release's browser directory. Keep backend secrets in
the environment's secret store. Use separate application, migration and backup
identities. Restrict DB access to approved private hosts. Serve HTTPS via the
reverse proxy and keep the Node port private. Mount persistent private storage
at Laravel's storage/app/private for every relevant API and worker instance.
Check proxy aliases and public symlinks independently of the directory check.

Set the following shell variables from the approved inventory independently
of the candidate configuration. FRONTEND and API are origins without trailing
slashes or /api. STAGING_DB_HOST and STAGING_DB are identifiers, never credentials.
Run these in the Laravel release with its effective environment.

```sh
php artisan staging:check --frontend="$FRONTEND" --api="$API" --db-host="$STAGING_DB_HOST" --database="$STAGING_DB" --schema
php artisan auth:delivery-check
php artisan migrate:status
php artisan schedule:list
```

The first command exits nonzero on a failed check. Without --schema it skips
database queries. With --schema it checks the matched MySQL schema and standard
table names, including queue, session and cache tables for the database drivers.
Review pending migrations separately. The template intentionally leaves staff
enforcement off pending reviewed mapping and lockout recovery. This blocks
staff-facing acceptance. Keep staff access closed until separately approved.
Keep Cashfree credentials absent and do not exercise live payments or GPS.

Run the browser check in the Angular workspace using the deployed Node process
environment and the candidate runtime file. The optional final argument defaults
to dist/angular-app/browser/runtime-config.js. Use the JSON assignment format
from the template. Other scripts, mock mode and additional keys fail the check.

```sh
node deployment/check-staging.mjs "$FRONTEND" "$API" "$RUNTIME_FILE"
```

These checks do not test DNS, certificates, sender approval, storage exposure,
worker availability or actual traffic. Record pass/fail labels and timestamps
without secrets, queue payloads, private file paths or customer identifiers.

## Ordered launch gates

| Gate | Required evidence |
| --- | --- |
| Recovery | Local API and visible-browser tests, then approved real SMTP/SMS recipient tests |
| Delivery | Verified sender/domain, SPF/DKIM/DMARC, approved SMS template, secrets, TLS and failure monitoring |
| Infrastructure | Approved host/domain/DB, HTTPS, private storage, restricted DB/firewall, off-host backups, restore and rollback owners |
| Staff | Separately approve non-local enforcement, mappings, least-privilege Finance/Support scope and admin lockout recovery; current activation stays local-only |
| Dynamic screens | Inventory every route by role; connect or disable mock screens; test empty, error, loading and permission states, not just successful navigation |
| Money / GPS | Still excluded: real provider order/webhook/refund/payout reconciliation and authorized GPS/mobile tracking ingestion |
| Operations | Supervised queues/scheduler, health and failure alerts, dependency/security scans, retention policy and rollback rehearsal |

## Staging setup — operator review required, not executed

1. Provision separate database and storage with synthetic QA data. Never point
   staging at the existing transportseva database or copy personal data casually.
2. Review backend.staging.env.example and replace every placeholder through a
   secret store. Generate a unique APP_KEY per environment. Keep original keys
   securely with encrypted backups; never put them in reports.
3. Build immutable artifacts from reviewed backend/frontend revisions:
   composer install --no-dev --prefer-dist --optimize-autoloader;
   npm ci; npm run build. No secrets belong in Angular runtime configuration.
4. Point the backend web server at Laravel's public directory, not repository
   root. Protect .env, logs, backups and private KYC/POD files. Configure exact
   CORS origins and HTTPS. This project builds Angular SSR: review Node hosting
   and allowed SSR hosts explicitly rather than assuming static-only hosting.
   Set NG_ALLOWED_HOSTS in the Node service to the approved frontend hostname
   and TS_PUBLIC_API_BASE_URL to the approved Laravel API URL. Set apiBaseUrl
   in the deployed browser/runtime-config.js to the same API. Check the raw
   /about HTML for its heading before executing JavaScript. Verify that both
   /about and /runtime-config.js return Cache-Control no-store through the proxy.
5. Back up and inspect the target's migration history and planned SQL. Apply only
   reviewed additive migrations. Never use migrate:fresh, db:wipe, destructive
   seeders or unreviewed full-dump imports.
6. Supervise the worker groups and scheduler listed below. Recovery queue bodies
   are encrypted: worker and API must share that environment's APP_KEY.
   Monitor challenge delivery_status failures as well as failed_jobs.
7. Run php artisan auth:delivery-check (read-only). Its --production option also
   requires APP_ENV=production and safe delivery configuration. Configuration
   PASS is not proof of delivered messages, TLS negotiation, worker health or
   application-wide readiness.
8. After authorizing actual test recipients, test signup, resend, OTP expiry,
   provider failure, both recovery channels, notification visibility, old-session
   rejection and new-password login.
9. Run full role/route, marketplace and permission regression. Approve release
   only with explicit exclusions and no unlabelled mock success.

## Operations and monitoring

Run workers as separate supervised processes under the same release, environment
and key version as the API. Run the scheduler once per minute on one designated
instance. Set a shutdown grace period longer than the longest worker timeout.

```sh
php artisan queue:work --queue=auth --tries=1 --timeout=30
php artisan queue:work --queue=notifications --tries=1 --timeout=60
php artisan queue:work --queue=default --tries=1 --timeout=60
# Once each minute via the scheduler service
php artisan schedule:run
```

| Signal | Suggested starting alert | Action |
| --- | --- | --- |
| API /up and frontend /about | Two consecutive failed minute probes or missing rendered heading | Check proxy, TLS, API and SSR logs. Test a read-only authenticated flow separately. |
| Worker health and queue age | Missing worker, auth jobs waiting over 60 seconds or other jobs over five minutes | Check process status, DB connectivity and worker release. Investigate expired OTPs before considering retries. |
| Delivery failures | New failed_jobs entry or failed OTP delivery status | Check provider response category and queue health. Avoid replaying expired messages or duplicate notifications. |
| Scheduler | Two missed minute heartbeats or no daily fleet run after 09:15 Asia/Kolkata | Check scheduler logs, timezone and stale locks. Confirm loads:expire runs every minute and fleet:renewal-reminders at 09:00. |
| Storage and recovery | Private volume inaccessible, less than 20% space free or missed backup window | Stop affected writes, investigate capacity and confirm latest recoverable backup. |

Use [aggregate monitoring queries](staging-monitor.sql) for the database queue
template. Configure alert routing to a named operator, provoke a test alert
and record acknowledgement. Agree thresholds and recovery objectives with the
operator before opening access.

## Backup, release and rollback rehearsal

1. Assign a release lead, DB/restore operator and incident contact. Record the
   approved recovery point and time objectives, prior release digest, migration
   list, configuration revision and key version references. Stop if any required
   restore material is missing.
2. Before changes, coordinate a consistent DB snapshot and private volume backup.
   Pause writes and drain workers if snapshots cannot be synchronized. Encrypt
   off-host copies, retain keys separately, verify checksums and apply approved
   retention. Keep the prior artifacts and configuration available.
3. Restore to a new isolated DB and volume with outbound traffic, workers and
   scheduling disabled. Restore matching keys. Check migration history, counts,
   synthetic KYC and POD bytes, authorized and denied downloads, and app boot.
   Quarantine restored queues and sessions. Record recovery duration and data
   gap against the agreed objectives.
4. Apply reviewed compatible changes, switch the API, SSR and browser release
   together and restart workers against the new revision. Verify health, cached
   asset compatibility, staff boundaries, private files and synthetic booking
   reads. Keep previous hashed assets available for existing browser sessions.
5. Roll back on authorization leakage, integrity errors, persistent failed
   probes or unprocessed queues. Restrict traffic and pause affected writes
   and workers. Revert application artifacts and matching configuration only
   if the schema remains compatible. Otherwise use a reviewed forward repair
   or restore to an isolated target and reconcile intervening writes before
   cutover. Never blindly reverse migrations or overwrite the active database.
6. Repeat the checks, resume workers and scheduling once, confirm queues drain
   and record approval, timestamps, observed recovery time and unresolved issues.

## Synthetic recovery and configuration rehearsal, 28 December 2026

The retained local target `transportseva_restore_verify_20261228_101808`
matched all source table names, counts and EXTENDED checksums. The source
was unchanged during the drill. The private 354,129-byte SQL dump is under
`.local-backups`. The API's ignored `.phpunit.cache` contains the recovered
files under the target name. Restrict access to both directories and apply
the local retention policy. These are local copies, not off-host backups.

All 20 files matched SHA-256. Laravel served both final PODs with hashes
matching their delivery records, allowed the shipper to read each booking
and denied unrelated accounts both downloads with HTTP 403. The recovery
probe and four staging configuration tests passed with 49 assertions.
The monitoring SQL executed against the copy with zero jobs and zero failed
jobs. No restored workers or schedules were started.

Run from the Angular checkout using the synthetic browser fixtures. Use a
fresh timestamp for every target. Keep QA writes paused during both copies.

```powershell
$ErrorActionPreference = 'Stop'
$target = 'transportseva_restore_verify_' + (Get-Date -Format 'yyyyMMdd_HHmmss')
& .\deployment\restore-sql-guard.tests.ps1
& .\deployment\restore-drill.ps1 -BrowserQa -TargetDatabase $target
& .\deployment\restore-drill.ps1 -BrowserQa -TargetDatabase $target -Execute
& .\deployment\restore-browser-files.ps1 -TargetDatabase $target
node deployment/check-staging.test.mjs
node deployment/rehearse-frontend.mjs
```

Stop on any failure. The browser QA switch selects only
`ts_release_browser_20261227_test`. Omitting it selects the ordinary developer
database. For the API probe, keep the same target variable and switch to the
API checkout in a dedicated shell with no cached configuration or DB URL.

```powershell
$env:APP_ENV = 'testing'
$env:DB_CONNECTION = 'mysql'
$env:DB_HOST = '127.0.0.1'
$env:DB_DATABASE = $target
$env:TS_PAYMENT_PROVIDER = 'mock'
$env:MAIL_MAILER = 'array'
$env:CACHE_STORE = 'array'
$env:SESSION_DRIVER = 'array'
$env:QUEUE_CONNECTION = 'null'
$env:TS_SMS_SANDBOX = 'true'
$env:TS_EMAIL_OTP_SANDBOX = 'true'
$env:LARAVEL_STORAGE_PATH = Join-Path $PWD ".phpunit.cache/$target/storage"
php vendor/bin/phpunit tests/Support/RestoredBookingProbe.php tests/Feature/StagingCheckTest.php
```

The frontend drill runs one production build behind a loopback test proxy
with synthetic HTTPS configuration values. It rejects a mismatched runtime,
switches configuration and returns to the previous values, checking the
login shell and hashed bundle at each step. It does not exercise TLS, live
API routing, two different releases or a service restart. The QA dataset
contains no KYC files. Recovery of KYC, encryption keys, persistent volumes
and actual recovery times remains a staging gate.

## Local non-destructive restore drill

Run deployment/restore-drill.ps1 in a reviewed PowerShell session.
Default mode inventories only: no files, databases or tables are created.
The -Execute switch enables a fresh export and isolated local restore.
Run restore-sql-guard.tests.ps1 first to check its non-mutating safety fixtures.
If Windows blocks unsigned local scripts, an operator may use a process-only
execution-policy allowance; do not change the machine's permanent policy.

The script uses the local MariaDB developer instance at 127.0.0.1 and its existing
root login, with no password in command arguments. By default it exports transportseva fresh
WITHOUT --databases and imports only into a new timestamp-labelled database.
It rejects existing targets, database-switching/destructive SQL, source-qualified
references, special SQL objects and non-InnoDB tables that need extra review.
It compares every table name, row count and EXTENDED checksum and detects source
changes during the drill. Target and private artifacts remain on success OR
failure. It never automatically drops a database/table or cleans up artifacts.

Do not import a historical --databases dump with a different database argument:
its embedded USE transportseva would override that argument.
Do not adapt the local developer drill into an unattended production import.

Database-only verification excludes uploaded POD/KYC files, key/secret recovery,
external services and application boot against the restored environment. A staging
drill must restore private files and keys into an isolated environment, disable
outbound/payment/GPS jobs, reconcile records and run the business smoke tests.

Reference guidance:
[OWASP recovery checklist](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
and [Laravel mail documentation](https://laravel.com/framework/docs/13.x/mail).
