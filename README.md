# Kilele Challenge Cup

A responsive, database-driven football tournament management platform for Kenyan academies, schools, clubs and independent teams. The organizer's complete product specification is at [`docs/complete-platform-requirements.md`](docs/complete-platform-requirements.md); the 22-module/four-interface overview is in [`docs/system-module-map.md`](docs/system-module-map.md); recent portal/payment decisions are recorded in [`docs/portal-workflows-and-owner-clarifications.md`](docs/portal-workflows-and-owner-clarifications.md); the phased implementation/design plan is in [`plan.md`](plan.md), with detailed outcome criteria in [`TODO.md`](TODO.md).

## Development commands

- `pnpm dev` starts the development server (default port 3000; honors `PORT`).

- `pnpm build` / `pnpm start` build and serve `dist/index.js` and `dist/public/`.
- `pnpm check` and `pnpm test` run TypeScript diagnostics and application tests.
- Existing `pnpm db:migrate` / `pnpm db:push` scripts are for the starter's Drizzle/MySQL schema only; they do not apply Supabase PostgreSQL migrations.

## Current architecture and status

The public content portal reads published editions, categories, approved academy profiles, fixtures, approved results and announcements from the connected Supabase project using a browser-safe publishable key. Public content remains protected by select-only RLS policies.

Additive Supabase migrations `core_security_foundation` and `scope_helper_hardening` now establish empty, RLS-enabled tables for user profiles, academy applications, memberships, teams, team-category entries, role assignments and audit events. API roles have no table grants or policies for these tables, so those workflows are intentionally unavailable. The scoped-role helper fails closed without the relevant edition/academy/team ID; Match Official authorization remains disabled until individual match assignments exist.

Four empty Supabase Storage buckets have been created as private: `academy-logos`, `player-photos`, `player-verification-documents` and `tournament-resources`. No upload/download policies are installed yet. There are no registered user accounts, academy applications, teams, players, child documents, payment transactions or demo records.

The starter still contains Manus OAuth, Express/tRPC and Drizzle/MySQL infrastructure, but it is not the target tournament identity/database architecture. Supabase Auth is the selected single identity provider for future tournament workflows. Never put Supabase service-role or payment-provider credentials in browser code.

The public navigation now links to a Portal Access hub and dedicated Academy, Administration and Match Official portal overview pages. These are informational entry points only; sign-in, account creation, dashboards and data-entry workflows remain disabled until Supabase Auth and scoped authorization are implemented.

## Hosting and publication

Vercel is the production hosting target specified by the organizer. Development remains in the current Manus WebDev workspace while deployment access is configured. The site is unpublished and auto-publish is off; do not deploy or publish without the user's explicit request.

`VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` may override the public Supabase client configuration. Do not expose secrets. Existing `/manus-storage/` assets are served by the platform; do not add a second storage proxy.
