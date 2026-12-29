# Finance mapping and accounting integration approval

**Draft v1 · 29 December 2026 · No approvals recorded.** This worksheet documents decisions. Completing it cannot activate exports, issue invoices or move money.

Use one copy per legal entity and destination. Attach the completed [mapping register](accounting-mapping-review.csv) and evidence to the same restricted review record. Keep credentials, raw financial data and personal documents out of the repository.

| Review record | Value to complete |
|---|---|
| Review ID, revision and superseded review | Pending |
| Legal entity, operating scope and accounting owner | Pending |
| Destination product, edition, company/book ID and environment | Unselected |
| Chart version, rule version and effective period | Pending |
| Product owner, Finance reviewer and technical owner | Unassigned |
| Decision record and evidence location | Pending |

## 1. Confirm the accounting boundary

- [ ] **Product and Finance** confirm whether the external general ledger is authoritative and TransportSeva retains operational records and a shadow journal. Identify any existing imports or manual journals that must stop at cutover.
- [ ] **Finance** identify whose funds each event represents. Confirm the proposed exclusion of direct freight, cargo offsets and compensation from platform journals against the [payment contract](DIRECT_RECIPIENT_PAYMENT_CONTRACT.md).
- [ ] **Accounting owner** specify recognition timing, tax and invoice handling, fee credits, collection evidence, token custody, refund and retention policy. Identify the source document for each decision. A fee statement alone has no approved tax treatment here.
- [ ] **Finance** specify entity timezone, posting date, fiscal calendar, close and reopening authority, late adjustments, INR precision, rounding and handling of other currencies. Record whether opening balances or historical movements will be imported and how overlap is prevented.

## 2. Review each mapping

Open the CSV with account codes treated as text to preserve leading zeros. For every row record APPROVED, REJECTED or DEFERRED, reviewer, ISO date and evidence reference. PENDING means unreviewed. Approval applies to the stated treatment, including exclusions. Hold any unresolved posting rule and document its effect on reconciliation before approving a narrower scope.

| Rules | Finance review |
|---|---|
| F01–F02 | Enter receivable and fee control codes separately for each side. Specify party, statement, branch and cost centre dimensions. Confirm whether both sides can share codes. |
| F03–F04 | Select clearing and credit accounts. Confirm partial collections use the accepted amount and apply to the correct statement. Split by side or method if codes differ. |
| F05–F06 | Leave fixed code fields blank. Verify that the reversal swaps the original stored codes and dimensions even after a chart change. Require the checker decision and original reference. |
| T01–T02 | Enter provider clearing and token control codes only for supported merchants. Require stable capture and refund IDs, order binding, amount and currency evidence. These movement inputs remain a future dependency. |
| X01–X04 | Leave code fields blank. Confirm evidence-only exclusions and assign an owner for held events. Require a new approved rule before posting any held class. |

For each posting rule attach a sample source, expected journal and destination account lookup. If additional lines or timing rules are required, revise the [architecture](ACCOUNTING_JOURNAL_AND_EXPORT.md) and fixtures before approval. Record the exact approved register revision. Changes require review of affected rules.

## 3. Select the accounting destination

Start with the accounting system Finance already uses, if any. Compare a controlled file import with an API connector using the same synthetic batch. Record product, version, cost, support owner and evidence for each candidate. Mark each cell Pass, Fail or Unknown with an evidence reference.

| Acceptance question | File import | API connector |
|---|---|---|
| Can the intended company and test book be isolated and verified before delivery? | Unknown | Unknown |
| Can it preserve journal grouping, INR precision, dimensions, references and reversal links? | Unknown | Unknown |
| Can repeat imports be detected by external journal ID across batches? | Unknown | Unknown |
| Can Finance resolve an uncertain delivery and distinguish accepted, missing and rejected items? | Unknown | Unknown |
| Can it return journal IDs and account-level totals for an independent comparison? | Unknown | Unknown |
| Can access, audit history, retention, throughput and recovery meet the agreed operating requirements? | Unknown | Unknown |

- [ ] **Finance and Engineering** record the selected product, transport, rationale, rejected alternatives, cadence, volume limits and exception process. Attach a sample accepted import and rejected item. Where automatic deduplication or lookup is unavailable, block automatic retries and document manual verification.

## 4. Verify controls before release

- [ ] **Access owner** demonstrate that dashboard reads grant no export rights. Test denied access, independent preparer and approver identities, restricted delivery credentials and revocation. Document who can suspend delivery.
- [ ] **Engineering** pin the approved schema, code mapping and destination. Verify private storage, allowlisted fields, secret rotation, audit trail, retention and deletion schedule. Confirm production delivery defaults off.
- [ ] **QA and Finance** reproduce the [local rehearsal scenarios](ACCOUNTING_JOURNAL_AND_EXPORT.md) against an isolated target database and selected sandbox. For the unchanged fixture expect six journals, ₹4,621 per side, ₹1,021 receivable, equal opposite fee control and zero other net balances. Investigate every variance, including balanced entries in the wrong account.
- [ ] **QA** demonstrate overlapping batches, process termination, lost receipts, partial rejection, duplicate replay and a closed period. Show that accepted items stay accepted and unresolved items remain visible.
- [ ] **Operations** record cutover watermark, opening balance tie-out, backup and restore evidence, alerts, escalation owner and response times. Rehearse stopping workers, preserving receipts, resolving in-flight items and restarting without duplicate delivery.

## 5. Record independent decisions

| Decision | Responsible role | Outcome | Name, date and evidence |
|---|---|---|---|
| Business scope and exclusions | Product owner | Pending | — |
| Chart, treatments, opening balances and periods | Accounting owner | Pending | — |
| Destination choice and reconciled sandbox import | Finance lead | Pending | — |
| Access, deployment and recovery readiness | Engineering and Operations | Pending | — |
| Separate production release authorization for named entity and revision | Release owner | Pending | — |

Record conditions, outstanding exceptions, owners and review dates. Keep delivery off while required decisions or evidence are missing. A production export decision never authorizes payment execution.
