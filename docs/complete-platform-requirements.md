# PROJECT: KILELE CHALLENGE CUP – COMPLETE FOOTBALL TOURNAMENT MANAGEMENT PLATFORM

## 1. PROJECT OVERVIEW

Build a professional, modern, fully functional football tournament website and management system called **KILELE CHALLENGE CUP**.

The platform should be inspired by the structure, registration workflow and tournament management experience of:

https://www.dianijuniorcup.space/

Use the reference website to understand the tournament organization, academy registration, player registration, age categories, tournament information, fixtures, results and competition management.

IMPORTANT: Do not copy the Diani Junior Cup branding, logo, content, images or exact website design. Create a unique identity for Kilele Challenge Cup.

This is not just a static website. It must be a complete database-driven tournament management system that allows different football academies, schools, clubs and independent teams to register for competitions.

The system must support the complete tournament lifecycle, from initial academy registration to player verification, fixture generation, match reporting, standings, knockout stages and tournament completion.

**Technology stack:**
- Frontend: React + Vite
- Language: TypeScript
- Styling: Tailwind CSS
- UI components: shadcn/ui
- Backend: Supabase
- Database: Supabase PostgreSQL
- Authentication: Supabase Auth
- File storage: Supabase Storage
- Icons: Lucide React
- Charts: Recharts
- Hosting: Vercel

Build a responsive application for desktop, tablets and mobile devices.

## 2. BRAND IDENTITY AND DESIGN

Brand name: KILELE CHALLENGE CUP

Create a strong, professional football tournament identity.

Design direction:
- Premium football competition aesthetic.
- Deep navy or dark charcoal as the primary colour.
- Gold or vibrant orange as the accent colour.
- White and light grey for readable content areas.
- Bold football-inspired typography.
- High-quality football photography.
- Professional cards, tables, badges and dashboards.
- Smooth transitions and subtle animations.

The website should feel like an established football competition with professional organization.

Create:
- Kilele Challenge Cup logo placeholder.
- Tournament branding.
- Custom favicon.
- Consistent navigation.
- Professional footer.
- Mobile navigation menu.

Do not use generic SaaS dashboard templates for the public website.

## 3. PUBLIC WEBSITE

Create the following public-facing pages.

### A. Homepage

The homepage should include:

1. Hero section with Kilele Challenge Cup branding.
2. Large football tournament background image.
3. Tournament slogan.
4. Tournament year and location.
5. Tournament registration announcement.
6. Registration deadline.
7. Register Your Academy button.
8. Explore Tournament button.
9. Tournament countdown.
10. Tournament statistics:
   - Registered academies.
   - Registered teams.
   - Registered players.
   - Age categories.
11. About Kilele Challenge Cup.
12. Tournament categories.
13. How to participate.
14. Tournament format.
15. Sponsors and partners.
16. Latest tournament announcements.
17. Previous tournament highlights.
18. Contact information.
19. Professional footer.

All tournament information must be configurable through the administrator dashboard.

### B. About the Tournament

Display:
- Tournament history.
- Tournament objectives.
- Mission and vision.
- Tournament organizers.
- Competition philosophy.
- Player development objectives.
- Fair play and sportsmanship.

### C. Categories

Create a dedicated page showing all available football age categories.

Initial configurable categories:

- Under 7
- Under 9
- Under 11
- Under 13
- Under 15
- Under 17
- Under 19
- Open category

Support boys, girls and mixed categories where applicable.

Administrators must be able to add, edit, deactivate or remove categories.

Each category should have configurable:
- Minimum and maximum age.
- Gender.
- Minimum squad size.
- Maximum squad size.
- Match duration.
- Ball size.
- Competition format.
- Registration fee.

Do not hardcode these values throughout the application.

### D. Tournament Information

Create pages for:
- Tournament rules and regulations.
- Registration requirements.
- Player eligibility.
- Age verification.
- Competition format.
- Disciplinary procedures.
- Awards and trophies.
- Frequently asked questions.
- Contact information.

### E. Participating Academies

Display approved participating academies with:
- Academy logo.
- Academy name.
- Location.
- Registered categories.
- Number of registered teams.

Only approved academies should appear publicly.

### F. Fixtures and Results

Create a dedicated match centre containing:
- Upcoming matches.
- Today's matches.
- Live matches.
- Completed matches.
- Match results.
- Group standings.
- Knockout fixtures.

Allow visitors to filter by age category, group, date and team.

### G. Tournament Standings

Display automatically calculated league tables.

Include:
- Position.
- Team.
- Matches played.
- Wins.
- Draws.
- Losses.
- Goals scored.
- Goals conceded.
- Goal difference.
- Points.

Standard points:
- Win = 3 points.
- Draw = 1 point.
- Loss = 0 points.

Tie-breakers must be configurable, with goal difference, goals scored, head-to-head and fair play available.

## 4. ACADEMY AND TEAM REGISTRATION

This is one of the most important modules.

Create a complete registration workflow for football academies and independent teams.

### Initial Academy Registration

Create a registration form containing:

- Academy or club name.
- Academy logo.
- Academy registration number (optional).
- Country.
- County.
- Town.
- Physical location.
- Contact person's full name.
- Contact person's phone number.
- Email address.
- Alternative contact number.
- Website or social media (optional).
- Categories the academy intends to participate in.
- Number of teams entering.
- Acceptance of tournament rules and regulations.

After submission:
- Create an academy registration record.
- Generate a unique registration reference.
- Set the registration status to Pending Review.
- Notify the tournament administrator.
- Send an acknowledgement email.
- Allow the academy to create or access its account.

### Academy Registration Status

Support:
- Pending.
- Under Review.
- Approved.
- Rejected.
- More Information Required.

The academy must be able to monitor its application status.

### Academy Dashboard

After login, each academy should access its own private dashboard.

Include:
- Registration overview.
- Academy profile.
- Registration status.
- Registered teams.
- Registered players.
- Payment information.
- Missing documents.
- Tournament announcements.
- Fixtures.
- Results.
- Standings.
- Downloadable documents.

An academy must never access another academy's private records.

## 5. TEAM MANAGEMENT

Allow approved academies to register multiple teams.

Each team should have:

- Team name.
- Academy.
- Age category.
- Gender category.
- Team logo.
- Team manager.
- Head coach.
- Assistant coach.
- Team contact information.
- Team jersey colours.
- Squad information.

Allow an academy to participate in several age categories.

For example:

One academy can register:
- Under 9 Team.
- Under 11 Team.
- Under 13 Boys Team.
- Under 15 Girls Team.

Each team should have its own player roster and registration status.

## 6. PLAYER REGISTRATION AND MANAGEMENT

Create a complete player registration module.

Academies should be able to add players individually or through a bulk registration workflow.

Player information:

- Full name.
- Date of birth.
- Gender.
- Nationality.
- Player photograph.
- Birth certificate or passport number.
- Birth certificate/document upload.
- School name (optional).
- Parent or guardian full name.
- Parent or guardian phone number.
- Parent or guardian email.
- Emergency contact.
- Medical or relevant safeguarding information, collected with appropriate consent and restricted access.
- Assigned team.
- Assigned age category.

### Player Verification

The system must calculate the player's age based on the tournament's configured age eligibility date.

Do not rely on manually entered ages.

Provide:
- Age eligibility checking.
- Document verification.
- Duplicate player detection.
- Player approval status.
- Verification notes.
- Player registration reference.
- Player identification number.

Player statuses:
- Pending Verification.
- Verified.
- Rejected.
- Requires Correction.

Only eligible and approved players should be cleared for match participation.

Provide a printable player registration list and team squad sheet.

## 7. PAYMENTS AND REGISTRATION FEES

Create a tournament payment management module.

The administrator must configure:
- Registration fee per player.
- Registration fee per team, if applicable.
- Category-specific fees.
- Payment deadlines.
- Payment instructions.

Support M-Pesa integration through a properly configured payment provider or Daraja API integration.

Payment records should include:
- Transaction reference.
- Academy.
- Team.
- Amount.
- Payment date.
- Payment method.
- Payment status.

Payment statuses:
- Pending.
- Paid.
- Partially Paid.
- Failed.
- Refunded.

Allow administrators to verify manually submitted payments.

Never mark a transaction as paid simply because a user uploaded a payment screenshot. Payment confirmation must come from verified transaction records or authorized administrator verification.

Provide downloadable payment receipts.

## 8. TOURNAMENT MANAGEMENT ADMINISTRATION

Build a comprehensive administrator dashboard.

The administrator should be able to manage the entire tournament.

### Dashboard Overview

Display:
- Total academies.
- Approved academies.
- Pending applications.
- Total registered teams.
- Total registered players.
- Verified players.
- Pending player verifications.
- Total payments.
- Outstanding payments.
- Scheduled matches.
- Completed matches.
- Live matches.

Include statistics and charts.

### Academy Management

Administrators can:
- View all academies.
- Approve registrations.
- Reject applications.
- Request corrections.
- Edit academy information.
- View academy teams.
- View registered players.
- View payment records.
- Suspend or deactivate academies.

### Player Management

Administrators can:
- View all registered players.
- Search players.
- Filter by academy and age category.
- Verify player documents.
- Approve or reject players.
- Detect duplicates.
- Assign player identification numbers.
- Export player records.

### Team Management

Administrators can:
- View all registered teams.
- Approve teams.
- Assign categories.
- Manage team eligibility.
- Review squad lists.
- Control team participation.

## 9. FIXTURE GENERATION AND TOURNAMENT FORMATS

Create a complete tournament fixture management system.

Support the following competition formats:

1. Round Robin.
2. Group Stage.
3. Knockout.
4. Group Stage followed by Knockout.
5. League Format.

The administrator should be able to:

- Create tournament editions.
- Create competitions.
- Select participating teams.
- Divide teams into groups.
- Configure group sizes.
- Generate fixtures automatically.
- Manually edit fixtures.
- Assign venues.
- Assign match dates.
- Assign kickoff times.
- Assign match officials.
- Reschedule matches.
- Cancel matches.

Ensure teams do not receive duplicate fixtures or conflicting schedules.

### Knockout Management

Support:
- Round of 16.
- Quarter-finals.
- Semi-finals.
- Third-place playoff.
- Final.

Automatically progress winning teams to the next stage.

All fixture generation and qualification rules must be based on the selected competition format.

## 10. MATCH MANAGEMENT AND RESULTS

Create a match management module for authorized tournament officials.

Every match should contain:

- Home team.
- Away team.
- Competition category.
- Group.
- Venue.
- Match date.
- Kickoff time.
- Match status.
- Referee.
- Final score.

Allow authorized officials to record:
- Goals.
- Goal scorers.
- Assists (optional).
- Yellow cards.
- Red cards.
- Substitutions.
- Match incidents.
- Half-time score.
- Full-time score.

Match statuses:
- Scheduled.
- Live.
- Half-time.
- Completed.
- Postponed.
- Cancelled.

Once a result is approved:
- Update tournament standings automatically.
- Update team statistics.
- Update player statistics.
- Update knockout qualification where applicable.
- Publish the result on the public website.

Provide a controlled process for correcting disputed results.

## 11. LIVE TOURNAMENT CENTRE

Create a public tournament centre.

Visitors should be able to follow:
- Live match scores.
- Current fixtures.
- Completed results.
- League standings.
- Top goal scorers.
- Best-performing teams.
- Tournament announcements.

Use Supabase Realtime where appropriate to display updates without requiring visitors to refresh the page.

Only authorized officials should be allowed to update match information.

## 12. AWARDS AND STATISTICS

Create an awards management module.

Support:
- Tournament champions.
- Runners-up.
- Third-place teams.
- Golden Boot.
- Best Player.
- Best Goalkeeper.
- Best Defender.
- Best Midfielder.
- Best Young Player.
- Fair Play Award.
- Best Coach.

Allow administrators to manage awards and publish winners.

Track player and team statistics throughout the competition.

## 13. DOCUMENTS AND RESOURCES

Create a document centre.

Allow administrators to upload and publish:
- Tournament rules.
- Registration forms.
- Participation agreements.
- Player eligibility requirements.
- Parent consent forms.
- Match schedules.
- Tournament programmes.
- Disciplinary regulations.
- Official announcements.

Documents should be downloadable in PDF format.

Provide access controls for confidential documents.

## 14. NOTIFICATIONS

Implement a notification system.

Notify academy administrators about:
- Registration submission.
- Application approval or rejection.
- Missing information.
- Player verification.
- Payment confirmation.
- Fixture publication.
- Match rescheduling.
- Tournament announcements.

Support:
- In-app notifications.
- Email notifications.
- WhatsApp integration as a future configurable extension.

## 15. USER ROLES AND PERMISSIONS

Implement role-based access control.

Required roles:

1. Super Administrator.
   - Complete system access.
   - Manage tournament editions.
   - Manage administrators.
   - Manage all tournament operations.

2. Tournament Administrator.
   - Manage academies.
   - Manage teams and players.
   - Manage registrations.
   - Manage fixtures and results.
   - Manage payments and reports.

3. Academy Administrator.
   - Manage their academy.
   - Register teams.
   - Register players.
   - Submit documents.
   - View payments.
   - View fixtures and results.

4. Coach / Team Manager.
   - Access assigned teams.
   - Manage assigned squad information.
   - View fixtures.
   - View results.
   - Submit permitted player updates.

5. Match Official.
   - Access assigned matches.
   - Record match events.
   - Submit match results.

6. Public Visitor.
   - Browse tournament information.
   - View approved academies.
   - View fixtures, results and standings.

Implement proper authorization using Supabase Row Level Security. Never rely only on hiding frontend buttons to protect data.

## 16. DATABASE ARCHITECTURE

Design a normalized PostgreSQL database using Supabase.

Include tables for:

- profiles
- user_roles
- tournament_editions
- tournaments
- tournament_categories
- academies
- academy_members
- teams
- players
- player_documents
- guardians
- registrations
- registration_categories
- payments
- payment_transactions
- venues
- competition_groups
- group_teams
- fixtures
- match_officials
- match_events
- match_results
- team_standings
- player_statistics
- awards
- tournament_documents
- announcements
- notifications
- audit_logs

Create appropriate foreign keys, indexes, constraints and database functions.

Ensure the database supports multiple tournament editions so that Kilele Challenge Cup can run annually without losing historical records.

Use secure Supabase Storage buckets for academy logos, player photographs, verification documents and tournament resources.

Sensitive player documents must not be publicly accessible.

## 17. REPORTS AND ANALYTICS

Provide administrator reports for:

- Academy registrations.
- Team registrations.
- Player registrations.
- Player eligibility.
- Category participation.
- Payments received.
- Outstanding payments.
- Tournament participation.
- Match results.
- Team performance.
- Player statistics.

Allow exporting reports to PDF and Excel.

## 18. SECURITY AND CHILD SAFEGUARDING

Because the platform manages youth football participants, prioritize data security and safeguarding.

Implement:
- Role-based permissions.
- Supabase Row Level Security.
- Secure document uploads.
- Private player documents.
- Parent/guardian consent tracking.
- Restricted access to personal information.
- Audit logs.
- Input validation.
- Protection against duplicate registrations.
- Secure authentication and password recovery.

Do not publicly expose players' birth dates, identity documents, guardian contacts or medical information.

## 19. RESPONSIVENESS AND USER EXPERIENCE

The system must work correctly on:
- Desktop computers.
- Laptops.
- Tablets.
- Android phones.
- iPhones.

Make the academy registration process simple and easy to understand.

Create a polished dashboard with a professional sidebar, navigation, statistics, tables, filters, search and notification centre.

Use loading states, validation messages, empty states and meaningful error handling.

Avoid buttons that do nothing or pages that contain placeholder functionality.

## 20. DEVELOPMENT AND IMPLEMENTATION REQUIREMENTS

Build this as a real working application connected to Supabase.

Important instructions:

1. Start by establishing the complete application architecture.
2. Create the database schema and relationships.
3. Implement authentication and user roles.
4. Implement the public website.
5. Implement academy registration and the academy dashboard.
6. Implement team and player registration.
7. Implement tournament administration.
8. Implement fixtures, standings and results.
9. Implement payments and reports.
10. Implement notifications and final security policies.

Do not generate a frontend-only demonstration.

Do not use hardcoded academies, players, scores, fixtures, registration fees or tournament statistics as if they were real records.

All dynamic information must be fetched from Supabase.

Tournament dates, venue details, fees, age categories and competition rules must be configurable by administrators.

Use realistic demo data only in a clearly identified development environment.

Build reusable components and maintain clean TypeScript code.

Do not unnecessarily rebuild or replace working modules when extending the application.

## FINAL EXPECTATION

The final result should be a complete, professional football tournament management platform called KILELE CHALLENGE CUP.

It should allow an academy to discover the tournament, register its academy, create teams, submit player details, complete registration requirements, monitor approval and payments, and follow its teams throughout the tournament.

Tournament administrators should be able to control the entire competition from one central dashboard.

The public should be able to follow fixtures, live scores, results, standings, participating academies and tournament announcements.

The platform should be scalable enough to support future editions of Kilele Challenge Cup and multiple participating academies and teams.