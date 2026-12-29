# Fresh account and KYC acceptance · 29 December 2026

## Scope

**Passed locally.** Six new cases and 20 existing cases passed with 472 assertions across four suites.

The new Laravel feature tests call the HTTP routes with middleware enabled. They use the signup token returned by the API, then authenticate again with the new email and password. They run inside rollback transactions on `transportseva_employee_test` with sandbox SMS and email codes, fake private storage and outbound HTTP blocked. The driver journey starts with an existing synthetic carrier and registered driver record. The driver login itself is created through signup.

| Role | Acceptance checks |
|---|---|
| Shipper | Maps to customer, submits private business KYC, cannot post a load while approval is required and pending. A second fresh transporter cannot view the shipper's document. |
| Transporter | Submits private business KYC. Pending approval blocks both load posting and carrier applications when enforcement is enabled. |
| Truck owner | Submits private business KYC. Pending approval blocks carrier applications when enforcement is enabled. |
| Driver | Requires a phone-matched carrier invitation. Can open assigned trips after verification. Business dashboard and business KYC are forbidden. Document list stays empty until separate password-backed consent. Then the driver sees masked licence metadata with no downloads. |

All four roles request and verify a phone OTP, create a profile with a password, verify email and log in again. The suite checks the pending-profile block, password validation, dashboard denial before email verification, role-specific portal access and denial of the admin review list.

Business submissions require a document. The tests check private storage, masked PAN, absence of storage paths in the API response, owner download and denial of self-approval. The business KYC enforcement switch is explicitly enabled in these tests. Deployment policy remains a separate decision.

## Driver signup correction

The driver-specific routes previously omitted the main signup flow's invitation check. The tracked API route group now applies `RequireDriverInvitation` to both driver-specific OTP steps. Clients using `/api/driver/auth/signup/request-otp` or `/api/driver/auth/signup/verify-otp` must supply `driver_invitation_token` with the registered phone. Existing driver login is unchanged. The suite includes missing, mismatched and expired invitation cases and verifies signup leaves consent pending.

## Repeat locally

Use the designated isolated schema with uncached testing configuration in the API workspace.

```powershell
php vendor/bin/phpunit tests/Feature/FreshOnboardingAcceptanceTest.php tests/Feature/SignupOtpVerificationTest.php tests/Feature/AccountOnboardingTest.php tests/Feature/MarketplaceKycTest.php
```

Browser signup, external delivery, real identity verification and deployed storage remain unverified. The next acceptance journey should cover staff rejection, corrected submission, approval, private document access and marketplace access after approval using authenticated staff and customer sessions.
