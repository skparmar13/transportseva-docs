# Driver browser acceptance · 29 December 2026

**Passed locally under the V1 driver access policy.** The driver consents
to a carrier account link covering active assignments. The carrier submits
delivery evidence and the shipper approves it. The driver can read POD status.
Driver-authored POD submission remains outside this permission model.

| Check | Observed result |
| --- | --- |
| Before consent | The carrier assigned the physical driver and issued an invitation. The verified account had zero visible trips and the exact trip returned HTTP 404. |
| Acceptance | The driver entered the invitation code, confirmed the password and attested. The existing assignment appeared and opened the matching trip. |
| Restricted data | The driver had no booking link, freight amount, delivery breakdown, private file name or original download. A driver POST to the delivery records endpoint returned 403. |
| Submission and approval | The carrier uploaded a synthetic final receipt. The driver trip API reported pending approval. The shipper accepted delivery and the driver POD screen showed Approved. The original download returned 403. |
| Revocation | The carrier ended the link with password, reason and attestation. The same driver session received 404 for the trip. Reloading showed an alert without the trip reference. The list total was zero and the POD entry disappeared. |
| Preservation | A read-only database check confirmed the accepted and revoked timestamps, unchanged physical driver identity, completed booking, carrier submission and shipper approval. |

## Regression and repeatability

An interrupted attempt timed out before the driver steps. The next run
found that driver trip details showed “Not submitted” while the new final
receipt awaited review. The driver read service now projects only whether
a pending final receipt exists. A pending partial receipt does not become
a pending POD. The driver list and details share the resulting status.

The final Chrome run passed in 5m 4s with zero skips or retries. Laravel
passed 60 tests and 436 assertions in DriverTripAccessTest and DeliveryExceptionTest
on their designated transactional test database. These include active and
historical access withdrawal. Browser revocation was exercised after approval.

From the Angular workspace with the [release QA setup](RELEASE_ACCEPTANCE_2026-12-28.md)
and free ports 4311, 8097 and 8098, run

```powershell
npx playwright test --config=playwright.release.config.ts --grep "isolated driver consent"
```

The browser fixture uses the dedicated synthetic browser schema, a preverified
driver with a matching phone, separate sessions, mocked payments and synthetic
compliance evidence. It retains QA records from all attempts. Signup, external
OTP delivery, live GPS, money movement and staging were outside this run.
