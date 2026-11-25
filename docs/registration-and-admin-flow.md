# Kilele Challenge Cup — coach registration and super-admin flow

## Coach / academy workflow

1. The coach or academy owner creates an account from the landing page and signs in to a private academy workspace.
2. The coach creates or manages the academy profile, adds its team(s), and selects the football categories it intends to enter.
3. For each player, the coach uploads a scanned original birth certificate. The planned system extracts player details and date of birth, calculates age against the official cutoff, and determines the eligible category. Exceptions or uncertain extraction should be flagged for authorized review rather than silently accepted.
4. The coach captures or uploads the player's photo and associates it with the verified player record for later identity and matchday checks.
5. Entry is KES 15,000 per category. Late entry costs more; the surcharge, deadlines and category limits remain to be confirmed. Category slots are intended to be capped and allocated first-come under published rules.
6. Registration is complete only when the required player verification and category payment are confirmed.

## Super-admin oversight

A private, role-restricted super-admin console should let the tournament owner see a live summary of academy accounts, teams created, categories selected per academy/team, category capacity and remaining slots, registration/verification state, and paid versus unpaid status by deadline. The owner should be able to inspect records needed to administer the tournament, while coaches see only their own academy's workspace. Administrator functions must not be exposed through a public route or coach account.

## Safe current state

The current website is informational only. The landing page may direct coaches to the `/login` and `/register-academy` information pages, but neither page has an active form. Do not create demo users, sample academies, sample players, child-data records, certificate/photo uploads, OCR jobs, payment flows, or an admin dashboard with fabricated counts. Enable those workflows only after the user explicitly requests testing and the authentication, access controls, storage, review process and payment handling are ready.

## Decisions still needed before activation

Confirm the official age bands and cutoff dates, certificate-extraction and manual-review rules, data access and retention/deletion policies for children's records, categories and team caps, entry deadlines and late-entry surcharge, payment provider and reconciliation rules, and super-admin account/role assignment.