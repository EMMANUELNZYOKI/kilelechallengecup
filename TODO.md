# TODO

## Initial safe interface structure
- [x] Create a responsive football-only portal and workspace for **Kilele Challenge Cup**, inspired functionally by the Diani Junior Cup site with original styling. Include tournament, academy, player registry, age-review, fixtures/results, and resource-centre surfaces. Mark illustrative content as sample/demo and use no real child records or certificate files.

## Public football tournament portal
- [ ] Complete the public-facing Kilele Challenge Cup portal for football academies across Kenya.
- [ ] Add real football event information, registration guidance, and published fixtures and standings when organizers provide official event details. Do not invent dates, fees, sponsors, or official information; keep illustrative content clearly marked as demo/sample.

## Organizer tournament operations
- [ ] Build organizer tools to create tournaments, divisions, age rules and cutoff dates, schedules, fixtures, results, and standings.

## Academy and player management
- [ ] Build academy accounts for managing academy details, teams, coaches, and player rosters.

## Birth-certificate age-assurance workflow
- [ ] Add private birth-certificate uploads for each player, accessible only to authorized users.
- [ ] Extract candidate player details and date of birth from an uploaded certificate, then calculate age using the relevant tournament's configured cutoff date.
- [ ] Flag eligibility concerns for authorized human review. OCR is not proof of document authenticity; never automatically reject a child.

## Organizer review and child-data privacy
- [ ] Build an organizer review queue for flagged eligibility cases, with human decisions rather than automatic rejection.
- [ ] Apply role-based access and privacy protections to children's personal data. Use synthetic data in demonstrations and do not request or expose real child data in a demo.
- [ ] Keep actual document intake and extraction disabled until private storage, access checks, consent and retention rules, and a human-review process are implemented.
