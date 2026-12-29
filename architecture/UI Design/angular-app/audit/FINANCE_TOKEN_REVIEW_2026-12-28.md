# Disputed booking tokens · 28 December 2026

Open **Admin → Disputed booking tokens** at `/admin/token-reviews` in backend mode.
The GET endpoint `/api/admin/token-reviews` requires an active staff account,
one active Finance Manager role and the active `marketplace.finance.view`
grant. These checks apply even when general staff enforcement is off.
No role assignments were made outside transactional tests.

The default list excludes no-action decisions, completed refunds for refund
decisions and completed forfeitures for retention decisions. A paid token
with a refund reference appears as incomplete. Choose **All decisions** to
search history. The booking reference filter uses literal partial matches.
Party, decision and payment filters combine. Each page holds 20 entries.

Each resolved dispute has a separate entry per recorded party decision.
The current order state can appear alongside multiple historical decisions.
Do not sum these rows as a financial balance. Missing, conflicting or
multiple orders require review and do not show an inferred amount.
The response excludes provider IDs, documents, bank data and dispute notes.
No payment, refund, forfeiture or adjustment action is available.

## Local verification

| Check | Result |
| --- | --- |
| Laravel staff policy and cancellation tests | 19 passed, 319 assertions |
| Backend-mode Chrome component, navigation and access tests | 21 passed |
| Source audit | 26 passed, 144 screens, 73 components |
| Synthetic browser QA API check | 8 decisions, 4 follow-ups, 2 paid owner refund decisions and 2 paid carrier retention decisions |
| Production build | 654.65 kB initial, under 1 MB, above the 500 kB warning |

The QA API check ran inside a rolled-back transaction with outbound HTTP
faked. The signed-in staff Playwright scenario has new coverage but was
not run against the ordinary development accounts. Repeat it with approved
staff fixtures on staging. The previous full regression totals predate this change.
