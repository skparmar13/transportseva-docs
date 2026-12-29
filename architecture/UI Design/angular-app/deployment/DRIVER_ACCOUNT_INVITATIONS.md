# Driver account invitations and trip access

As of 29 December 2026, clients using the driver-specific API must send
`driver_invitation_token` with the matching phone on both signup OTP requests
and verification. See the [acceptance report](../audit/FRESH_ONBOARDING_2026-12-29.md).

Implemented locally on 16/12/2026. This is an operational read flow, not driver
authority to change a booking, upload POD evidence or receive freight payments.

1. The Truck Owner or Transporter registers the driver under My Drivers, then
   opens that driver's details and chooses **Create driver invitation**.
2. The carrier confirms their password and declaration, and privately shares
   the displayed invitation code. Codes expire after 24 hours. They are never
   placed in URLs, notification bodies or ordinary link-list responses.
3. An existing verified Driver logs in. A new Driver uses
   `/auth/driver-signup` with the invitation and the registered mobile number,
   verifies phone OTP, completes Profile, and verifies email.
4. The Driver opens **Carrier links**, chooses **Accept carrier invitation**,
   and confirms the invitation, current password and declaration. Signup and
   phone matching alone do not grant trip access.
5. **Assigned Trips** shows the Driver's current permitted booking assignments.
   **Trip History** and **POD Status** initially filter completed assignments.
   Notification **Open** actions select the exact trip or account link.

Only a consented account link plus the canonical carrier and registered driver
assignment grants access. Acceptance captures already active assignments, while
later assignments save the accepted account-link identity. Older closed trips
are excluded. Granted assignments remain visible after completion while that
same link remains active. A replacement driver, revoked link, inactive record,
changed verified mobile or lost verification removes access. Starting a new
link does not reopen closed history belonging to an earlier link.

The Driver can read route, material, assigned vehicle/driver, operational
timestamps and POD status. Freight, payment balances, private delivery findings,
KYC, POD metadata and original evidence downloads remain restricted. Booking
actions stay with the existing authorised parties. Driver Dashboard redirects
to Assigned Trips; the legacy sample dashboard is no longer the landing page.

Either the carrier or the linked Driver can end their own link with a reason,
current password and declaration. A Driver can decline a pending invitation.
Ending access retains the physical assignment and immutable consent history;
it does not cancel the booking or replace its physical driver.

Only additive migrations are used: `driver_account_links` and
`driver_account_link_events`. Invitation secrets are hashed/encrypted, accepted
identity cannot be reassigned, and terminal links/events cannot be deleted by
the model workflow. Invitation retries use an idempotency key and an active-link
unique constraint; notification failures roll back the associated consent action.

See [the local test report](../e2e/DRIVER_TRIPS_RUN_2026-12-16.json).
