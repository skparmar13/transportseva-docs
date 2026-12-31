# Driver invitation and active trip access · 31 December 2026

All four checks passed in Chrome in 10.8 minutes. The database showed expired and revoked links with the booking still in transit.

Run from the Angular workspace with the local production build in dist/checkout-qa/browser.

```powershell
$env:TS_CHECKOUT_QA_BUILD='1'
npx.cmd playwright test --config=playwright.release.config.ts --grep 'isolated driver-edges'
```

The browser fixture creates a confirmed booking with mock tokens, a truck owner, a shipper and two verified synthetic drivers with different phones. It uses ts_release_browser_20261227_test. The carrier assigns the vehicle and driver through Chrome. Only the isolated fixture advances expiry by setting the matching pending invitation's deadline in the past. It verifies the run password and owner before updating the record. Dispatch evidence is approved by the existing local fixture.

| Check | Expected result |
| --- | --- |
| Different verified phone and valid invitation | HTTP 422 with a visible alert, no listed trips and HTTP 404 on the direct trip request |
| Matching phone after expiry | Same denial without access |
| Replacement invitation | Distinct link, consent and assigned trip visible |
| Carrier ends access during transit | Same driver session receives HTTP 404, empty trip list and a visible alert on reload. The trip reference disappears and the carrier still sees the trip in transit. |

The first run reached replacement acceptance and stopped when Chrome discarded a response from the prior dispatch page. The test now leaves the old page before listening for the reviewed booking's readiness response. Earlier isolated records remain in QA.

Laravel DriverTripAccessTest passed 28 tests with 180 assertions. This exercise covers authorization on subsequent requests and reload. It does not establish automatic removal of previously rendered content from an idle browser.
