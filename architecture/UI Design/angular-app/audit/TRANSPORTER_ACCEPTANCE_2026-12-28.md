# Transporter browser acceptance · 28 December 2026

**Passed locally.** Chrome ran the production browser build against Laravel
using the dedicated synthetic `ts_release_browser_20261227_test` database.
The two cross-role journeys passed together in 9m 46s. The additional
two-transporter journey passed in 4m 46s. No skips or retries in the passing runs.

| Load poster | Carrier | Final state | Paid mock tokens | Confirmed freight | Outstanding |
| --- | --- | --- | ---: | ---: | ---: |
| Transporter | Truck owner | Completed | 2 | ₹19,000 | ₹0 |
| Shipper | Transporter | Completed | 2 | ₹19,000 | ₹0 |
| Transporter | Different transporter | Completed | 2 | ₹19,000 | ₹0 |

Each participant signed in through a separate browser context. The test
rejected a zero budget, posted a ₹20,000 load, applied with a fleet vehicle,
cancelled and reopened the acceptance dialog, and booked the ₹19,000 quote.
It checked the server's poster and applicant roles, both agreements, token
orders, vehicle and driver assignment, loading, dispatch readiness and trip
start. The carrier uploaded a synthetic final POD for ten coils. The poster
approved delivery. The browser verified both ledgers after two payments,
participant-specific fee rows and token history links.

An independent read-only check matched three completed bookings with distinct
owner and provider UUIDs. Each had a carrier-submitted final delivery confirmed
by its poster, two paid token orders and confirmed ₹7,000 and ₹12,000 receipts
with the poster as payer and the carrier as recipient.

Both initial cross-role attempts stopped at the fallback page because the
test assumed every portal used `/bookings`. Transporters use
`/transporter/requests`. The corrected harness uses that route for the
booking and the token-history return link. Two partial synthetic bookings
remain awaiting tokens and are excluded from the completed results.

## Repeat locally

Use the [isolated release setup](RELEASE_ACCEPTANCE_2026-12-28.md) with
ports 4311, 8097 and 8098 free. Run from the Angular workspace.

```powershell
npx playwright test --config=playwright.release.config.ts --grep "isolated transporter-"
```

The fixture supplies a reviewed synthetic bank account and fleet evidence.
LR creation uses the authenticated API. The browser reports receipts using
mock data. No external money transfer, bank verification, staff compliance
review, driver login or live GPS was tested. Fee statements were unissued.
Keep the generated QA records and private test output separate from staging.
