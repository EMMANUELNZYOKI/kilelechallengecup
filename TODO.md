# TODO

## Initial safe interface structure
- [x] Create a responsive football-only portal and workspace for **Kilele Challenge Cup**, inspired functionally by the Diani Junior Cup site with original styling. Include tournament, academy, player registry, age-review, fixtures/results, and resource-centre surfaces. Mark illustrative content as sample/demo and use no real child records or certificate files.

## Public football tournament portal
- [ ] Complete the public-facing Kilele Challenge Cup portal for football academies across Kenya.
- [ ] Add real football event information, registration guidance, and published fixtures and standings when organizers provide official event details. Do not invent dates, fees, sponsors, or official information; keep illustrative content clearly marked as demo/sample.
- [ ] Roadmap pages include About, Categories, Academies, Fixtures, Results, Standings, Match Centre, Announcements, Contact, Login, and Register Academy. Public data must come only from approved records; unconfigured sections must show honest empty states.
- [x] Connect public editions, categories, approved academy profiles, published fixtures, approved published results, and announcements to the connected Supabase project using a checked-in migration, explicit select-only grants, and RLS policies. Public pages show loading, error, and empty states and never substitute invented records; public clients have no write access.

## Organizer tournament operations
- [ ] Build organizer tools to create tournaments, divisions, age rules and cutoff dates, schedules, fixtures, results, and standings.

## Academy and player management
- [ ] Build academy accounts for managing academy details, teams, coaches, and player rosters.
- [ ] Preserve academy and player identities across annual editions while keeping each edition's team/player entries, rules, payments, matches, and results separate.
- [ ] Add application statuses, team registration review, player registration, bulk spreadsheet import, and downloadable approved squad/player-card outputs.

## Birth-certificate age-assurance workflow
- [ ] Add private birth-certificate uploads for each player, accessible only to authorized users.
- [ ] Extract candidate player details and date of birth from an uploaded certificate, then calculate age using the relevant tournament's configured cutoff date.
- [ ] Flag eligibility concerns for authorized human review. OCR is not proof of document authenticity; never automatically reject a child.

## Organizer review and child-data privacy
- [ ] Build an organizer review queue for flagged eligibility cases, with human decisions rather than automatic rejection.
- [ ] Apply role-based access and privacy protections to children's personal data. Use synthetic data in demonstrations and do not request or expose real child data in a demo.
- [ ] Keep actual document intake and extraction disabled until private storage, access checks, consent and retention rules, and a human-review process are implemented.
- [ ] Add correction requests, duplicate-player review, audit trails, and clear distinctions between extracted data, human verification, and any trusted authenticity check.

## Competition, payments and communications roadmap
- [ ] Add configurable competition formats, groups, fixture generation, venues, assigned officials, match events, result approval, and rules-based standings.
- [ ] Add M-Pesa sandbox integration only after the backend callback, idempotency, reconciliation, and secret-handling design is approved; do not process real payments in the prototype.
- [ ] Add notifications, announcements, privacy-aware reports/exports, and historical edition views using approved records only.
- [ ] Before any production launch, complete role-isolation, child-data/privacy, payment sandbox, match/standings, and mobile usability reviews. Keep all external service connections disabled in the prototype.
