# TODO

## Initial safe interface structure
- [x] Create a responsive football-only public portal and workspace structure inspired functionally by the Diani Junior Cup site, with original placeholder styling and no final brand name. Include tournament, academy, player registry, age-review, fixtures/results, and resource-centre surfaces. Mark all illustrative content as sample/demo and use no real child records or certificate files.

## Public football tournament portal
- [ ] Build a public-facing portal for a football-only tournament system serving academies across Kenya, using the Diani Junior Cup website as a functional/structural reference while keeping branding original and the final product name undecided until the user provides it.
- [ ] Provide real football event information, registration guidance, and published fixtures and standings. Do not invent actual tournament dates, fees, sponsors, or official event details; mark any illustrative content as demo/sample.

## Organizer tournament operations
- [ ] Provide organizer tools to create tournaments, divisions, age rules and cutoff dates, schedules, fixtures, results, and standings.

## Academy and player management
- [ ] Provide academy accounts for managing academy details, teams, coaches, and player rosters.

## Birth-certificate age-assurance workflow
- [ ] Support private birth-certificate uploads for each player, with access restricted to authorized users.
- [ ] Extract candidate player details and date of birth from each uploaded certificate, then calculate age using the relevant tournament's configured cutoff date.
- [ ] Flag eligibility concerns for authorized human review. OCR output is not proof of document authenticity; do not automatically reject a child.

## Organizer review and child-data privacy
- [ ] Provide an organizer review queue for flagged eligibility cases, with human decisions rather than automatic rejection.
- [ ] Apply role-based access and privacy protections to children's personal data. Use synthetic data in demonstrations and do not request or expose real child data in a demo.
- [ ] Keep actual document intake/extraction disabled in the initial demonstration until private storage, access checks, consent/retention rules, and a human-review process are implemented.
