# Kenya Football Academy Tournament Platform (Working Title)

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

## Kilele safe-prototype data boundary

Published public editions, categories, approved academy profiles, fixtures, approved results, and announcements use the connected Supabase project through the browser-safe `sb_publishable_` key. `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` may override the project defaults at build time. The checked-in schema migration grants public roles read-only access and applies row-level security; it creates no player, guardian, birth-certificate, login-submission, or payment tables. Do not add a service-role key to client code. Real child-data intake, certificate upload/OCR, sign-in submissions, and live M-Pesa remain disabled.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.
