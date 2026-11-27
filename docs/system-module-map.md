# Kilele Challenge Cup — system module map

This map captures the organizer's concise module/workspace architecture. The complete platform requirements remain authoritative in [`complete-platform-requirements.md`](complete-platform-requirements.md), and implementation decisions and sequencing remain in [`../plan.md`](../plan.md). These are planned modules, not a statement that all workflows are already implemented or safe to activate.

## The 22 system modules

| No. | Module | Main purpose |
| ---: | --- | --- |
| 1 | Public Website & Content Management | Public tournament website and information. |
| 2 | Tournament Edition Management | Manage annual editions such as 2026, 2027 and 2028. |
| 3 | User Authentication & Role Management | Login, accounts, permissions and access control. |
| 4 | Academy Registration & Management | Academy applications, approval and profiles. |
| 5 | Team Registration & Management | Register teams and manage team details. |
| 6 | Player Registration & Management | Individual and bulk player registration. |
| 7 | Birth Certificate OCR & Data Extraction | Extract player details from uploaded certificates. |
| 8 | Player Verification & Age Eligibility | Verify identity, check age and detect duplicates. |
| 9 | Player Identification & Cards | Generate Kilele Player IDs, player cards and squad lists. |
| 10 | Categories & Tournament Rules | Configure age groups, gender, fees and eligibility. |
| 11 | Competition & Group Management | Manage competition formats and groups. |
| 12 | Fixture Scheduling | Generate and manage match schedules. |
| 13 | Venue Management | Manage tournament playing venues. |
| 14 | Match Official Management | Assign referees and other match officials. |
| 15 | Match Management & Reporting | Record goals, cards, substitutions and match reports. |
| 16 | Live Match Centre | Display live scores and match events. |
| 17 | Results, Standings & Statistics | Calculate league tables and player statistics. |
| 18 | Payment Management (Paystack) | Verified payment initiation, tracking and receipts; supported Kenya payment methods must be confirmed for the configured merchant account. |
| 19 | Notifications & Communication | In-app notifications and communication. |
| 20 | Reports & Exports | Generate PDF and Excel reports. |
| 21 | Sponsors, Announcements & Documents | Manage sponsors, news and tournament documents. |
| 22 | Audit Logs & System Settings | Track administrative activities and configure the platform. |

## Four main system interfaces

1. **Public Website** — visitors, supporters, academies and the general public; displays only approved, publishable information.
2. **Academy Portal** — academy administrators, coaches and team managers; scoped to their approved academy and assigned teams.
3. **Administration Portal** — Super Administrators and Tournament Administrators; access is permission- and assignment-based.
4. **Match Official Portal** — referees and authorized match officials; access is restricted to individually assigned matches.

## Core workflow across modules

Academy Registration → Team Registration → Player Registration & Birth Certificate Upload → OCR Extraction, Verification & Age Eligibility → Player Approval & Kilele Player ID → Paystack Payment & Registration Confirmation → Competition, Groups & Fixture Generation → Match Management, Live Scores & Results → Standings, Statistics & Tournament Reports.

Modules share the Supabase database but must not share unrestricted access. Apply least privilege and tenant/resource-scoped RLS; keep child identity documents and guardian data private; require guardian consent and human review for verification decisions. OCR produces candidate information and is not proof of authenticity or grounds for automatic adverse decisions. Payment completion depends on verified provider evidence or a separately authorized, audited decision. Do not accept real child records, uploads or live payments until their security and safeguarding workflows are ready.

Implementation is phased. The current database has an additive, empty security foundation; new operational tables have no API grants or policies, private Storage buckets have no upload/download policies, and the registration, OCR, payment, match-official and other role-based workflows are not yet active. Match Official access must remain denied until per-match assignments and corresponding RLS tests are implemented.
