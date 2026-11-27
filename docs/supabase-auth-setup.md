# Supabase Auth and portal setup

## Academy account flow

The public `/portal?portal=academy` route uses the project's Supabase publishable key only. Supabase Auth handles email/password sign-up, email confirmation, sign-in, sign-out and password-reset email. The database creates a private profile row; a signed-in user may submit adult organization/contact details. Applications remain pending until a Super Administrator reviews them through the database RPC. Approval creates the academy, an owner membership and a scoped `academy_admin` role. It does not create teams, players, child records, documents, uploads, payments or tournament entries.

## Redirect configuration required before email links work

In Supabase Dashboard → Authentication → URL Configuration, set the **Site URL** to the chosen canonical website origin after that origin is decided. Add exact redirect URLs for the canonical site's `/portal` path and each intended development/Preview origin. Supabase sign-up, reset-password and Match Official invitation links return to `/portal?portal=academy` or `/portal?portal=official`; Supabase rejects redirect targets not on the allowlist. Do not treat the temporary Manus Preview origin as a production site URL. Keep the site unpublished until explicitly requested.

The deployed `invite-match-official` function also requires the Edge Function environment variable `PORTAL_ORIGIN` to equal the exact approved HTTPS origin (scheme and host, no trailing slash). Until the user selects and configures that origin and its Auth redirect allowlist, the invitation endpoint fails closed with `portal_origin_not_configured`.

## Match Official invitations

The `invite-match-official` Supabase Edge Function requires a valid Supabase JWT (`verify_jwt=true`) and uses the platform-provided `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` only server-side. It verifies the caller's Super Administrator or edition-scoped Tournament Administrator role, invites an email, and then calls the database-checked `assign_match_official` RPC. The RPC records the assignment and audit event; Match Officials can read only assigned fixtures. The Edge Function has no client-exposed service-role key.

The invitation redirect and CORS origin must exactly match `PORTAL_ORIGIN`, and the redirect must also be on the Supabase Auth allowlist. Do not configure wildcard production redirects. The function does not create users until an authorized administrator intentionally sends an invitation from the Administration Portal.

## Initial Super Administrator

No initial administrator account is created or assigned by this project migration. After the organizer supplies the real account identity, a trusted operator must verify that identity and assign the `super_admin` role once through a controlled operator-only procedure; never add a public sign-up role selector or expose client writes to `user_role_assignments`.

## Scope and implementation limits

Tournament Administrators receive only edition-scoped fixture, team, academy and category-entry reads. Match Officials receive only assigned fixtures and match-result reads. Academy accounts can read their own application status and approved academy/team scope. Player data, birth certificates, photos, OCR, guardian data, payment processing and roster workflows remain out of scope and are not enabled by these Auth changes.
