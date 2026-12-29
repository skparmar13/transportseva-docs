# Accounting journal and export proposal · 29 December 2026

**Decision requested from Finance and the product owner.** Start with a read-only shadow journal and a controlled batch export. Keep TransportSeva as the operational record. If approved, use one external general ledger (GL) as the accounting authority. A native GL would require separate approval for opening balances, periods, closing, reporting and administration. Never independently post both paths. No vendor, chart, accounting treatment or cutover has been approved.

The [financial audit](../audit/FINANCIAL_RECONCILIATION_2026-12-29.md), [dashboard](../audit/FINANCE_DASHBOARD_2026-12-29.md) and [direct payment contract](DIRECT_RECIPIENT_PAYMENT_CONTRACT.md) define the baseline. The legacy LedgerController writes individual ledger_entries and updates balances. Its entry UUID cannot guarantee a complete balanced event or prevent economic duplicates. Leave that endpoint disconnected.

## Proposed event map

All account names below are illustrative control accounts for synthetic tests. No revenue, tax, invoice or payout policy is implied. Resolve legal entity and statement side before mapping. One booking can have two independent fee statements.

| Source and trigger | Economic identity within entity | Debit | Credit |
|---|---|---|---|
| platform_fee_statements issued, original_amount | statement UUID | fee_receivable | fee_control |
| platform_fee_decisions final confirmed portion, confirmed_amount > 0 | decision UUID | collection_clearing | fee_receivable |
| platform_fee_adjustments credit, amount | adjustment UUID | fee_control | fee_receivable |
| credit_reversal or collection_reversal after checker approval | adjustment UUID linked to reverses_uuid | Original credit | Original debit |
| Verified token capture, future immutable movement | provider + merchant + capture ID | provider_clearing | token_control |
| Verified token refund, future immutable movement | provider + merchant + refund ID linked to capture | token_control | provider_clearing |

- Fee estimates, pending platform_fee_reports, rejected amounts, proposals and platform_fee_events supply evidence only. For a partial confirmation use only the accepted amount. Link platform_fee_reversal_decisions.adjustment_uuid as approval evidence. Consume the adjustment once.
- Direct freight belongs to the load poster and carrier under the current contract. Reconcile gross plus applicable extras less active freight offsets and effective confirmed receipts. Resolve replacement chains in direct_receipt_corrections and direct_receipt_resolutions once. Pending and disputed reports can reserve amounts without reducing unpaid freight. Track separate compensation independently. Exclude legacy net provider_payout estimates and marketplace_settlements.
- booking_token_orders status, payment_webhook_events.event_key, mock payments, cancellations, refund requests, retention decisions and trip completion cannot establish a money movement. Require authenticated provider evidence bound to merchant, order, party, currency, amount and stable movement ID. Quarantine missing evidence. Keep bank settlement, processor charges, retention and chargebacks unmapped until separately approved. Never automatically net tokens against fees or freight.

## Proposed persistence and controls

1. Capture immutable source facts in a transactional outbox alongside each approved source write. For historical reads use a consistent snapshot and the same identity rules. Record cutover watermark and overlap safely. Store event time in UTC and derive posting date using the approved entity timezone and open period.
2. Enforce UNIQUE(entity, source namespace, immutable source ID) on accounting_events. Use separate namespaces for statement, decision, adjustment and merchant-scoped provider movement types. Persist normalized facts, evidence reference and fingerprint. Exclude delivery IDs, batch, timestamps of retries and rule version from identity. Identical retries return the existing result. Conflicting facts quarantine the event and alert Finance.
3. In one database transaction lock source scope and any original journal, claim the event, insert journal header (UUID, unique event FK, entity, booking, scope, currency, effective date, mapping version, optional original FK) and lines (journal FK, sequence PK within journal, account, D/C, positive integer paise). Parse exact INR decimals once. Reject excess precision, overflow, unknown accounts, mixed currencies and missing mappings. Verify nonempty equal debit and credit sums per journal before sealing it and enqueueing delivery atomically. Roll back the entire write on failure.
4. For fee reversals require matching approved decision, original kind, entity, statement, currency and full available amount. Enforce a unique reversal target in the database. Hold out-of-order dependencies until the original is sealed. Swap its stored sides using its original accounts. Block repeated or nested reversals. Corrections require a linked compensating entry and a separately authorized replacement. Never edit sealed history or silently backdate closed periods. Refunds are independent movements. The preview supports a single full refund only. Hold partial refunds pending a locked cumulative allocation policy.
5. Reconcile per statement using original − (credits − reversed credits) − (confirmed − reversed collections). For example, 112100 paise issued, 70000 confirmed and 10000 credited leaves 32100 outstanding. Reversing that collection restores 102100. Compare with PlatformFeeService::ledger and investigate negative or mismatched balances before release. Compare token movements with provider records and clearing with settlement evidence separately.

## Delivery contract and recovery

- Start with private, versioned UTF-8 JSON. Group by entity, destination, currency and period. Freeze batch UUID, cutoff, mapping version, journal IDs sorted by stable key, ordered lines, journal count, debit and credit totals and a checksum of the exact payload bytes in a separate manifest. Include original references and effective dates. Deliver originals before dependent corrections, even when display order differs. Map symbolic accounts to approved destination codes before freezing.
- Persist export_batches, export_items with unique (destination, journal UUID), and append-only attempts and receipts. A retry reuses the frozen bytes and external journal key. Require destination deduplication or lookup by that key. Hold unsupported destinations for manual review.
- Move prepared → approved → sent → acknowledged → reconciled. Validate receipts against manifest and external IDs. For partial acceptance retain accepted items, query unknown outcomes before retry, and retry only confirmed missing items using their frozen records and keys. Never resend an accepted journal. Back off transient errors with bounded retries. Route permanent rejects and exhausted retries to Finance with reasons. Preserve rejected versions and require reviewed remediation before a replacement delivery.
- Compare eligible sources, sealed journals, acknowledgements and GL totals by account and period. Track exclusions, pending dependencies, duplicates, stale attempts and differences individually. Stop delivery on mismatch. Disable workers to roll back rollout, preserve history and reconcile in-flight items before restart.
- Existing active FINANCE_MANAGER plus marketplace.finance.view grants dashboard reads only. Propose separate prepare, approve and deliver permissions with independent approval and a restricted service identity. No implicit Support or Super Admin export. Whitelist opaque IDs and accounting fields. Exclude names, free text, raw webhooks, bank details and files. Encrypt private artifacts, store credentials in a secret manager and audit access, decisions and download history.

## Validation and rollout

Use the [Finance approval checklist](ACCOUNTING_INTEGRATION_APPROVAL.md) and its mapping register to record decisions and evidence.

Run `node deployment/accounting-preview.test.mjs` from the Angular workspace. The [preview](accounting-preview.mjs) consumes synthetic QA identifiers in dependency order and returns an in-memory JSON example. Its id represents the normalized economic key and scope represents a statement or token order. It assumes already qualified inputs. It has no application connection, durable locks, approval checks, period engine, delivery manifest or provider integration.

### Isolated export rehearsal · 29 December 2026

Run `node deployment/accounting-rehearsal.test.mjs` with Node 24. Five consecutive runs passed locally alongside seven preview tests. Each run creates and removes a private temporary SQLite database with separate local and simulated destination tables.

| Check | Observed result |
|---|---|
| Four workers compete to prepare and then deliver | One frozen batch and one issue delivery attempt. A changed replay failed. |
| Partial completion | Two acknowledged, two uncertain, two waiting. Reconciliation blocked. A premature refund failed. |
| Close and reopen after interruption | Destination lookup recovered the collection receipt. Only the missing capture required a second attempt. |
| Final comparison | Six matching journals. Direct freight and pending fee excluded. Debits and credits each ₹4,621. |
| Account balances | ₹1,121 issued less ₹100 credit leaves ₹1,021 receivable after collection reversal. Fee control carries the opposite balance. Collection, token and provider clearing net to zero. |
| Negative control | Moving the issue debit to the wrong account kept totals balanced and failed reconciliation. |

### Advanced recovery rehearsal · 29 December 2026

Both rehearsal tests passed five consecutive runs. Two workers prepared overlapping batches containing four and five journals. Three shared journals retained a single delivery state each. Reconciliation used the six unique journals across both manifests. A third batch with a changed credit failed atomically, including rollback of a new item inserted before the conflict.

The test terminated a worker after the simulated destination committed a collection and before local acknowledgement. After reopening SQLite, the reversal remained blocked until lookup verified the original. A rejected credit blocked reconciliation and automatic retry until a simulated reviewer released it. Replaying both batches produced no further attempts. Seven attempts covered six accepted journals and the single rejected attempt. Account balances matched the original fixture.

These tests use authoritative lookup in a local simulator. Production database locking, whole-process failure, reviewer authorization and external receipt semantics remain unverified.

### Closed periods and late corrections · 29 December 2026

Run `node deployment/accounting-periods.test.mjs` with Node 24. Each test uses its own in-memory SQLite history and synthetic identities. The proposed policy assumes entity-local dates for November and December 2026. Closing is one-way in this rehearsal. Finance must decide any reopening process.

| Scenario | Expected and observed |
|---|---|
| November closes before a late arrival | Direct backdating and changing the posting date without review fail. An independent checker can approve the original November effective date with a December posting date and a reason. |
| November credit reversed in December | November remains ₹1,021 receivable. A linked ₹100 reversal restores the cumulative balance to ₹1,121. Each side of the December journal totals ₹100. |
| Approval and replay | Self-approval, unauthorized review, altered requests, rejected requests, repeated approvals and a second reversal fail. Two pending requests for the same event yield one entry. |
| December closes during review | The approval transaction checks the destination again and records the denial without posting. |
| Audit history | Sequential records capture timestamps, actor, action, facts and outcome including denials. Approved entries link to their request. SQLite triggers reject direct updates and deletes. |

### Concurrent close and calendar boundaries · 29 December 2026

Run `node deployment/accounting-boundaries.test.mjs` with Node 24. The main thread and a worker use independent connections to the same temporary SQLite file and the [shared period rules](accounting-period-fixture.mjs). Each test holds the first write lock, verifies that the second writer encounters SQLITE_BUSY without writing history, then retries after commit.

| First writer | Result after retry |
|---|---|
| March close | The March posting is denied and the denial is recorded. |
| March posting | Exactly one posting precedes the close. Later March attempts are denied. |

In both cases the April posting succeeds. With the proposed Asia/Kolkata calendar, 2026-03-31T18:29:59.999Z belongs to March 31 and the next millisecond belongs to April 1. The assumed fiscal start year changes from 2025 to 2026. Other checks cover ordinary midnight, November month-end, January 1, UTC as an alternate entity zone, invalid dates, missing UTC markers and invalid zones.

All 16 accounting tests passed under UTC, America/New_York and Asia/Kolkata host settings. Finance has yet to approve the timezone and fiscal calendar. Production database isolation, authorization, durable audit retention and destination period enforcement remain unverified.

### Opening balances and historical imports · 29 December 2026

Run `node deployment/accounting-cutover.test.mjs` with Node 24. Basic cases use in-memory SQLite and restart cases use temporary database files. The synthetic source sequence through 30 inclusive contains an issue, a collection and a token capture. Freeze that source list and compare the opening trial balance account by account before choosing exactly one approach.

| Approach | Initial posting | Later debits and credits per side | Final total per side |
|---|---|---:|---:|
| Opening snapshot | One net opening journal of ₹2,121 per side | ₹1,800 | ₹3,921 |
| Historical replay | Three journals totalling ₹2,821 per side | ₹1,800 | ₹4,621 |

The snapshot nets the ₹700 collection against receivables. Both approaches preserve source identities so a later ₹700 collection reversal and ₹1,000 token refund can reference their originals. A ₹100 credit also applies. Both finish with a ₹1,021 receivable debit, an equal fee control credit and zero balances for collection clearing, provider clearing and token control.

Exact repeats add no entries. Reject changes to an initialized cutover, unknown pre-cutover rows, conflicting identities and changed amounts. Roll back the entire affected import on failure. Reconcile both source completeness and account balances before accepting the result. Investigate missing history against the frozen source extract before retrying.

This fixture has the full historical extract available for verification. A real cutover needs an approved sequence boundary, independent source controls and retained original references for corrections. Production import, destination reconciliation and authorization remain pending.

### Interrupted cutover and source completeness · 29 December 2026

The 12 cutover tests passed three consecutive runs. For both modes the first four sources were committed before a worker began the final two movements. The test terminated the worker at each checkpoint, reopened the database, replayed the overlapping extract and reopened it again for final verification.

| Interruption | Committed sources after restart | Replay additions | Second replay additions |
|---|---:|---:|---:|
| First source written before its journal | 4 | 2 | 0 |
| First journal written before batch commit | 4 | 2 | 0 |
| Commit completed before caller confirmation | 6 | 0 | 0 |

Recovery retained the original cutover mode and opening entries. Reconciliation checked each sequence, source ID and payload against the fixture, then checked the exact journal IDs and lines, account balances and totals. Missing sequence 50 blocked acceptance despite sequence 60 being present. A missing historical record and a journal with an incorrect ID also failed with unchanged balances. Both modes retained ₹1,021 receivable.

Worker termination tests cover local SQLite transaction recovery. The complete synthetic extract is supplied by the test.

### Backup restoration and post-restore reconciliation · 29 December 2026

Run `node deployment/accounting-cutover.test.mjs` with Node 24. Four restore tests extend the 12 cutover tests. SQLite created a backup after sequence 40. The source then advanced through sequence 60 and closed. The rehearsal verified the backup checksum and restored to a fresh temporary file, refusing to overwrite an existing target.

| Checkpoint | Snapshot debits and credits per side | History debits and credits per side | Receivable |
|---|---:|---:|---:|
| Restored through 40 | ₹2,221 | ₹2,921 | ₹321 |
| Replayed through 60 | ₹3,921 | ₹4,621 | ₹1,021 |
| Reopened and replayed again | ₹3,921 | ₹4,621 | ₹1,021 |

Before replay, verify SQLite integrity, mode, frozen manifest, four source records, exact journal identities and lines, and each account balance. A one-byte change blocked file creation. A wrong mode, missing source or missing journal blocked the restored checkpoint even when SQLite structure was intact.

Overlapping replay added only the ₹700 collection reversal and ₹1,000 refund. Reopening and replaying added zero entries. Both modes reconciled with zero clearing balances. The original backup checksum remained unchanged.

The checksum and expected extract live in the test process. This rehearsal does not establish production backup authenticity, retention, disaster recovery timings or recovery from server failure.

### Backup fallback and disaster recovery · 29 December 2026

Seven additional scenarios in `node deployment/accounting-cutover.test.mjs` use three temporary SQLite backups. Recovery tries descending source sequences 50, 40 and 30. It checks the file checksum, SQLite integrity, mode, expected checkpoint records, journal lines and balances. It replays the extract in a temporary database and creates the recovery target only after reconciliation through sequence 60.

| Condition | Verified checkpoint | Recovery outcome |
|---|---:|---|
| Healthy primary | 50 | Added one refund |
| Corrupted primary in either mode | 40 | Added the collection reversal and refund. Replay after reopening added zero duplicates. |
| Missing primary file | 40 | Added two transactions |
| Stale primary and incomplete second copy with matching checksums | 30 | Added the credit, reversal and refund |
| All copies damaged | None | No target created |
| Missing reversal in the replay extract | 40 | No target created until the complete extract was supplied |

Final balances matched ₹1,021 receivable and ₹1,021 fee control credit with all clearing and token balances zero. Snapshot totals were ₹3,921 per side and historical replay totals were ₹4,621 per side. The exercise used synthetic files only. Production recovery still needs independently protected backup metadata, off-site copies, approved recovery objectives and a timed restore on the target infrastructure.

Next obtain written approval for entity boundaries, chart, recognition and tax rules, rounding, timezone, closed periods, opening balances, cutover, destination, cadence, access, retention and exception ownership. Validate a sandbox import and recovery with the selected accountant. Keep posting, external delivery and payment actions disabled pending separate authorization.
