# Kilele Challenge Cup — implementation plan

## Product goal and source of truth

Build KILELE CHALLENGE CUP as a professional, responsive, multi-edition football tournament management platform for academies, schools, clubs and independent teams in Kenya. The complete user-supplied specification is preserved at `docs/complete-platform-requirements.md` and controls product behavior. The 22-module and four-interface breakdown is indexed in `docs/system-module-map.md`. The Diani Junior Cup is a workflow reference only; do not copy its brand, logo, content, imagery or exact visual design.

Keep the existing edition, category, academy, fixture, result and announcement public-read foundation where it remains compatible. Replace the current static/prototype-only account and registration roadmap with real modules in phases. Do not create fictitious users, academies, teams, players, fixtures, scores, payments or counts. Show database-backed zero/empty states when there is no real approved information.

## Design system

- **Design movement:** East African youth-football matchday editorial fused with a precise tournament command centre: tactile, competitive and organized rather than a generic SaaS dashboard.
- **Core principles:** fairness and trust first; match information readable at a glance; accessible, mobile-first utility; privacy by default.
- **Color philosophy:** deep charcoal gives the event authority and contrast, warm white/light grey keeps dense schedules legible, and vibrant orange/gold directs attention to registration, live play and verified status. Use charcoal `#171C19`, white `#FFFFFF`, and orange `#F28C28` as core tokens. This follows the latest full brief and supersedes the earlier emerald palette request.
- **Layout paradigm:** public pages read like an event programme with a bold photographic lead, editorial sections and schedule/score strips. Admin, coach and official workspaces use task-focused navigation, compact data tables, clear filters and contextual status panels. Avoid oversized empty dashboard cards and centralized cookie-cutter grids.
- **Signature elements:** full-bleed authentic football photography with charcoal overlays; orange matchday/competition rails and status markers; high-contrast fixture score strips with tabular numerals.
- **Interaction philosophy:** every workflow states its current status, next required action and responsible role. Keep registration multi-step with save/validation states; require review before sensitive decisions or publication; expose keyboard-operable controls and immediate, clear feedback.
- **Animation:** restrained page/section reveals and short hover/focus transitions only. Never animate scores, deadlines or status in ways that imply live data has changed without a database update. Respect reduced-motion preferences.
- **Typography system:** use Manrope for editorial/display headlines and Inter for forms, body copy and dense tables. Use tabular numerals for scores, dates and counts, with a mono numeral style only for IDs/references. Self-host or otherwise load the fonts reliably; maintain high legibility on mobile.
- **Brand essence:** “A fair, well-run Kenyan football cup built for the academies and teams shaping the next generation.” Personality: confident, fair, community-rooted.
- **Brand voice:** clear, direct, encouraging, operationally precise. Example CTA: “Register your academy”; status microcopy: “Documents received — awaiting age verification.” Do not use generic filler or announce dates/results not configured by organizers.
- **Wordmark/logo:** create an original Kilele wordmark paired with a simple rising-peak/football-pitch-line mark; it must work in one color, on charcoal, and as a small favicon. Do not approximate Diani's identity.
- **Signature brand color:** orange `#F28C28` as Kilele's own action/status accent against charcoal.

## Architecture and verified project state

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Lucide React and Recharts; use reusable components and clean typed modules.
- **Canonical identity:** Supabase Auth is the single application identity/session source specified by the brief. Do not use Manus OAuth/MySQL users for tournament accounts or maintain two competing identity systems. Admin privileges are invitation/operator-assigned, never self-selected; provision the first Super Administrator through a controlled one-time operator path after the organizer supplies the real account identity. Create no fake accounts.
- **Database and files:** Supabase PostgreSQL with additive migrations, foreign keys/constraints/indexes, explicit RLS, private Supabase Storage and an audit trail. Browser queries/writes are allowed only where database policies enforce them. Supabase Edge Functions handle trusted privileged actions such as payment callbacks, notifications, OCR orchestration and controlled exports. No service-role or provider secret in browser code.
- **Hosting:** the brief explicitly names Vercel. The current project is bound to Manus WebDev (`wdp_9edc0729dc60141c1fe55584`), canonical repository provider is Manus, Manus Server and MySQL features are enabled, and auto-publish is false. Continue implementation in this sandbox without enabling publication. Vercel is the production hosting target; migrate/connect when deployment credentials and project settings are available, but do not publish or change the canonical remote without authorization. Keep legacy Manus user/database code unused for tournament identity until migration and removal are complete.
- **Connected Supabase:** project `xahxjdoptgaizcyltfig` is healthy. Additive migrations `core_security_foundation` (`20261125215434`) and `scope_helper_hardening` (`20261125215839`) are applied. Existing public-content tables remain intact; new profile/application/membership/team/category-entry/role/audit tables are empty, RLS-enabled and have no API grants/policies. Four Storage buckets are private with no upload/download policies. The role helper fails closed unless a scoped resource ID is supplied; match-official authorization remains disabled until per-match assignment records exist. No account or personal record was created.
- **Data shape:** edition-scoped tournament operations with distinct academy ownership/membership, team/category entries, roster identities, confidential documents, payments, groups/fixtures, assigned officials, match events/results/disputes, derived standings, awards, published resources, notification records and audit events. Store private child/guardian details separately from public profiles.

## Repository and module responsibilities

- `client/src/pages/` — public tournament pages and role-specific academy, official and administrator views.
- `client/src/components/` — shared navigation, responsive workspace shells, forms, data tables, status controls, score strips and match centre.
- `client/src/lib/` — browser-safe Supabase client, validated queries, policies-aware data access and shared schemas.
- `supabase/functions/` — trusted callbacks/workflows for payments, messaging and OCR orchestration; audit every privileged path.
- `server/` — existing starter-only Manus OAuth/tRPC/MySQL modules during transition; remove or isolate after tournament flows use Supabase Auth and the selected deployment no longer needs them.
- `supabase/migrations/` — additive, versioned PostgreSQL schema, constraints, functions, grants and RLS policies.
- Supabase Storage policies — private player documents/photos, academy logos and separately publishable tournament resources.
- `docs/` — authoritative requirements, decisions, architecture and security review records.

## Phased delivery

1. **Approved architecture and organizer inputs:** architecture/design approved by the organizer. Collect official tournament dates/venue/registration deadline, age cutoffs, category caps/payment holds, late surcharge, child-data consent and retention/deletion, M-Pesa provider/reconciliation settings, verified public details and the real initial Super Administrator identity. Supabase Auth is the selected sole application identity provider, Vercel is the requested production hosting target, and KES 15,000/category remains the initial editable fee. No live intake or publication in this phase.
2. **Schema and security foundation:** add normalized multi-edition core tables, indexes, constraints, role/membership/assignment relationships, audit events, RLS and tests for anon, super administrator, tournament administrator, academy administrator, coach/team manager and match official. Test academy-to-academy isolation and protect public read-only policies. No fabricated records.
3. **Configurable tournament operations:** draft-only admin configuration for editions, categories, rules, fees, deadlines, capacity, venues, format, points and tie-breaks; initialize the requested category choices (U7, U9, U11, U13, U15, U17, U19 and Open) as configurable settings without inventing cutoff dates or other unspecified rules.
4. **Public portal:** real approved/configured homepage data, tournament details, category filtering, academy directory, announcements, match centre, fixtures/results, automatically derived standings, previous editions/highlights when data exists, and honest no-data states. Never expose private fields.
5. **Academy onboarding and team entry:** account creation, academy application reference and review lifecycle, scoped academy dashboard, team creation, category entries, capacity/first-come rules, acknowledgements and notification delivery. Test role and tenant isolation before opening submissions.
6. **Player registration and safeguarding:** minimize data; implement guardian consent, private uploads, database/storage RLS, per-player roster, bulk workflow, DOB-based eligibility against configured cutoff, document extraction as candidate data, duplicate review, manual decisions, correction requests, player IDs/references, retention/deletion and audit history. OCR is not authenticity proof or an automatic adverse decision. Only after security and safeguarding review, activate real document/photo intake.
7. **Payments:** configurable fees and deadlines; retain KES 15,000/category as the current organizer-provided starting value, not a hardcoded UI constant; late entry costs more once authorized. Implement verified provider transactions, callbacks, idempotency, reconciliation, manual authorized verification, statuses, receipts and payment-aware slot rules. Sandbox only until live-payment approval.
8. **Competition and match operations:** group/league/round-robin/knockout formats, conflict-free fixtures, officials, match lists and pitch-coordinator checks, live match events, disputed/corrected-result process, standings, automatic qualification and Main/Plate/Bowl/Drop Out paths, stats and requested award workflows.
9. **Documents, notifications and reporting:** organizer publishing, confidential resource access, in-app/email notices, future WhatsApp extension, reports and PDF/Excel exports with role- and field-level access protections.
10. **Production readiness:** mobile/desktop/tablet review, end-to-end role isolation, public RLS regression checks, child-data safeguarding and retention review, payment sandbox/reconciliation testing, dispute/match/standings validation, accessibility and authorized deployment/handoff. Publishing remains separate and requires the user's explicit request.

## Constraints and open decisions

- No real account, child-data, certificate/photo upload, OCR or payments until authentication, access controls, consent, retention/deletion, human review and tests are implemented.
- Never expose birth dates, ID documents, guardians, emergency/medical/safeguarding details or private payment records publicly.
- Never treat uploaded payment screenshots as proof of payment. Only verified transaction evidence or an authorized administrator decision can mark paid.
- No hardcoded dates, venue, deadlines, sponsors, contacts, event statistics, results or rule details. Configurable initial categories are specified by the brief; exact eligibility cutoffs and many competition values are not.
- The brief's configurable categories and payment fields are admin data, not constants scattered through frontend code. Preserve KES 15,000/category from the user's earlier explicit instruction as the initial editable fee.
- Keep migrations additive and inspect the actual connected Supabase project/migration state before any application. Do not run destructive SQL, seed demo data, or alter live records during development.
- A target Vercel deployment is specified, but current project hosting is Manus-managed. Do not switch remotes, deploy or publish without separate setup and authorization.
