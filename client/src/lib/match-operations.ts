export type Relation<T> = T | T[] | null;

export type OfficialRole =
  | "centre_referee"
  | "assistant_referee_1"
  | "assistant_referee_2"
  | "fourth_official"
  | "match_commissioner";

export type MatchEventType =
  | "goal"
  | "own_goal"
  | "yellow_card"
  | "red_card"
  | "substitution"
  | "incident"
  | "halftime"
  | "fulltime";

export type MatchReportStatus =
  | "live"
  | "submitted"
  | "disputed"
  | "approved"
  | "rejected"
  | "requires_correction";

export interface MatchFixture {
  id: string;
  edition_id: string;
  category_id: string;
  home_academy_id: string;
  away_academy_id: string;
  kickoff_at: string | null;
  scheduled_end_at: string | null;
  venue: string | null;
  match_status: string;
  edition: Relation<{ name: string; season_label: string | null }>;
  category: Relation<{ name: string; age_band: string | null }>;
  home: Relation<{ name: string }>;
  away: Relation<{ name: string }>;
}

export interface MatchResult {
  fixture_id: string;
  home_score: number;
  away_score: number;
  is_published: boolean;
  approved_at: string | null;
  created_at: string;
}

export interface MatchReportCase {
  fixture_id: string;
  report_status: MatchReportStatus;
  submitted_by: string | null;
  submitted_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  revision: number;
  updated_at: string;
}

export interface MatchEvent {
  id: string;
  fixture_id: string;
  event_type: MatchEventType;
  minute: number | null;
  team_side: "home" | "away" | "neutral";
  details: string | null;
  is_current?: boolean;
  recorded_by: string | null;
  created_at: string;
}

export interface MatchOfficialProfile {
  user_id: string;
  email: string;
  full_name: string;
  phone: string | null;
  official_role: OfficialRole;
  license_number: string | null;
  is_active: boolean;
  created_at: string;
}

export interface MatchOfficialAssignment {
  id: string;
  fixture_id: string;
  official_user_id: string;
  assignment_role: OfficialRole;
  created_at: string;
}

export const officialRoles: { value: OfficialRole; label: string }[] = [
  { value: "centre_referee", label: "Centre Referee" },
  { value: "assistant_referee_1", label: "Assistant Referee 1" },
  { value: "assistant_referee_2", label: "Assistant Referee 2" },
  { value: "fourth_official", label: "Fourth Official" },
  { value: "match_commissioner", label: "Match Commissioner" },
];

export const matchEventTypes: { value: MatchEventType; label: string }[] = [
  { value: "goal", label: "Goal" },
  { value: "own_goal", label: "Own goal" },
  { value: "yellow_card", label: "Yellow card" },
  { value: "red_card", label: "Red card" },
  { value: "substitution", label: "Substitution" },
  { value: "incident", label: "Incident report" },
  { value: "halftime", label: "Half-time" },
  { value: "fulltime", label: "Full-time" },
];

export function relationOne<T>(value: Relation<T> | undefined): T | null {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

export function roleLabel(role: string | null | undefined): string {
  return officialRoles.find((item) => item.value === role)?.label
    ?? (role ?? "Unassigned").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function statusLabel(status: string | null | undefined): string {
  return (status ?? "unknown").replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function eventLabel(eventType: string): string {
  return matchEventTypes.find((item) => item.value === eventType)?.label ?? statusLabel(eventType);
}

export function formatKickoff(value: string | null | undefined): string {
  if (!value) return "Time not set";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Time not set";
  return new Intl.DateTimeFormat("en-KE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function fixtureTitle(fixture: MatchFixture): string {
  const home = relationOne(fixture.home)?.name ?? "Home side";
  const away = relationOne(fixture.away)?.name ?? "Away side";
  return `${home} v ${away}`;
}

export function fixtureSubtitle(fixture: MatchFixture): string {
  const edition = relationOne(fixture.edition);
  const category = relationOne(fixture.category);
  return [edition?.name, edition?.season_label, category?.name, category?.age_band]
    .filter(Boolean)
    .join(" · ");
}
