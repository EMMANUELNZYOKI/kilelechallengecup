# TODO

## Initial safe interface structure
- [x] Create a responsive football-only portal and workspace for **Kilele Challenge Cup**, inspired functionally by the Diani Junior Cup site with original styling. Include tournament, academy, player registry, age-review, fixtures/results, and resource-centre surfaces. Mark illustrative content as sample/demo and use no real child records or certificate files.

## Public football tournament portal
- [ ] Complete the public-facing Kilele Challenge Cup portal for football academies across Kenya.
- [ ] Add real football event information, registration guidance, and published fixtures and standings when organizers provide official event details. Do not invent dates, fees, sponsors, contacts, or official information; keep illustrative content clearly marked as demo/sample.
- [ ] Roadmap pages include About, Categories, Academies, Fixtures, Results, Standings, Match Centre, Announcements, Contact, Login, and Register Academy. Public data must come only from approved records; unconfigured sections must show honest empty states.
- [x] Connect public editions, categories, approved academy profiles, published fixtures, approved published results, and announcements to the connected Supabase project using a checked-in migration, explicit select-only grants, and RLS policies. Public pages show loading, error, and empty states and never substitute invented records; public clients have no write access.

## Tournament setup and organizer operations
- [ ] Provide organizer tools to configure tournament editions, official dates, a day-by-day schedule, requirements, rules and regulations, categories, age cutoffs, fixtures, and the maximum number of teams allowed in each category. Use only organizer-approved tournament information.
- [ ] Configure registration deadlines and fees at **15,000/- per team/category** as supplied by the organizer. Show whether a team has paid by the deadline, and mark registration complete only after payment is confirmed. Late entry must cost more; the late-entry amount and actual deadlines are not yet supplied and must not be invented.
- [ ] Enforce the maximum team capacity for each category and allocate slots first-come, first-served. Before launch, define the authoritative slot-claim time and any payment-pending hold/expiry rules; do not oversubscribe a category.
- [ ] Build organizer tools to manage group stages, standings, schedules, fixtures, results, and competition rules using the configured tournament format.

## Academy and player management
- [ ] Let a coach/owner create an academy account from the landing page and then start team registration in the applicable categories. Actual account creation and registration submissions remain disabled in the safe prototype.
- [ ] Build academy accounts for managing academy details, teams, coaches, and player rosters.
- [ ] Preserve academy and player identities across annual editions while keeping each edition's team/player entries, rules, payments, matches, and results separate.
- [ ] Add application statuses, team registration review, player registration, bulk spreadsheet import, and downloadable approved squad/player-card outputs.

## Birth-certificate age-assurance workflow
- [ ] In a future safeguarded registration system, allow an authorized team to add each player by uploading a scan of the original birth certificate and a player photo. Actual child-data and image/document intake remain disabled in the safe prototype.
- [ ] Extract candidate player details and date of birth from an uploaded certificate, calculate age using the relevant tournament's configured cutoff date, and determine the corresponding category. Show the derived information for authorized human review; OCR is not proof of authenticity and must not automatically reject a child.
- [ ] Build an organizer review queue for flagged eligibility cases, with human decisions rather than automatic rejection.
- [ ] Apply role-based access and privacy protections to children's personal data. Use synthetic data in demonstrations and do not request or expose real child data in a demo.
- [ ] Keep actual document/photo intake and extraction disabled until private storage, access checks, consent and retention rules, and a human-review process are implemented.
- [ ] Add correction requests, duplicate-player review, audit trails, and clear distinctions between extracted data, human verification, and any trusted authenticity check.

## Match-day verification
- [ ] Before every match, provide the pitch coordinator with the registered team and match team list for verification. Record the verification outcome and any issue for the authorized tournament staff; do not expose child roster data publicly.

## Competition, disputes, progression, and awards
- [ ] Support group-stage results entry promptly after kick-off and display a clear disputed status while a result is under dispute, until authorized staff resolve it.
- [ ] Prevent a team with a confirmed malpractice finding from progressing. Record the authorized decision and its effect on progression; do not automatically treat an allegation as a finding.
- [ ] Show each team's transition out of the group stage and its competition pathway through the Main Cup, Plate, Bowl, or dropout route, continuing through to the winner stage, according to the approved tournament rules.
- [ ] Provide authorized data entry and display for Player of the Match, top scorers, and Best Goalkeeper awards.
- [ ] Add notifications, announcements, privacy-aware reports/exports, and historical edition views using approved records only.

## Payments, privacy, and production readiness
- [ ] Add payment-system integration only after the backend callback, idempotency, reconciliation, and secret-handling design is approved. Use a payment sandbox for testing; do not process live payments in the prototype.
- [ ] Before any production launch, complete role-isolation, child-data/privacy, payment, match/standings, dispute-resolution, and mobile-usability reviews. Keep all external service connections and real registration/payment workflows disabled in the safe prototype.
