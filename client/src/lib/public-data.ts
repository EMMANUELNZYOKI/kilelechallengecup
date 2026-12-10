import { createClient } from "@supabase/supabase-js";

// This is deliberately a browser client. Only the Supabase publishable key belongs here;
// service-role credentials must never be bundled into a client application.
const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL ?? "https://xahxjdoptgaizcyltfig.supabase.co";
const supabasePublishableKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  "sb_publishable_tOpi53MM0YwD1B4jNLZg4w_y3--RBDA";

const supabase = createClient(supabaseUrl, supabasePublishableKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});

export interface PublicEdition {
  id: string;
  slug: string;
  name: string;
  season_label: string | null;
  summary: string | null;
  start_date: string | null;
  end_date: string | null;
  primary_venue: string | null;
}

export interface PublicRecord {
  id: string;
  title: string;
  subtitle?: string;
  details: string[];
  body?: string;
}

export type PublicResource = {
  id: string;
  title: string;
  description: string | null;
  file_url: string | null;
  published_at: string;
  category: "Tournament Documents" | "Match Documents" | "Team Documents" | "Travel Documents";
};

export type PublicContentKind =
  | "categories"
  | "academies"
  | "resources"
  | "fixtures"
  | "results"
  | "standings"
  | "live"
  | "announcements";

type Relation<T> = T | T[] | null;

type CategoryRow = {
  id: string;
  name: string;
  age_band: string | null;
  gender_division: string | null;
  eligibility_cutoff: string | null;
  competition_format: string | null;
  competition_status: string | null;
  team_capacity: number | null;
  edition: Relation<{ name: string; season_label: string | null }>;
};

type AcademyRow = {
  id: string;
  name: string;
  county: string | null;
  town: string | null;
  public_description: string | null;
};

type FixtureRow = {
  id: string;
  edition_id: string;
  category_id: string;
  home_academy_id: string;
  away_academy_id: string;
  kickoff_at: string | null;
  venue: string | null;
  match_status: string;
  edition: Relation<{ name: string; season_label: string | null }>;
  category: Relation<{ name: string; age_band: string | null }>;
  home: Relation<{ name: string }>;
  away: Relation<{ name: string }>;
};

type ScoreRow = {
  fixture_id: string;
  home_score: number;
  away_score: number;
  report_status: "live" | "approved";
  approved_at: string | null;
};

export type PublicMatch = {
  id: string;
  edition_id: string;
  category_id: string;
  kickoff_at: string | null;
  venue: string | null;
  match_status: string;
  edition_name: string | null;
  season_label: string | null;
  category_name: string | null;
  age_band: string | null;
  home_academy_id: string;
  away_academy_id: string;
  home_name: string;
  away_name: string;
  home_score: number | null;
  away_score: number | null;
  report_status: "live" | "approved" | null;
  approved_at: string | null;
};

export type PublicStanding = {
  edition_id: string;
  edition_name: string;
  season_label: string | null;
  category_id: string;
  category_name: string;
  age_band: string | null;
  academy_id: string;
  academy_name: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goals_for: number;
  goals_against: number;
  goal_difference: number;
  points: number;
};

type AnnouncementRow = {
  id: string;
  title: string;
  body: string;
  published_at: string;
  edition: Relation<{ name: string }>;
};

type ResourceRow = {
  id: string;
  title: string;
  description: string | null;
  file_url: string | null;
  published_at: string;
};

function resourceCategory(title: string, description: string | null): PublicResource["category"] {
  const text = `${title} ${description ?? ""}`.toLowerCase();
  if (/fixture|match|result|standings|programme|schedule|round/.test(text)) return "Match Documents";
  if (/team|player|participation|registration|squad|consent/.test(text)) return "Team Documents";
  if (/travel|accommodation|hotel|transport|arrival/.test(text)) return "Travel Documents";
  return "Tournament Documents";
}

function one<T>(relation: Relation<T>): T | null {
  return Array.isArray(relation) ? relation[0] ?? null : relation;
}

function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const normalized = value.length === 10 ? `${value}T12:00:00` : value;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatDateRange(start: string | null, end: string | null): string | null {
  const startLabel = formatDate(start);
  const endLabel = formatDate(end);
  if (startLabel && endLabel) return startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;
  return startLabel ?? endLabel;
}

function throwIfError(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

export async function getPublishedEditions(): Promise<PublicEdition[]> {
  const { data, error } = await supabase
    .from("tournament_editions")
    .select("id,slug,name,season_label,summary,start_date,end_date,primary_venue")
    .order("start_date", { ascending: true, nullsFirst: false })
    .limit(12);
  throwIfError(error);
  return (data ?? []) as PublicEdition[];
}

export async function getPublicStandings(): Promise<PublicStanding[]> {
  const { data, error } = await supabase
    .from("public_tournament_standings")
    .select("edition_id,edition_name,season_label,category_id,category_name,age_band,academy_id,academy_name,played,wins,draws,losses,goals_for,goals_against,goal_difference,points")
    .order("points", { ascending: false })
    .order("goal_difference", { ascending: false })
    .order("goals_for", { ascending: false })
    .limit(500);
  throwIfError(error);
  return (data ?? []) as PublicStanding[];
}

export async function getPublicResources(): Promise<PublicResource[]> {
  const { data, error } = await supabase
    .from("published_resources")
    .select("id,title,description,file_url,published_at")
    .order("published_at", { ascending: false })
    .limit(100);
  throwIfError(error);
  return ((data ?? []) as ResourceRow[]).map((row) => ({
    ...row,
    category: resourceCategory(row.title, row.description),
  }));
}

async function getFixtureRows(): Promise<FixtureRow[]> {
  const { data, error } = await supabase
    .from("fixtures")
    .select(
        "id,edition_id,category_id,home_academy_id,away_academy_id,kickoff_at,venue,match_status,edition:tournament_editions!fixtures_edition_id_fkey(name,season_label),category:tournament_categories!fixtures_category_id_fkey(name,age_band),home:academies!fixtures_home_academy_id_fkey(name),away:academies!fixtures_away_academy_id_fkey(name)",
    )
    .order("kickoff_at", { ascending: true, nullsFirst: false })
    .limit(100);
  throwIfError(error);
  return (data ?? []) as unknown as FixtureRow[];
}

export async function getPublicMatchCentre(): Promise<PublicMatch[]> {
  const [fixtures, scoreQuery] = await Promise.all([
    getFixtureRows(),
    supabase.from("public_match_scores").select("fixture_id,home_score,away_score,report_status,approved_at").order("approved_at", { ascending: false, nullsFirst: false }).limit(500),
  ]);
  throwIfError(scoreQuery.error);
  const scores = new Map((scoreQuery.data ?? []).map((row) => [row.fixture_id, row as ScoreRow]));
  return fixtures.map((fixture) => {
    const edition = one(fixture.edition);
    const category = one(fixture.category);
    const home = one(fixture.home);
    const away = one(fixture.away);
    const score = scores.get(fixture.id);
    return {
      id: fixture.id,
      edition_id: fixture.edition_id,
      category_id: fixture.category_id,
      kickoff_at: fixture.kickoff_at,
      venue: fixture.venue,
      match_status: fixture.match_status,
      edition_name: edition?.name ?? null,
      season_label: edition?.season_label ?? null,
      category_name: category?.name ?? null,
      age_band: category?.age_band ?? null,
      home_academy_id: fixture.home_academy_id,
      away_academy_id: fixture.away_academy_id,
      home_name: home?.name ?? "Home team",
      away_name: away?.name ?? "Away team",
      home_score: score?.home_score ?? null,
      away_score: score?.away_score ?? null,
      report_status: score?.report_status ?? null,
      approved_at: score?.approved_at ?? null,
    };
  });
}

function fixtureRecord(row: FixtureRow): PublicRecord {
  const edition = one(row.edition);
  const category = one(row.category);
  const home = one(row.home);
  const away = one(row.away);
  const kickoff = row.kickoff_at ? formatDate(row.kickoff_at) : null;
  return {
    id: row.id,
    title: `${home?.name ?? "Home team"} v ${away?.name ?? "Away team"}`,
    subtitle: [edition?.name, category?.name, category?.age_band]
      .filter(Boolean)
      .join(" · "),
    details: [kickoff, row.venue, row.match_status.replaceAll("_", " ")].filter(
      (value): value is string => Boolean(value),
    ),
  };
}

export async function getPublicContent(kind: PublicContentKind): Promise<PublicRecord[]> {
  if (kind === "categories") {
    const { data, error } = await supabase
      .from("tournament_categories")
      .select(
        "id,name,age_band,gender_division,eligibility_cutoff,competition_format,competition_status,team_capacity,edition:tournament_editions!tournament_categories_edition_id_fkey(name,season_label)",
      )
      .order("name", { ascending: true })
      .limit(100);
    throwIfError(error);
    return ((data ?? []) as unknown as CategoryRow[]).map((row) => {
      const edition = one(row.edition);
      return {
        id: row.id,
        title: row.name,
        subtitle: [edition?.name, edition?.season_label].filter(Boolean).join(" · "),
        details: [
          [row.age_band, row.gender_division].filter(Boolean).join(" · "),
          row.eligibility_cutoff ? `Eligibility cutoff: ${formatDate(row.eligibility_cutoff)}` : null,
          row.competition_format,
          row.competition_status ? `Status: ${row.competition_status}` : null,
          row.team_capacity ? `Team capacity: ${row.team_capacity}` : null,
        ].filter((value): value is string => Boolean(value)),
      };
    });
  }

  if (kind === "academies") {
    const { data, error } = await supabase
      .from("academies")
      .select("id,name,county,town,public_description")
      .order("name", { ascending: true })
      .limit(100);
    throwIfError(error);
    return ((data ?? []) as AcademyRow[]).map((row) => ({
      id: row.id,
      title: row.name,
      subtitle: [row.town, row.county].filter(Boolean).join(", "),
      details: [],
      body: row.public_description ?? undefined,
    }));
  }

  if (kind === "fixtures") {
    const fixtures = await getFixtureRows();
    return fixtures.map(fixtureRecord);
  }

  if (kind === "live" || kind === "results") {
    const { data, error } = await supabase
      .from("public_match_scores")
      .select("fixture_id,home_score,away_score,report_status,approved_at")
      .eq("report_status", kind === "live" ? "live" : "approved")
      .order("approved_at", { ascending: false, nullsFirst: false })
      .limit(100);
    throwIfError(error);
    const scoreRows = (data ?? []) as ScoreRow[];
    const fixtureRows = await getFixtureRows();
    const fixturesById = new Map(fixtureRows.map((fixture) => [fixture.id, fixture]));
    return scoreRows.flatMap((row) => {
      const fixture = fixturesById.get(row.fixture_id);
      if (!fixture || (kind === "live" && fixture.match_status !== "live") || (kind === "results" && fixture.match_status !== "completed")) return [];
      const record = fixtureRecord(fixture);
      const approval = row.approved_at ? `Approved ${formatDate(row.approved_at) ?? ""}` : "Live update";
      return [{ ...record, id: row.fixture_id, title: `${record.title} · ${row.home_score}–${row.away_score}`, details: [...record.details, approval] }];
    });
  }

  if (kind === "standings") {
    return (await getPublicStandings()).map((row) => ({
      id: `${row.category_id}:${row.academy_id}`,
      title: row.academy_name,
      subtitle: [row.edition_name, row.season_label, row.category_name, row.age_band].filter(Boolean).join(" · "),
      details: [`${row.points} pts`, `${row.played} played`, `${row.wins}W ${row.draws}D ${row.losses}L`, `GD ${row.goal_difference}`, `${row.goals_for}:${row.goals_against} goals`],
    }));
  }

  const { data, error } = await supabase
    .from("announcements")
    .select(
      "id,title,body,published_at,edition:tournament_editions!announcements_edition_id_fkey(name)",
    )
    .order("published_at", { ascending: false })
    .limit(50);
  throwIfError(error);
  return ((data ?? []) as unknown as AnnouncementRow[]).map((row) => ({
    id: row.id,
    title: row.title,
    subtitle: one(row.edition)?.name,
    details: [formatDate(row.published_at)].filter((value): value is string => Boolean(value)),
    body: row.body,
  }));
}
