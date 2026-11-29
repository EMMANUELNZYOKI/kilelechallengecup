import { supabase } from "@/lib/supabase";

export type AcademyScope = { userId: string; email: string; academyId: string | null; teamIds: string[] };
export type AcademyProfile = { id: string; name: string; slug: string; county: string | null; town: string | null; public_description: string | null; website_url: string | null; logo_url: string | null; public_status: string };
export type AcademyApplication = { id: string; application_reference: string; organization_name: string; organization_type: string; registration_number: string | null; county: string | null; town: string | null; physical_address: string | null; primary_contact_name: string; primary_contact_email: string; primary_contact_phone: string; status: string; review_notes: string | null; created_at: string; reviewed_at: string | null };
export type AcademyTeam = { id: string; academy_id: string; name: string; logo_path: string | null; manager_name: string | null; manager_email: string | null; manager_phone: string | null; head_coach_name: string | null; assistant_coach_name: string | null; kit_home: string | null; kit_away: string | null; is_active: boolean };
export type AcademyCategory = { id: string; edition_id: string; name: string; age_band: string | null; gender_division: string | null; eligibility_cutoff: string | null; competition_format: string | null; is_published: boolean; published_at: string | null; edition: { id: string; name: string; season_label: string | null; start_date: string | null; end_date: string | null; status: string } | null };
export type AcademyEntry = { id: string; team_id: string; edition_id: string; category_id: string; status: string; submitted_at: string | null; review_notes: string | null; created_at: string; player_count?: number };
export type AcademyCategorySummary = { categoryId: string; name: string; ageBand: string | null; gender: string | null; status: string; playerCount: number; entryId: string; teamName: string };
export type AcademyFixture = { id: string; edition_id: string; category_id: string; home_academy_id: string; away_academy_id: string; kickoff_at: string | null; venue: string | null; match_status: string; is_published: boolean; category: { id: string; name: string; age_band: string | null } | null; home: { id: string; name: string; logo_url?: string | null } | null; away: { id: string; name: string; logo_url?: string | null } | null };
export type AcademyResult = { fixture_id: string; home_score: number; away_score: number; approved_at: string | null };
export type AcademyStanding = { edition_id: string; edition_name: string; season_label: string | null; category_id: string; category_name: string; age_band: string | null; academy_id: string; academy_name: string; played: number; wins: number; draws: number; losses: number; goals_for: number; goals_against: number; goal_difference: number; points: number };
export type AcademyNotification = { id: string; kind: string; title: string; body: string; created_at: string; read_at: string | null };
export type AcademyAnnouncement = { id: string; title: string; body: string; published_at: string };
export type PlayerAccess = { available: boolean; count: number | null; verifiedCount: number | null };
export type AcademyPayment = { status: string; amountDue: number; amountPaid: number; outstanding: number; currency: string; receiptReference: string | null };
export type AcademyPortalData = { academy: AcademyProfile | null; application: AcademyApplication | null; teams: AcademyTeam[]; categories: AcademyCategory[]; entries: AcademyEntry[]; categorySummaries: AcademyCategorySummary[]; fixtures: AcademyFixture[]; results: AcademyResult[]; standings: AcademyStanding[]; notifications: AcademyNotification[]; announcements: AcademyAnnouncement[]; players: PlayerAccess; payment: AcademyPayment; errors: string[] };

type QueryResult = { data: unknown; error: { message: string } | null };
function record<T>(data: unknown): T[] { return Array.isArray(data) ? (data as T[]) : []; }
function first<T>(data: unknown): T | null { return Array.isArray(data) ? ((data[0] as T | undefined) ?? null) : ((data as T | null) ?? null); }
function addError(errors: string[], error: { message: string } | null, label: string): void { if (error) errors.push(`${label}: ${error.message}`); }
const academyAgeBands = new Set(["under 7", "under 9", "under 18", "u7", "u9", "u18"]);
function isAcademyCategory(row: Pick<AcademyCategory, "age_band" | "name">): boolean {
  const value = `${row.age_band ?? ""} ${row.name}`.toLowerCase().replace(/[–—-]/g, " ");
  return [...academyAgeBands].some((band) => value.includes(band));
}
async function loadCategories(errors: string[]): Promise<AcademyCategory[]> {
  const result = await supabase.from("tournament_categories").select("id,edition_id,name,age_band,gender_division,eligibility_cutoff,competition_format,is_published,published_at,edition:tournament_editions!tournament_categories_edition_id_fkey(id,name,season_label,start_date,end_date,status)").eq("is_published", true).order("name", { ascending: true }).limit(100);
  addError(errors, result.error, "Competitions");
  return record<Record<string, unknown>>(result.data).map((row) => ({ ...row, edition: first<AcademyCategory["edition"]>(row.edition) }) as AcademyCategory).filter(isAcademyCategory);
}

export async function loadAcademyPortalData(scope: AcademyScope): Promise<AcademyPortalData> {
  const errors: string[] = [];
  const [academyResult, applicationResult, teamResult, entryResult, categories, notificationResult, announcementResult] = await Promise.all([
    scope.academyId ? supabase.from("academies").select("id,name,slug,county,town,public_description,website_url,logo_url,public_status").eq("id", scope.academyId).limit(1) : Promise.resolve({ data: [], error: null } as QueryResult),
    supabase.from("academy_applications").select("id,application_reference,organization_name,organization_type,registration_number,county,town,physical_address,primary_contact_name,primary_contact_email,primary_contact_phone,status,review_notes,created_at,reviewed_at").eq("applicant_user_id", scope.userId).order("created_at", { ascending: false }).limit(1),
    supabase.from("teams").select("id,academy_id,name,logo_path,manager_name,manager_email,manager_phone,head_coach_name,assistant_coach_name,kit_home,kit_away,is_active").order("name", { ascending: true }).limit(100),
    supabase.from("team_category_entries").select("id,team_id,edition_id,category_id,status,submitted_at,review_notes,created_at").order("created_at", { ascending: false }).limit(200),
    loadCategories(errors),
    supabase.from("notifications").select("id,kind,title,body,created_at,read_at").eq("recipient_user_id", scope.userId).order("created_at", { ascending: false }).limit(12),
    supabase.from("announcements").select("id,title,body,published_at").eq("status", "published").order("published_at", { ascending: false }).limit(6),
  ]);
  addError(errors, academyResult.error, "Academy profile"); addError(errors, applicationResult.error, "Application status"); addError(errors, teamResult.error, "Teams"); addError(errors, entryResult.error, "Competition entries");
  if (notificationResult.error && !/schema cache|does not exist/i.test(notificationResult.error.message)) addError(errors, notificationResult.error, "Notifications");
  addError(errors, announcementResult.error, "Announcements");
  const teams = record<AcademyTeam>(teamResult.data).filter((team) => team.is_active);
  const entries = record<AcademyEntry>(entryResult.data).filter((entry) => teams.some((team) => team.id === entry.team_id));
  const academy = first<AcademyProfile>(academyResult.data); const application = first<AcademyApplication>(applicationResult.data); const academyId = academy?.id ?? scope.academyId;
  const teamIds = teams.map((team) => team.id);

  const playerQuery = teamIds.length ? await supabase.from("players").select("id,team_id,verification_status").in("team_id", teamIds).limit(500) : { data: [], error: null };
  let players: PlayerAccess = { available: false, count: null, verifiedCount: null };
  if (!playerQuery.error) { const rows = record<{ id: string; team_id: string; verification_status: string }>(playerQuery.data); players = { available: true, count: rows.length, verifiedCount: rows.filter((row) => row.verification_status === "verified").length }; }
  const playerCountByTeam = new Map<string, number>();
  if (players.available) record<{ team_id: string }>(playerQuery.data).forEach((row) => playerCountByTeam.set(row.team_id, (playerCountByTeam.get(row.team_id) ?? 0) + 1));
  const categorySummaries = entries.map((entry) => { const category = categories.find((item) => item.id === entry.category_id); const team = teams.find((item) => item.id === entry.team_id); return { categoryId: entry.category_id, name: category?.name ?? "Competition category", ageBand: category?.age_band ?? null, gender: category?.gender_division ?? null, status: entry.status, playerCount: playerCountByTeam.get(entry.team_id) ?? 0, entryId: entry.id, teamName: team?.name ?? "Academy squad" }; });

  const fixtureResult = await supabase.from("fixtures").select("id,edition_id,category_id,home_academy_id,away_academy_id,kickoff_at,venue,match_status,is_published,category:tournament_categories!fixtures_category_id_fkey(id,name,age_band),home:academies!fixtures_home_academy_id_fkey(id,name,logo_url),away:academies!fixtures_away_academy_id_fkey(id,name,logo_url)").eq("is_published", true).order("kickoff_at", { ascending: true, nullsFirst: false }).limit(100);
  addError(errors, fixtureResult.error, "Published fixtures");
  const fixtures = record<AcademyFixture>(fixtureResult.data).map((fixture) => ({ ...fixture, category: first<AcademyFixture["category"]>(fixture.category), home: first<AcademyFixture["home"]>(fixture.home), away: first<AcademyFixture["away"]>(fixture.away) })).filter((fixture) => Boolean(academyId && (fixture.home_academy_id === academyId || fixture.away_academy_id === academyId)));
  const results: AcademyResult[] = []; if (fixtures.length) { const resultQuery = await supabase.from("match_results").select("fixture_id,home_score,away_score,approved_at").in("fixture_id", fixtures.map((fixture) => fixture.id)).limit(100); addError(errors, resultQuery.error, "Published results"); results.push(...record<AcademyResult>(resultQuery.data)); }
  let standings: AcademyStanding[] = []; if (academyId) { const standingsQuery = await supabase.from("public_tournament_standings").select("edition_id,edition_name,season_label,category_id,category_name,age_band,academy_id,academy_name,played,wins,draws,losses,goals_for,goals_against,goal_difference,points").eq("academy_id", academyId).order("points", { ascending: false }).limit(100); if (standingsQuery.error && !/schema cache|does not exist/i.test(standingsQuery.error.message)) addError(errors, standingsQuery.error, "Standings"); standings = record<AcademyStanding>(standingsQuery.data); }
  let payment: AcademyPayment = { status: "not_configured", amountDue: 0, amountPaid: 0, outstanding: 0, currency: "KES", receiptReference: null };
  if (academyId) { const paymentQuery = await supabase.from("academy_payment_summary").select("status,amount_due,amount_paid,currency,receipt_reference").eq("academy_id", academyId).order("updated_at", { ascending: false }).limit(1); if (!paymentQuery.error) { const row = first<{ status: string; amount_due: number; amount_paid: number; currency: string; receipt_reference: string | null }>(paymentQuery.data); if (row) payment = { status: row.status, amountDue: Number(row.amount_due), amountPaid: Number(row.amount_paid), outstanding: Math.max(0, Number(row.amount_due) - Number(row.amount_paid)), currency: row.currency, receiptReference: row.receipt_reference }; } }
  return { academy, application, teams, categories, entries, categorySummaries, fixtures, results, standings, notifications: record<AcademyNotification>(notificationResult.data), announcements: record<AcademyAnnouncement>(announcementResult.data), players, payment, errors };
}
