# Four-way booking regression · 19 December 2026

All four journeys passed in visible Chrome against the local Angular app,
Laravel API and MariaDB database. The [suite](booking-full-matrix.spec.ts)
used five existing QA accounts and four fresh labelled loads. The local
run identifier was `20261122-20261219a`. Its prefix identifies the original
fixture family. The private manifest stays in the ignored local runtime folder.

| Poster → carrier | Load | Booking | Advance | Mid-trip | Final | Confirmed gross |
|---|---|---|---:|---:|---:|---:|
| Shipper → truck owner | LD-000090 | TS-RHDYBTBKNA | ₹6,800 | ₹2,000 | ₹8,200 | ₹17,000 |
| Shipper → transporter | LD-000091 | TS-E4WRJHGS5N | ₹7,400 | ₹2,000 | ₹9,100 | ₹18,500 |
| Transporter → truck owner | LD-000092 | TS-5COZRMVFFN | ₹7,200 | ₹2,000 | ₹8,800 | ₹18,000 |
| Transporter → transporter | LD-000093 | TS-KC8EZVVGLF | ₹8,000 | ₹1,000 + ₹1,000 | ₹10,000 | ₹20,000 |
| **Total** | | | **₹29,400** | **₹8,000** | **₹36,100** | **₹73,500** |

Each journey covered posting, three applications, negotiation, acceptance,
commercial terms, mock tokens, vehicle and driver assignment, loading,
dispatch, the tracking link, delivery, owner approval and freight confirmation.
Both parties could reopen the trip. An unsuccessful applicant could not
read the booking or direct-payment records.

The first run stopped at dispatch because the old fixture omitted the LR.
The suite now issues a synthetic LR through the API, records delivery
through the browser and obtains owner approval of the final POD. The first
journey resumed from the saved booking and advance. The resumed suite
reported four passes in 19.7 minutes.

A read-only database check found four completed bookings, each with one
accepted and two rejected applications, two paid token roles and confirmed
receipts equal to gross freight. The 13 receipts totalled ₹73,500. The saved
API results showed 100 cartons received per load, four approved PODs and
zero unpaid or disputed balance on every booking.

The run used synthetic documents and transfer records. It did not move money,
verify physical deliveries or test live GPS hardware. Signup, bank onboarding
and additional exception scenarios were outside this four-case run.
