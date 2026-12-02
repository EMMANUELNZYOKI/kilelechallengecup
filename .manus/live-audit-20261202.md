# Live Kilele portal audit — 2026-12-02

Supabase project: `xahxjdoptgaizcyltfig`.

Findings:
- Live edition `edition-1-2027` is published.
- Live categories include 10 records, all `competition_status = active` and `is_published = true`; the public REST query returns them.
- The Academy Portal `register-category` UI currently renders its form only when both `data.teams.length` and `data.categories.length` are truthy, so published competitions are hidden when an academy has no squad. `client/src/pages/AcademyPortalDashboard.tsx`.
- Live `public_tournament_standings` returns zero rows because there are no fixtures/results yet. The view is defined in `supabase/migrations/20261130140000_global_official_reporting_and_announcements.sql` and ranks approved results only.
- Live `register_match_official(...)` is missing from `pg_proc`, while `list_match_officials()` exists. The deployed `provision-match-official` Edge Function calls `register_match_official` after Auth user creation, causing provisioning to fail and roll back the created Auth user.
- Deployed Edge Functions: `invite-match-official`, `provision-match-official`, both active.
- Applied migrations include the official reporting core, compatibility migrations, global official reporting, and fixture scheduled-end compatibility.
- Live Supabase issues include security-definer view warnings and broad authenticated security-definer RPC warnings; do not weaken RLS while repairing workflows.
