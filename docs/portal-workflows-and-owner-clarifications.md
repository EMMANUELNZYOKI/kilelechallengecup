# Portal workflows and owner clarifications

**Recorded:** 2026-11-27
**Status:** Approved product direction; implementation pending. The complete organizer specification remains at [`complete-platform-requirements.md`](complete-platform-requirements.md), and the module inventory is in [`system-module-map.md`](system-module-map.md).

## Four interfaces and access flow

The public website is the open entry surface: anyone can view published tournament information, categories, approved academies, fixtures, results and other approved public content. “Everything on the front end” means the public-facing content that has been approved for publication; it does not include player birth dates, identity documents, guardian contacts, private academy records or administrator data.

The site should present a clear Academy Portal registration/login entry. An academy representative can self-register an account and submit the academy, school, club or independent-team application for review. While pending, the applicant can sign in to check application status and respond to a request for information. Only after the Super Administrator/authorized administrator approves the organization should tournament team/player entry become available. Academy Administrators, Coaches and Team Managers receive only the academy/team access actually assigned to them.

The Administration Portal is for the system owner as Super Administrator and for authorized Tournament Administrators. The owner's Super Administrator account is provisioned through a controlled operator process and may also hold Tournament Administrator duties. The Super Administrator can see system-wide records and real aggregate metrics, including academy totals and per-academy assigned coaches/managers. Tournament Administrators receive the tournament/edition scope delegated to them. Authorized administrators review academy applications and set an explicit outcome (approved, rejected or more information required); they also create/approve Match Official accounts and maintain match assignments. No administrator role is self-selected through public signup.

The Match Official Portal is managed by authorized administrators. Officials do not self-register: an authorized administrator creates or approves the official account, then assigns one or more individual matches. Officials can access only those assigned matches, with permissions limited to allowed team-sheet checks, match events and result entry. No official receives broad academy or tournament administration access by virtue of being an official.

Use Supabase Auth as the single Kilele identity provider. The three private portals may share one secure sign-in flow, followed by role- and assignment-based routing to the appropriate workspace; portal labels or hidden frontend controls are not security boundaries. Enforce permissions in PostgreSQL RLS and trusted backend functions, with tests for cross-academy, cross-edition and unassigned-match denial. Do not create the owner's account until the real identity/contact needed for controlled bootstrap is provided.

## Tournament lifecycle

The connected workflow is academy application → team/category entry → player registration and private certificate/photo upload → OCR candidate extraction → human verification and age eligibility → player approval/ID → payment and registration confirmation → competition/group/fixture generation → assigned-official match operations → approved results, standings, progression and reports.

The player's date of birth and configured edition cutoff determine eligibility; OCR only supplies candidate fields and must not authenticate a document or automatically produce an adverse decision. Guardian consent, private storage, access audit and retention/deletion rules must be implemented before accepting live child documents. Disputed results remain blocked from progression until resolved by an authorized decision.

## Payment provider decision

The owner has selected **Paystack as the intended payment provider** for the initial payment integration, replacing the earlier M-Pesa/Daraja assumption. Before implementation, verify the currently available Paystack business/account configuration, Kenyan currency and payment methods (including whether M-Pesa is supported for this account), callbacks and reconciliation behavior. Keep the configurable initial fee at KES 15,000 per category. Do not set an unspecified late surcharge, create live transactions or mark registrations paid until provider verification, sandbox testing, slot-hold rules and authorized reconciliation are in place.

## Implementation status

This is not yet an operational login/registration/payment system. At this clarification date, Supabase Auth UI/session flows, role-assignment workflows, operational RLS grants/policies, per-match assignment records, academy onboarding, child-data workflows and payment integration remain unimplemented. Existing workflow tables are empty and inaccessible to API roles; private buckets have no upload/download policies. Do not create fake users or records or activate real child-data intake/live payments before security and safeguarding gates pass.
