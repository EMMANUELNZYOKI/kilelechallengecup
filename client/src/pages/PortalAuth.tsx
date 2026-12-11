import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import type { Session } from "@supabase/supabase-js";
import { ArrowLeft, Building2, CheckCircle2, LogOut, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import PasswordInput from "@/components/PasswordInput";
import SuperAdminDashboard, { STANDARD_COMPETITION_CATEGORIES, type AdminActivity, type AdminAnnouncement, type AdminApplication, type AdminCompetition, type AdminEdition, type AdminOfficial, type AdminPayment, type AdminPlayer, type AdminResult, type AdminRole, type AdminStats, type AdminTeam, type AdminTeamEntry } from "@/components/SuperAdminDashboard";
import MatchOfficialDashboard from "@/pages/MatchOfficialDashboard";
import AcademyPortalDashboard from "@/pages/AcademyPortalDashboard";
import type { AcademyScope } from "@/lib/academy-data";
import type { MatchFixture } from "@/lib/match-operations";

type Portal = "academy" | "administration" | "official";

type RoleRow = { role: string; academy_id: string | null; edition_id: string | null; team_id: string | null };
type ApplicationRow = AdminApplication;
type FixtureRow = MatchFixture;
type AcademyTeam = { id: string; name: string };
type CompetitionOption = { id: string; name: string; age_band: string | null; gender_division: string | null };
const portalNames: Record<Portal, string> = {
  academy: "Academy Portal",
  administration: "Administration Portal",
  official: "Match Official Portal",
};
const adminSessionHintKey = "kilele-admin-session-hint";
const activePortalSessionKey = "kilele-active-portal";

function OfficialAccessPending({ session, error, onSignOut }: { session: Session; error: string; onSignOut: () => void }) {
  return <section className="official-access-shell">
    <header className="official-access-topbar">
      <div className="official-brand"><img src="/kilele.jpeg" alt="Kilele Challenge Cup crest" /><span><strong>Kilele Challenge Cup</strong><small>Match Official Workspace</small></span></div>
      <button className="official-signout" onClick={onSignOut}><LogOut size={14} /> Log out</button>
    </header>
    <div className="official-access-body">
      <div className="official-access-hero"><p className="official-kicker">SECURE MATCHDAY ACCESS</p><h1>Match Official Portal</h1><p>Published fixtures, match reporting and administrator review in one focused workspace.</p><div className="official-access-hero-meta"><span><ShieldCheck size={14} /> Role checked</span><span><CheckCircle2 size={14} /> Account signed in</span></div></div>
      <div className="official-access-card"><div className="official-access-icon"><ShieldCheck size={22} /></div><p className="official-kicker">ACCESS PENDING</p><h2>Your official account is not active yet</h2><p>{error || "A Super Administrator must assign and activate the Match Official role before this workspace can be opened."}</p><div className="official-access-actions"><button className="official-primary-button" onClick={() => window.location.reload()}>Check access again</button><button className="official-secondary-button" onClick={onSignOut}>Log out</button></div><small>Signed in as {session.user.email}</small></div>
    </div>
  </section>;
}

function getPortal(): Portal {
  if (window.location.pathname === "/admin/login") return "administration";
  const value = new URLSearchParams(window.location.search).get("portal");
  return value === "administration" || value === "official" ? value : "academy";
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function loadAllRows<T>(fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>, pageSize = 1000): Promise<{ data: T[]; error: string | null }> {
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) return { data: rows, error: error.message };
    const page = data ?? [];
    rows.push(...page);
    if (page.length < pageSize) return { data: rows, error: null };
  }
}

export default function PortalAuthPage() {
  const [location, navigate] = useLocation();
  const portal = useMemo(getPortal, [location]);
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [fixtures, setFixtures] = useState<FixtureRow[]>([]);
  const [officials, setOfficials] = useState<AdminOfficial[]>([]);
  const [results, setResults] = useState<AdminResult[]>([]);
  const [competitions, setCompetitions] = useState<AdminCompetition[]>([]);
  const [editions, setEditions] = useState<AdminEdition[]>([]);
  const [teams, setTeams] = useState<AdminTeam[]>([]);
  const [teamEntries, setTeamEntries] = useState<AdminTeamEntry[]>([]);
  const [players, setPlayers] = useState<AdminPlayer[]>([]);
  const [payments, setPayments] = useState<AdminPayment[]>([]);
  const [adminRoles, setAdminRoles] = useState<AdminRole[]>([]);
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
  const [academyTeams, setAcademyTeams] = useState<AcademyTeam[]>([]);
  const [availableCompetitions, setAvailableCompetitions] = useState<CompetitionOption[]>([]);
  const [registrationForm, setRegistrationForm] = useState({ teamId: "", categoryId: "" });
  const [adminStats, setAdminStats] = useState<AdminStats>({ applications: 0, approvedAcademies: 0, pendingApplications: 0, rejectedApplications: 0, academies: 0, registeredCategories: 0, fixtures: 0, teamSubmissions: 0, players: 0, pendingPlayerVerification: 0, competitions: 0, officials: 0, approvedResults: 0, announcements: 0, roles: 0, notifications: 0, financeRecords: 0, editions: 0 });
  const [activities, setActivities] = useState<AdminActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [portalSessionReady, setPortalSessionReady] = useState(false);
  const [adminSessionHint] = useState(() => portal === "administration" && typeof window !== "undefined" && window.sessionStorage.getItem(adminSessionHintKey) === "true");
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ email: "", password: "", name: "", phone: "" });
  const [invitePassword, setInvitePassword] = useState("");
  const [invitePasswordConfirm, setInvitePasswordConfirm] = useState("");
  const [passwordSetupDone, setPasswordSetupDone] = useState(false);
  const passwordSetupRequested = new URLSearchParams(window.location.search).get("set-password") === "1";
  const [officialEmail, setOfficialEmail] = useState("");
  const [officialFixtureId, setOfficialFixtureId] = useState("");
  const [officialResult, setOfficialResult] = useState({ fixtureId: "", homeScore: "", awayScore: "", homeShots: "", awayShots: "", homeFouls: "", awayFouls: "", notes: "" });
  const [application, setApplication] = useState({
    organization_type: "academy", organization_name: "", registration_number: "", county: "", town: "",
    physical_address: "", primary_contact_name: "", primary_contact_email: "", primary_contact_phone: "",
    intended_team_count: "1", intended_categories: [] as string[], rules_accepted: false,
  });

  async function loadAccess(current: Session | null) {
    const preserveExistingAdminData = portal === "administration"
      && Boolean(current && session?.user.id === current.user.id);
    setSession(current);
    if (!preserveExistingAdminData) {
      setRoles([]);
      setApplications([]);
      setFixtures([]);
      setOfficials([]);
      setResults([]);
      setCompetitions([]);
      setEditions([]);
      setTeams([]); setTeamEntries([]); setPlayers([]); setPayments([]); setAdminRoles([]); setAnnouncements([]);
      setAcademyTeams([]);
      setAvailableCompetitions([]);
      setAdminStats({ applications: 0, approvedAcademies: 0, pendingApplications: 0, rejectedApplications: 0, academies: 0, registeredCategories: 0, fixtures: 0, teamSubmissions: 0, players: 0, pendingPlayerVerification: 0, competitions: 0, officials: 0, approvedResults: 0, announcements: 0, roles: 0, notifications: 0, financeRecords: 0, editions: 0 });
      setActivities([]);
    }
    if (!current) { setLoading(false); return; }
    if (portal === "administration") window.sessionStorage.setItem(adminSessionHintKey, "true");
    setLoading(true);
    const { data: roleData, error: roleError } = await supabase.from("user_role_assignments")
      .select("role,academy_id,edition_id,team_id").eq("user_id", current.user.id).limit(100);
    if (roleError) setError(roleError.message);
    setRoles((roleData ?? []) as RoleRow[]);
    if (portal === "academy") {
      const { data, error: queryError } = await supabase.from("academy_applications")
        .select("id,application_reference,organization_name,status,review_notes,created_at")
        .eq("applicant_user_id", current.user.id).order("created_at", { ascending: false }).limit(20);
      if (queryError) setError(queryError.message);
      setApplications((data ?? []) as ApplicationRow[]);
      if ((roleData ?? []).some((row) => row.role === "academy_admin" || row.role === "coach_manager")) {
        const [{ data: teamData, error: teamError }, { data: categoryData, error: categoryError }] = await Promise.all([
          supabase.from("teams").select("id,name").eq("is_active", true).order("name").limit(100),
          supabase.from("tournament_categories").select("id,name,age_band,gender_division").eq("is_published", true).eq("competition_status", "active").order("name").limit(100),
        ]);
        if (teamError) setError(teamError.message);
        if (categoryError) setError(categoryError.message);
        setAcademyTeams((teamData ?? []) as AcademyTeam[]);
        setAvailableCompetitions((categoryData ?? []) as CompetitionOption[]);
      }
    } else if (portal === "administration" && rolesIncludeAdmin(roleData, portal)) {
      const applicationQueryPromise = Promise.resolve(supabase.from("academy_applications")
        .select("id,application_reference,organization_name,county,town,primary_contact_name,primary_contact_email,primary_contact_phone,status,review_notes,created_at,academy:academies!academies_source_application_id_fkey(id,is_active)", { count: "exact" })
        .order("created_at", { ascending: false }).limit(100));
      const priorityCountsPromise = Promise.all([
        supabase.from("academies").select("id", { count: "exact", head: true }).eq("approval_status", "approved"),
        supabase.from("team_category_entries").select("id", { count: "exact", head: true }),
      ]);
      const remainingCountsPromise = Promise.all([
        supabase.from("academy_applications").select("id", { count: "exact", head: true }).eq("status", "approved"),
        supabase.from("academy_applications").select("id", { count: "exact", head: true }).in("status", ["pending", "under_review", "more_information_required"]),
        supabase.from("academy_applications").select("id", { count: "exact", head: true }).eq("status", "rejected"),
        supabase.from("fixtures").select("id", { count: "exact", head: true }),
        supabase.from("team_category_entries").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
        supabase.from("notifications").select("id,kind,title,body,created_at").order("created_at", { ascending: false }).limit(8),
        supabase.from("audit_events").select("id,action,resource_table,occurred_at,metadata").order("occurred_at", { ascending: false }).limit(8),
        supabase.from("players").select("id", { count: "exact", head: true }),
        supabase.from("players").select("id", { count: "exact", head: true }).neq("verification_status", "verified"),
        supabase.from("tournament_categories").select("id", { count: "exact", head: true }),
        supabase.from("match_official_profiles").select("user_id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("match_results").select("fixture_id", { count: "exact", head: true }).eq("result_status", "approved"),
        supabase.from("announcements").select("id", { count: "exact", head: true }),
        supabase.from("user_role_assignments").select("id", { count: "exact", head: true }),
        supabase.from("academy_payment_summary").select("id", { count: "exact", head: true }),
        supabase.from("tournament_editions").select("id", { count: "exact", head: true }),
      ]);
      const coreRecordsPromise = Promise.all([
        loadAllRows<AdminTeam>((from, to) => supabase.from("teams").select("id,academy_id,name,manager_name,is_active,created_at").order("name").order("id").range(from, to)),
        loadAllRows<AdminTeamEntry>((from, to) => supabase.from("team_category_entries").select("id,team_id,edition_id,category_id,status,submitted_at,review_notes").order("created_at", { ascending: false }).order("id").range(from, to)),
        loadAllRows<{ id: string; name: string }>((from, to) => supabase.from("academies").select("id,name").order("name").order("id").range(from, to)),
      ]);
      const moduleListsPromise = Promise.all([
        supabase.from("tournament_editions").select("id,slug,name,season_label,status,start_date,end_date,primary_venue").order("created_at", { ascending: false }).limit(100),
        supabase.from("academy_payment_summary").select("id,academy_id,status,amount_due,amount_paid,currency,receipt_reference,updated_at,academy:academies!academy_payment_summary_academy_id_fkey(name)").order("updated_at", { ascending: false }).limit(500),
        supabase.from("user_role_assignments").select("id,user_id,role,edition_id,academy_id,team_id,created_at").order("created_at", { ascending: false }).limit(500),
        supabase.from("announcements").select("id,edition_id,slug,title,body,status,published_at,created_at").order("created_at", { ascending: false }).limit(200),
      ]);

      const [academyCount, registeredCategoryCount] = await priorityCountsPromise;
      if (academyCount.error) setError(academyCount.error.message);
      if (registeredCategoryCount.error) setError(registeredCategoryCount.error.message);
      setAdminStats(current => ({
        ...current,
        academies: academyCount.error ? current.academies : academyCount.count ?? 0,
        registeredCategories: registeredCategoryCount.error ? current.registeredCategories : registeredCategoryCount.count ?? 0,
      }));

      const [query, [approved, pending, rejected, fixtures, teamSubmissions, notificationData, auditData, playerCount, pendingPlayerCount, competitionCount, officialCount, approvedResultCount, announcementCount, roleCount, financeCount, editionCount]] = await Promise.all([
        applicationQueryPromise,
        remainingCountsPromise,
      ]);
      if (query.error) setError(query.error.message);
      if (!query.error) setApplications(((query.data ?? []) as Array<Record<string, unknown>>).map(row => { const academy = row.academy as { id?: string; is_active?: boolean } | null; return { ...row, academy_id: academy?.id ?? null, academy_is_active: academy?.is_active ?? null } as ApplicationRow; }));
      setAdminStats(current => ({
        ...current,
        applications: query.error ? current.applications : query.count ?? 0,
        approvedAcademies: approved.error ? current.approvedAcademies : approved.count ?? 0,
        pendingApplications: pending.error ? current.pendingApplications : pending.count ?? 0,
        rejectedApplications: rejected.error ? current.rejectedApplications : rejected.count ?? 0,
        fixtures: fixtures.error ? current.fixtures : fixtures.count ?? 0,
        teamSubmissions: teamSubmissions.error ? current.teamSubmissions : teamSubmissions.count ?? 0,
        players: playerCount.error ? current.players : playerCount.count ?? 0,
        pendingPlayerVerification: pendingPlayerCount.error ? current.pendingPlayerVerification : pendingPlayerCount.count ?? 0,
        competitions: competitionCount.error ? current.competitions : competitionCount.count ?? 0,
        officials: officialCount.error ? current.officials : officialCount.count ?? 0,
        approvedResults: approvedResultCount.error ? current.approvedResults : approvedResultCount.count ?? 0,
        announcements: announcementCount.error ? current.announcements : announcementCount.count ?? 0,
        roles: roleCount.error ? current.roles : roleCount.count ?? 0,
        notifications: notificationData.error ? current.notifications : notificationData.data?.length ?? 0,
        financeRecords: financeCount.error ? current.financeRecords : financeCount.count ?? 0,
        editions: editionCount.error ? current.editions : editionCount.count ?? 0,
      }));
      const notifications: AdminActivity[] = (notificationData.data ?? []).map((item) => ({ id: item.id, title: item.title, body: item.body, created_at: item.created_at, kind: "notification" }));
      const audits: AdminActivity[] = (auditData.data ?? []).map((item) => ({ id: String(item.id), title: item.action.replaceAll("_", " ").replace(/\b\w/g, (letter: string) => letter.toUpperCase()), body: `${item.resource_table.replaceAll("_", " ")} was updated`, created_at: item.occurred_at, kind: "audit" }));
      setActivities([...notifications, ...audits].sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime()).slice(0, 12));
      const [[{ data: teamData, error: teamError }, { data: entryData, error: entryError }, { data: academyData, error: academyListError }], [{ data: editionData, error: editionError }, { data: paymentData, error: paymentError }, { data: roleAssignmentData, error: roleError }, { data: announcementData, error: announcementError }]] = await Promise.all([
        coreRecordsPromise,
        moduleListsPromise,
      ]);
      const administrationQueryError = teamError || entryError || paymentError?.message || roleError?.message || announcementError?.message || academyListError;
      if (administrationQueryError) setError(administrationQueryError);
      const academyNames = new Map(((academyData ?? []) as Array<{ id: string; name: string }>).map(academy => [academy.id, academy.name]));
      setTeams((teamData ?? []).map(team => ({ ...team, academy_name: academyNames.get(team.academy_id) ?? null })));
      setTeamEntries(entryData ?? []);
      setPayments(((paymentData ?? []) as Array<Record<string, unknown>>).map(row => ({ id: String(row.id), academy_id: String(row.academy_id), academy_name: (row.academy as { name?: string } | null)?.name ?? null, status: String(row.status), amount_due: Number(row.amount_due ?? 0), amount_paid: Number(row.amount_paid ?? 0), currency: String(row.currency ?? "KES"), receipt_reference: row.receipt_reference ? String(row.receipt_reference) : null, updated_at: String(row.updated_at) })) as AdminPayment[]);
      setAdminRoles((roleAssignmentData ?? []) as AdminRole[]);
      setAnnouncements((announcementData ?? []) as AdminAnnouncement[]);
      if (editionError) setError(editionError.message);
      setEditions(((editionData ?? []) as Array<Record<string, unknown>>).map(row => ({
        id: String(row.id), slug: row.slug ? String(row.slug) : undefined, name: String(row.name), season_label: row.season_label ? String(row.season_label) : null,
        status: row.status ? String(row.status) : "draft", start_date: row.start_date ? String(row.start_date) : null,
        end_date: row.end_date ? String(row.end_date) : null, primary_venue: row.primary_venue ? String(row.primary_venue) : null,
      })));
      const { data: categoryData, error: categoryError } = await loadAllRows<Record<string, unknown>>((from, to) => supabase.from("tournament_categories").select("id,edition_id,name,age_band,gender_division,competition_format,competition_status,team_capacity,group_count,edition:tournament_editions!tournament_categories_edition_id_fkey(name,season_label)").order("name", { ascending: true }).order("id").range(from, to));
      if (categoryError) setError(categoryError);
      setCompetitions(((categoryData ?? []) as Array<Record<string, unknown>>).map(row => {
        const edition = row.edition as { name?: string; season_label?: string | null } | null;
        return { id: String(row.id), name: String(row.name), season_label: edition?.season_label ?? null, status: String(row.competition_status ?? "draft"), category_count: 0, edition_id: String(row.edition_id), age_band: row.age_band ? String(row.age_band) : null, gender_division: row.gender_division ? String(row.gender_division) : null, competition_format: row.competition_format ? String(row.competition_format) : null, team_capacity: row.team_capacity == null ? null : Number(row.team_capacity), group_count: Number(row.group_count ?? 1) };
      }));
      const [{ data: officialData, error: officialError }, { data: resultData, error: resultError }] = await Promise.all([
        supabase.rpc("list_match_officials"),
        supabase.from("match_results").select("fixture_id,home_score,away_score,result_status,submitted_at,match_statistics,fixture:fixtures!match_results_fixture_id_fkey(home:academies!fixtures_home_academy_id_fkey(name),away:academies!fixtures_away_academy_id_fkey(name),category:tournament_categories!fixtures_category_id_fkey(name),edition:tournament_editions!fixtures_edition_id_fkey(name,season_label))").order("submitted_at", { ascending: false }).limit(100),
      ]);
      if (officialError) setError(officialError.message);
      if (resultError) setError(resultError.message);
      const officialRows = (officialData ?? []) as AdminOfficial[];
      setOfficials(officialRows);
      setAdminStats(current => ({ ...current, officials: officialRows.filter(official => official.is_active).length }));
      setResults(((resultData ?? []) as Array<Record<string, unknown>>).map(row => {
        const fixture = row.fixture as { home?: { name?: string } | null; away?: { name?: string } | null; category?: { name?: string } | null; edition?: { name?: string; season_label?: string | null } | null } | null;
        return { fixture_id: String(row.fixture_id), home_score: Number(row.home_score), away_score: Number(row.away_score), result_status: String(row.result_status ?? "approved"), submitted_at: row.submitted_at ? String(row.submitted_at) : null, match_statistics: (row.match_statistics as Record<string, unknown> | null) ?? null, home_name: fixture?.home?.name ?? null, away_name: fixture?.away?.name ?? null, category_name: fixture?.category?.name ?? null, edition_name: fixture?.edition?.name ?? null, season_label: fixture?.edition?.season_label ?? null };
      }));
      const [playerQuery, documentQuery, registrationQuery, teamQuery, academyQuery] = await Promise.all([
        loadAllRows<{ id: string; given_name: string; family_name: string; field_name?: string | null; jersey_number?: number | null; passport_photo_path?: string | null; verification_status: string; team_id: string; created_at?: string }>((from, to) => supabase.from("players").select("id,given_name,family_name,field_name,jersey_number,passport_photo_path,verification_status,team_id,created_at").order("created_at", { ascending: false }).order("id").range(from, to)),
        loadAllRows<{ id: string; player_id: string; storage_path: string; verification_status: string; verification_notes?: string | null; created_at: string; extracted_given_name?: string | null; extracted_family_name?: string | null; extracted_date_of_birth?: string | null; extraction_confidence?: number | null; authenticity_status?: string | null }>((from, to) => supabase.from("player_documents").select("id,player_id,storage_path,verification_status,verification_notes,created_at,extracted_given_name,extracted_family_name,extracted_date_of_birth,extraction_confidence,authenticity_status").eq("document_type", "birth_certificate").order("created_at", { ascending: false }).order("id").range(from, to)),
        loadAllRows<{ player_id: string; category_id: string; edition_id: string; status: string }>((from, to) => supabase.from("player_category_registrations").select("player_id,category_id,edition_id,status").order("player_id").order("category_id").range(from, to)),
        loadAllRows<{ id: string; name: string; academy_id: string }>((from, to) => supabase.from("teams").select("id,name,academy_id").order("id").range(from, to)),
        loadAllRows<{ id: string; name: string }>((from, to) => supabase.from("academies").select("id,name").order("id").range(from, to)),
      ]);
      [playerQuery, documentQuery, registrationQuery, teamQuery, academyQuery].forEach(query => { if (query.error && !/schema cache|does not exist/i.test(query.error)) setError(query.error); });
      const teamById = new Map((teamQuery.data ?? []).map(team => [team.id, team]));
      const academyById = new Map((academyQuery.data ?? []).map(academy => [academy.id, academy.name]));
      const documentByPlayer = new Map<string, (typeof documentQuery.data)[number]>();
      for (const document of documentQuery.data) if (!documentByPlayer.has(document.player_id)) documentByPlayer.set(document.player_id, document);
      const categoryById = new Map(((categoryData ?? []) as Array<Record<string, unknown>>).map(category => {
        const edition = category.edition as { name?: string } | null;
        return [String(category.id), { id: String(category.id), edition_id: String(category.edition_id), name: String(category.name), edition_name: edition?.name ?? null }] as const;
      }));
      const categoryByPlayer = new Map<string, Array<{ category_id: string; edition_id: string; category_name: string; edition_name: string | null; registration_status: string }>>();
      for (const registration of registrationQuery.data) {
        const category = categoryById.get(registration.category_id);
        const rows = categoryByPlayer.get(registration.player_id) ?? [];
        rows.push({ category_id: registration.category_id, edition_id: registration.edition_id || category?.edition_id || "", category_name: category?.name ?? "Category pending", edition_name: category?.edition_name ?? null, registration_status: registration.status });
        categoryByPlayer.set(registration.player_id, rows);
      }
      setPlayers(playerQuery.data.map(player => {
        const team = teamById.get(player.team_id);
        const document = documentByPlayer.get(player.id);
        const registrations = categoryByPlayer.get(player.id) ?? [];
        return { id: player.id, team_id: player.team_id, given_name: player.given_name, family_name: player.family_name, field_name: player.field_name ?? null, jersey_number: player.jersey_number ?? null, passport_photo_path: player.passport_photo_path ?? null, verification_status: player.verification_status, created_at: player.created_at, academy_id: team?.academy_id, team_name: team?.name ?? "Team pending", academy_name: team ? academyById.get(team.academy_id) ?? "Academy pending" : "Academy pending", category_name: registrations[0]?.category_name ?? "Category pending", category_registrations: registrations, document_id: document?.id ?? null, document_path: document?.storage_path ?? null, document_status: document?.verification_status ?? null, document_notes: document?.verification_notes ?? null, document_created_at: document?.created_at ?? null, extracted_given_name: document?.extracted_given_name ?? null, extracted_family_name: document?.extracted_family_name ?? null, extracted_date_of_birth: document?.extracted_date_of_birth ?? null, extraction_confidence: document?.extraction_confidence ?? null, authenticity_status: document?.authenticity_status ?? null };
      }));
    }
    if (portal === "administration" && rolesIncludeAdmin(roleData, portal)) {
      const { data, error: fixtureError } = await supabase.from("fixtures")
        .select("id,edition_id,category_id,home_academy_id,away_academy_id,kickoff_at,scheduled_end_at,venue,match_status,edition:tournament_editions!fixtures_edition_id_fkey(name,season_label),category:tournament_categories!fixtures_category_id_fkey(name,age_band),home:academies!fixtures_home_academy_id_fkey(name),away:academies!fixtures_away_academy_id_fkey(name)").order("kickoff_at", { ascending: true, nullsFirst: false }).limit(100);
      if (fixtureError) setError(fixtureError.message);
      setFixtures((data ?? []) as unknown as MatchFixture[]);
      if (data?.length && !officialFixtureId) setOfficialFixtureId(data[0].id);
    } else if (portal === "official" && rolesIncludeAdmin(roleData, portal)) {
      const { data, error: fixtureError } = await supabase.from("fixtures")
        .select("id,edition_id,category_id,home_academy_id,away_academy_id,kickoff_at,scheduled_end_at,venue,match_status,edition:tournament_editions!fixtures_edition_id_fkey(name,season_label),category:tournament_categories!fixtures_category_id_fkey(name,age_band),home:academies!fixtures_home_academy_id_fkey(name),away:academies!fixtures_away_academy_id_fkey(name)").order("kickoff_at", { ascending: true, nullsFirst: false }).limit(100);
      if (fixtureError) setError(fixtureError.message);
      setFixtures((data ?? []) as unknown as MatchFixture[]);
      const { data: resultData, error: resultError } = await supabase.from("match_results").select("fixture_id,home_score,away_score,result_status,submitted_at,match_statistics").order("submitted_at", { ascending: false }).limit(100);
      if (resultError) setError(resultError.message);
      setResults((resultData ?? []) as AdminResult[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    let mounted = true;
    setPortalSessionReady(false);
    const previousPortal = window.sessionStorage.getItem(activePortalSessionKey);
    window.sessionStorage.setItem(activePortalSessionKey, portal);
    const resetPreviousPortalSession = previousPortal && previousPortal !== portal
      ? supabase.auth.signOut()
      : Promise.resolve();
    resetPreviousPortalSession.finally(() => { if (mounted) setPortalSessionReady(true); });
    return () => { mounted = false; };
  }, [portal]);

  useEffect(() => {
    if (!portalSessionReady) return;
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => { if (mounted) void loadAccess(data.session); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) void loadAccess(nextSession);
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, [portal, portalSessionReady]);

  function rolesIncludeAdmin(rows: unknown, currentPortal: Portal) {
    const list = (rows ?? []) as RoleRow[];
    return currentPortal === "administration"
      ? list.some((row) => row.role === "super_admin" || row.role === "tournament_admin")
      : list.some((row) => row.role === "match_official");
  }

  const isAdmin = roles.some((row) => row.role === "super_admin" || row.role === "tournament_admin");
  const canReview = roles.some((row) => row.role === "super_admin");
  const hasAcademyRole = roles.some((row) => row.role === "academy_admin" || row.role === "coach_manager");
  const hasPortalRole = portal === "academy"
    ? hasAcademyRole || applications.length > 0
    : rolesIncludeAdmin(roles, portal);

  useEffect(() => {
    if (!session || portal !== "administration" || !canReview) return;
    const channel = supabase.channel("super-admin-academy-applications")
      .on("postgres_changes", { event: "*", schema: "public", table: "academy_applications" }, async () => {
        await loadAccess(session);
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [session, portal, canReview]);

  async function handleAuth(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      if (mode === "signup") {
        const { error: authError } = await supabase.auth.signUp({
          email: form.email.trim(), password: form.password,
          options: { data: { display_name: form.name.trim(), phone: form.phone.trim() }, emailRedirectTo: `${window.location.origin}/portal?portal=academy` },
        });
        if (authError) throw authError;
        setNotice("Check your email to confirm the account, then sign in and submit the academy application. If the confirmation link is rejected, the site address must be added to Supabase Auth redirect URLs.");
        setMode("signin");
      } else if (mode === "reset") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(form.email.trim(), { redirectTo: `${window.location.origin}/portal?portal=${portal}&set-password=1` });
        if (authError) throw authError;
        setNotice("If that address is registered, a password-reset email has been sent.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
        if (authError) throw authError;
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Authentication could not be completed."); }
    finally { setBusy(false); }
  }

  async function submitInitialPassword(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    if (invitePassword.length < 12) { setError("Choose a password with at least 12 characters."); setBusy(false); return; }
    if (invitePassword !== invitePasswordConfirm) { setError("The passwords do not match."); setBusy(false); return; }
    const { error: updateError } = await supabase.auth.updateUser({ password: invitePassword });
    if (updateError) setError(updateError.message);
    else { setPasswordSetupDone(true); window.history.replaceState({}, "", `/portal?portal=${portal}`); }
    setBusy(false);
  }

  async function submitApplication(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    if (!session) return;
    try {
      const { error: submitError } = await supabase.from("academy_applications").insert({
        applicant_user_id: session.user.id,
        organization_type: application.organization_type,
        organization_name: application.organization_name.trim(),
        registration_number: application.registration_number.trim() || null,
        country: "Kenya", county: application.county.trim() || null, town: application.town.trim() || null,
        physical_address: application.physical_address.trim() || null,
        primary_contact_name: application.primary_contact_name.trim(),
        primary_contact_email: application.primary_contact_email.trim(),
        primary_contact_phone: application.primary_contact_phone.trim(),
        intended_categories: application.intended_categories,
        intended_team_count: Math.max(1, Number(application.intended_team_count) || 1),
        rules_accepted_at: new Date().toISOString(),
      });
      if (submitError) throw submitError;
      setNotice("Your academy application was submitted. Keep the reference shown below and return here to follow its review.");
      const { data } = await supabase.from("academy_applications")
        .select("id,application_reference,organization_name,status,review_notes,created_at")
        .eq("applicant_user_id", session.user.id).order("created_at", { ascending: false }).limit(20);
      setApplications((data ?? []) as ApplicationRow[]);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The application could not be submitted."); }
    finally { setBusy(false); }
  }

  async function review(app: AdminApplication, status: "under_review" | "approved" | "rejected" | "more_information_required") {
    const action = status === "more_information_required" ? "request additional information" : status;
    if (!window.confirm(`Confirm ${action} for ${app.organization_name}?`)) return;
    const requiresReason = status === "rejected" || status === "more_information_required";
    const message = window.prompt(requiresReason ? "Enter the reason or requested information (required):" : "Optional message visible to the applicant:") ?? "";
    if (requiresReason && !message.trim()) { setError("A reason is required for rejection or an information request."); return; }
    setBusy(true); setError("");
    const { error: reviewError } = await supabase.rpc("review_academy_application", {
      requested_application_id: app.id, requested_status: status, requested_message: message,
    });
    if (reviewError) setError(reviewError.message);
    else {
      setApplications((rows) => rows.map((row) => row.id === app.id ? { ...row, status, review_notes: message || null } : row));
    }
    setBusy(false);
  }

  async function academyLifecycle(app: AdminApplication, action: "activate" | "deactivate" | "delete") {
    const verb = action === "delete" ? "delete" : action;
    if (!window.confirm(`Confirm ${verb} for ${app.organization_name}? ${action === "delete" ? "Deletion is allowed only when no operational records depend on the academy." : ""}`)) return;
    setBusy(true); setError(""); setNotice("");
    const { error: lifecycleError } = await supabase.rpc("manage_academy_application", { requested_application_id: app.id, requested_action: action });
    if (lifecycleError) setError(lifecycleError.message);
    else { setNotice(`Academy ${action === "delete" ? "deleted" : `${action}d`} successfully.`); if (session) await loadAccess(session); }
    setBusy(false);
  }

  async function inviteOfficial(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: inviteError } = await supabase.functions.invoke("invite-match-official", {
        body: { email: officialEmail.trim(), fixture_id: officialFixtureId },
      });
      if (inviteError) throw inviteError;
      setNotice(data?.message ?? "The Match Official invitation was sent.");
      setOfficialEmail("");
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The invitation could not be sent."); }
    finally { setBusy(false); }
  }

  async function provisionOfficial(email: string, temporaryPassword: string) {
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: provisionError } = await supabase.functions.invoke("provision-match-official", { body: { email, temporary_password: temporaryPassword } });
      if (provisionError) throw provisionError;
      setNotice(data?.message ?? "Match Official account created with global reporting access.");
      if (session) await loadAccess(session);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The Match Official account could not be created."); }
    finally { setBusy(false); }
  }

  async function officialLifecycle(official: AdminOfficial, action: "activate" | "deactivate" | "delete") {
    const name = official.full_name || official.display_name || official.email;
    if (!window.confirm(`Confirm ${action} for ${name}?${action === "delete" ? " This removes the official's appointments, role, profile, and portal account." : ""}`)) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (action === "delete") {
        const { data, error: deleteError } = await supabase.functions.invoke("delete-match-official", { body: { user_id: official.official_user_id } });
        if (deleteError) throw deleteError;
        setNotice(data?.message ?? "Match Official deleted and portal access removed.");
      } else {
        const { error: statusError } = await supabase.rpc("set_match_official_status", {
          requested_user_id: official.official_user_id,
          requested_is_active: action === "activate",
        });
        if (statusError) throw statusError;
        setNotice(`${name} is now ${action === "activate" ? "active" : "inactive"}.`);
      }
      if (session) await loadAccess(session);
    } catch (reason) { setError(reason instanceof Error ? reason.message : `The Match Official could not be ${action}d.`); }
    finally { setBusy(false); }
  }

  async function createAnnouncement(input: { editionId: string; slug: string; title: string; body: string }) {
    setBusy(true); setError(""); setNotice("");
    const { error: createError } = await supabase.rpc("create_announcement", {
      requested_edition_id: input.editionId || null,
      requested_slug: input.slug.trim(),
      requested_title: input.title.trim(),
      requested_body: input.body.trim(),
    });
    if (createError) setError(createError.message);
    else { setNotice("Announcement draft created. Publish it below when ready."); if (session) await loadAccess(session); }
    setBusy(false);
  }

  async function setAnnouncementPublication(announcementId: string, action: "publish" | "unpublish" | "archive") {
    setBusy(true); setError(""); setNotice("");
    const { error: publicationError } = await supabase.rpc("set_announcement_publication", { requested_announcement_id: announcementId, requested_action: action });
    if (publicationError) setError(publicationError.message);
    else { setNotice(`Announcement ${action === "publish" ? "published" : action === "unpublish" ? "unpublished" : "archived"}.`); if (session) await loadAccess(session); }
    setBusy(false);
  }

  async function reviewResult(fixtureId: string, status: "approved" | "rejected") {
    setBusy(true); setError("");
    const message = status === "rejected" ? window.prompt("Optional correction note for the official:") ?? "" : "";
    const { data, error: reviewError } = await supabase.rpc("review_match_result", { requested_fixture_id: fixtureId, requested_status: status, requested_message: message });
    if (reviewError) setError(reviewError.message);
    else setResults(rows => rows.map(row => row.fixture_id === fixtureId ? { ...row, result_status: data?.result_status ?? status } : row));
    setBusy(false);
  }

  async function createEdition(input: { slug: string; name: string; seasonLabel: string; summary: string; startDate: string; endDate: string; venue: string }) {
    setBusy(true); setError(""); setNotice("");
    const { data: editionId, error: createError } = await supabase.rpc("create_tournament_edition", {
      requested_slug: input.slug.trim(), requested_name: input.name.trim(), requested_season_label: input.seasonLabel.trim() || null,
      requested_summary: input.summary.trim() || null, requested_start_date: input.startDate || null, requested_end_date: input.endDate || null,
      requested_primary_venue: input.venue.trim() || null,
    });
    if (createError) setError(createError.message);
    else {
      const { error: publicationError } = await supabase.rpc("set_tournament_edition_publication", { requested_edition_id: editionId, requested_action: "publish" });
      if (publicationError) setError(publicationError.message);
      else { setNotice("Tournament edition created and published. It is now visible to academies and the public website."); if (session) await loadAccess(session); }
    }
    setBusy(false);
  }

  async function setEditionPublication(editionId: string, action: "publish" | "unpublish" | "archive") {
    setBusy(true); setError(""); setNotice("");
    const { error: publicationError } = await supabase.rpc("set_tournament_edition_publication", { requested_edition_id: editionId, requested_action: action });
    if (publicationError) setError(publicationError.message);
    else { setNotice(`Tournament edition ${action === "publish" ? "published" : action === "unpublish" ? "unpublished" : "archived"}.`); if (session) await loadAccess(session); }
    setBusy(false);
  }

  async function createCompetition(input: { editionId: string; categorySlug: string; teamCapacity: string }) {
    setBusy(true); setError(""); setNotice("");
    const category = STANDARD_COMPETITION_CATEGORIES.find(item => item.slug === input.categorySlug);
    if (!category) { setError("Select a Kilele competition category first."); setBusy(false); return; }
    const { data: categoryId, error: createError } = await supabase.rpc("create_competition", {
      requested_edition_id: input.editionId, requested_slug: category.slug, requested_name: category.name, requested_age_band: category.ageBand, requested_gender_division: category.genderDivision || null, requested_format: "round_robin", requested_min_age: Number(category.minAge), requested_max_age: Number(category.maxAge), requested_team_capacity: input.teamCapacity ? Number(input.teamCapacity) : null, requested_group_count: 1,
    });
    if (createError) setError(createError.message);
    else {
      const { error: publicationError } = await supabase.rpc("set_competition_publication", { requested_category_id: categoryId, requested_action: "publish" });
      if (publicationError) setError(publicationError.message);
      else { setNotice("Competition created and published. Academies can now register a team in this category."); if (session) await loadAccess(session); }
    }
    setBusy(false);
  }

  async function registerTeamForCompetition(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const { error: registrationError } = await supabase.rpc("register_team_for_competition", { requested_team_id: registrationForm.teamId, requested_category_id: registrationForm.categoryId });
    if (registrationError) setError(registrationError.message); else { setNotice("Team registered and activated immediately. You can now continue with the team setup."); setRegistrationForm({ teamId: "", categoryId: "" }); }
    setBusy(false);
  }

  async function setCompetitionPublication(categoryId: string, action: "publish" | "unpublish" | "archive" | "activate" | "suspend") {
    setBusy(true); setError(""); setNotice("");
    const { error: publicationError } = await supabase.rpc("set_competition_publication", { requested_category_id: categoryId, requested_action: action });
    if (publicationError) setError(publicationError.message); else { setNotice(`Competition ${action === "publish" ? "published" : action === "unpublish" ? "unpublished" : action === "activate" ? "activated" : action === "suspend" ? "suspended" : "archived"}.`); if (session) await loadAccess(session); }
    setBusy(false);
  }

  async function generateFixtures(input: { categoryId: string; startAt: string; durationMinutes: string; venue: string }) {
    setBusy(true); setError(""); setNotice("");
    const { data, error: generateError } = await supabase.rpc("generate_round_robin_fixtures", {
      requested_category_id: input.categoryId, requested_start_at: new Date(input.startAt).toISOString(), requested_interval_minutes: Number(input.durationMinutes) + 10, requested_duration_minutes: Number(input.durationMinutes), requested_venue: input.venue.trim() || null,
    });
    if (generateError) setError(generateError.message); else { setNotice(`${Number(data ?? 0)} fixtures generated after conflict checks.`); if (session) await loadAccess(session); }
    setBusy(false);
  }

  async function submitOfficialResult(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const { error: submitError } = await supabase.rpc("submit_match_result", {
        requested_fixture_id: officialResult.fixtureId,
        requested_home_score: Math.max(0, Number(officialResult.homeScore)),
        requested_away_score: Math.max(0, Number(officialResult.awayScore)),
        requested_statistics: { home_shots: Number(officialResult.homeShots) || 0, away_shots: Number(officialResult.awayShots) || 0, home_fouls: Number(officialResult.homeFouls) || 0, away_fouls: Number(officialResult.awayFouls) || 0, notes: officialResult.notes.trim() || null },
      });
      if (submitError) throw submitError;
      setNotice("Match report submitted for administrator approval.");
      setOfficialResult({ fixtureId: "", homeScore: "", awayScore: "", homeShots: "", awayShots: "", homeFouls: "", awayFouls: "", notes: "" });
      if (session) await loadAccess(session);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The match report could not be submitted."); }
    finally { setBusy(false); }
  }

  async function openPlayerDocument(player: AdminPlayer) { if (!player.document_path) return; const { data, error: signedUrlError } = await supabase.storage.from("player-verification-documents").createSignedUrl(player.document_path, 300); if (signedUrlError) setError(signedUrlError.message); else if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener,noreferrer"); }
  async function openPlayerPassportPhoto(player: AdminPlayer) { if (!player.passport_photo_path) return; const { data, error: signedUrlError } = await supabase.storage.from("player-verification-documents").createSignedUrl(player.passport_photo_path, 300); if (signedUrlError) setError(signedUrlError.message); else if (data?.signedUrl) window.open(data.signedUrl, "_blank", "noopener,noreferrer"); }
  async function reviewPlayerDocument(player: AdminPlayer, status: "verified" | "rejected" | "requires_correction") {
    const label = status === "verified" ? "verify" : status === "rejected" ? "reject" : "request a correction for";
    const message = window.prompt(`Enter an optional note to ${label} ${player.given_name} ${player.family_name}:`, player.document_status === "requires_correction" ? player.document_notes ?? "" : "") ?? "";
    if (status !== "verified" && !message.trim() && !window.confirm("Continue without a review note?")) return;
    setBusy(true); setError(""); setNotice("");
    const { error: reviewError } = await supabase.rpc("review_player_document", { requested_document_id: player.document_id, requested_status: status, requested_message: message.trim() || null });
    if (reviewError) setError(reviewError.message);
    else { setNotice(`Player document ${status === "verified" ? "verified" : status === "rejected" ? "rejected" : "marked for correction"}.`); if (session) await loadAccess(session); }
    setBusy(false);
  }
  function fixtureLabel(fixture: FixtureRow) {
    const kickoff = fixture.kickoff_at ? new Date(fixture.kickoff_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" }) : "Time not set";
    return [kickoff, fixture.venue, fixture.match_status.replaceAll("_", " ")].filter(Boolean).join(" · ");
  }

  async function signOut() {
    await supabase.auth.signOut();
    window.sessionStorage.removeItem(adminSessionHintKey);
    window.sessionStorage.removeItem("kilele-admin-active-section");
    window.sessionStorage.removeItem(activePortalSessionKey);
    window.sessionStorage.removeItem("kilele-academy-last-section");
    setApplications([]); setRoles([]); setSession(null);
    window.location.assign("/portals");
  }

  const showAdminShell = portal === "administration" && Boolean(session || (loading && adminSessionHint));
  const academyScope: AcademyScope = {
    userId: session?.user.id ?? "",
    email: session?.user.email ?? "",
    academyId: roles.find((row) => row.role === "academy_admin")?.academy_id ?? null,
    teamIds: roles.filter((row) => row.role === "coach_manager" && row.team_id).map((row) => row.team_id as string),
  };
  const showAcademyShell = portal === "academy" && Boolean(session && !loading && hasAcademyRole);
  const showOfficialShell = portal === "official" && Boolean(session);
  const isFullScreenAdmin = showAdminShell || showAcademyShell || showOfficialShell;
  const adminDashboard = <SuperAdminDashboard
    email={session?.user.email ?? "Administrator"}
    roleLabel={canReview ? "Super Admin" : "Administrator"}
    stats={adminStats}
    applications={applications}
    activities={activities}
    fixtures={fixtures}
    officials={officials}
    results={results}
    competitions={competitions}
    editions={editions}
    teams={teams}
    teamEntries={teamEntries}
    players={players}
    payments={payments}
    roles={adminRoles}
    announcements={announcements}
    onOpenPlayerDocument={openPlayerDocument}
    onOpenPlayerPassportPhoto={openPlayerPassportPhoto}
    onReviewPlayerDocument={reviewPlayerDocument}
    notice={notice}
    error={error}
    busy={busy}
    onReview={(application, status) => void review(application, status)}
    onAcademyLifecycle={(application, action) => void academyLifecycle(application, action)}
    onProvisionOfficial={provisionOfficial}
    onOfficialLifecycle={officialLifecycle}
    onReviewResult={reviewResult}
    onCreateAnnouncement={createAnnouncement}
    onSetAnnouncementPublication={setAnnouncementPublication}
    onCreateEdition={createEdition}
    onSetEditionPublication={setEditionPublication}
    onCreateCompetition={createCompetition}
    onSetCompetitionPublication={setCompetitionPublication}
    onGenerateFixtures={generateFixtures}
    onSignOut={() => void signOut()}
    onRefresh={() => session ? loadAccess(session) : Promise.resolve()}
  />;

  return <div className="portal-shell"><header className={`site-header${isFullScreenAdmin ? " admin-dashboard-chrome" : ""}`}><Link href="/portals" className="back-link"><ArrowLeft size={15} /> All portals</Link><span className="portal-auth-brand"><img src="/kilele.jpeg" alt="Kilele Challenge Cup crest" />Kilele Challenge Cup</span></header>
    <main className={`portal-auth-main${isFullScreenAdmin ? " admin-fullscreen-host" : ""}`}>
      {!isFullScreenAdmin && <section className="portal-auth-heading"><span className="portal-detail-icon">{portal === "academy" ? <Building2 size={23} /> : <ShieldCheck size={23} />}</span><p className="eyebrow dark-eyebrow">{portalNames[portal]}</p><h1>{portal === "administration" ? "Sign in to continue" : portalNames[portal]}</h1><p>{portal === "academy" ? "Register an academy account, submit organization details and monitor its approval." : portal === "administration" ? "Use your administrator account to open the operations dashboard." : "Match Official accounts are invited by an administrator and can report any published played fixture."}</p></section>}
      {showAdminShell && loading ? adminDashboard : showAcademyShell ? <AcademyPortalDashboard scope={academyScope} onSignOut={() => void signOut()} /> : loading ? <div className="portal-auth-card" role="status">Checking your secure session…</div> : !session ? <section className="portal-auth-card">
        <div className="portal-auth-tabs"><button type="button" className={mode === "signin" ? "active" : ""} onClick={() => { setMode("signin"); setError(""); }}>Sign in</button>{portal === "academy" && <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); }}>Create academy account</button>}</div>
        <form className="portal-form" onSubmit={handleAuth}>
          {mode === "signup" && <><label>Full name<input required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Phone (optional)<input autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label></>}
          <label>Email address<input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          {mode !== "reset" && <PasswordInput label="Password" required minLength={12} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} hint="Use at least 12 characters." />}
          {error && <p className="portal-form-message error" role="alert">{error}</p>}{notice && <p className="portal-form-message success" role="status">{notice}</p>}
          <button className="button button-dark" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset email" : "Sign in securely"}</button>
          {mode === "signin" && <button type="button" className="portal-text-button" onClick={() => { setMode("reset"); setError(""); }}>Forgot password?</button>}
          {mode !== "signin" && <button type="button" className="portal-text-button" onClick={() => { setMode("signin"); setError(""); }}>Back to sign in</button>}
        </form>
        {portal !== "academy" && <p className="portal-auth-footnote">Sign in with an authorized account to continue.</p>}
      </section> : passwordSetupRequested && !passwordSetupDone ? <section className="portal-auth-card password-setup-main"><h1>Set your portal password</h1><p>Choose a new password for your authorized Kilele portal account.</p>{!session && <p className="portal-form-message">Complete the password link from your email, then return here.</p>}<form className="portal-form" onSubmit={submitInitialPassword}><PasswordInput id="new-portal-password" label="New password" required minLength={12} autoComplete="new-password" value={invitePassword} onChange={(event) => setInvitePassword(event.target.value)} /><PasswordInput id="confirm-portal-password" label="Confirm password" required minLength={12} autoComplete="new-password" value={invitePasswordConfirm} onChange={(event) => setInvitePasswordConfirm(event.target.value)} />{error && <p className="portal-form-message error" role="alert">{error}</p>}<button className="button button-dark" disabled={busy || !session}>{busy ? "Saving…" : "Set password"}</button></form></section> : passwordSetupDone ? <section className="portal-auth-card"><h1>Password updated</h1><p>Your password is set. You can continue to the Match Official Portal.</p><button className="button button-dark" onClick={() => setPasswordSetupDone(false)}>Continue</button></section> : portal === "official" && hasPortalRole && session ? <MatchOfficialDashboard session={session} /> : portal === "official" && session ? <OfficialAccessPending session={session} error={error} onSignOut={() => void signOut()} /> : portal === "administration" && hasPortalRole ? adminDashboard : <section className="portal-auth-card">
        <div className="portal-signed-in"><div><p className="eyebrow dark-eyebrow">SIGNED IN</p><strong>{session.user.email}</strong></div><button className="button button-outline button-small" onClick={() => void signOut()}><LogOut size={14} /> Log out</button></div>
        {error && <p className="portal-form-message error" role="alert">{error}</p>}{notice && <p className="portal-form-message success" role="status">{notice}</p>}
        {portal === "academy" ? <>
          {applications.length > 0 && <div className="portal-application-list"><h2>Your applications</h2>{applications.map((app) => <article className="portal-application-item" key={app.id}><div><strong>{app.organization_name}</strong><span className="portal-application-status">{statusLabel(app.status)}</span></div><p>Reference: <code>{app.application_reference}</code></p>{app.review_notes && <p className="portal-review-note">Administrator message: {app.review_notes}</p>}</article>)}</div>}
          {roles.some((row) => row.role === "academy_admin") && <div className="portal-form-message success">Academy access is active for your approved organization. Your academy records are restricted to your assigned scope.</div>}
          {roles.some((row) => row.role === "academy_admin" || row.role === "coach_manager") && <section className="portal-invite-panel"><h2>Register a team in a competition</h2><p>Choose only from active, published competitions. The server validates academy ownership, edition consistency, deadline, capacity and duplicate registration before creating an active category entry.</p>{academyTeams.length === 0 ? <p>No active team records are available in your academy scope yet.</p> : availableCompetitions.length === 0 ? <p>No active published competitions are available for registration.</p> : <form className="portal-form" onSubmit={registerTeamForCompetition}><label>Team<select required value={registrationForm.teamId} onChange={(event) => setRegistrationForm({ ...registrationForm, teamId: event.target.value })}><option value="">Select a team</option>{academyTeams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label>Competition<select required value={registrationForm.categoryId} onChange={(event) => setRegistrationForm({ ...registrationForm, categoryId: event.target.value })}><option value="">Select a competition</option>{availableCompetitions.map((competition) => <option key={competition.id} value={competition.id}>{competition.name} · {[competition.age_band, competition.gender_division].filter(Boolean).join(" · ") || "Rules configured by organizer"}</option>)}</select></label><button className="button button-dark" disabled={busy}>Register team category</button></form>}</section>}
          {applications.length === 0 && <form className="portal-form portal-application-form" onSubmit={submitApplication}><h2>Academy application</h2><p>Provide your organization and primary contact details for administrator review.</p>
            <label>Organization type<select required value={application.organization_type} onChange={(e) => setApplication({ ...application, organization_type: e.target.value })}><option value="academy">Academy</option><option value="school">School</option><option value="club">Club</option><option value="independent_team">Independent team</option></select></label>
            <label>Organization name<input required autoComplete="organization" value={application.organization_name} onChange={(e) => setApplication({ ...application, organization_name: e.target.value })} /></label>
            <div className="portal-form-row"><label>Registration number (optional)<input value={application.registration_number} onChange={(e) => setApplication({ ...application, registration_number: e.target.value })} /></label><label>County<input required value={application.county} onChange={(e) => setApplication({ ...application, county: e.target.value })} /></label></div>
            <div className="portal-form-row"><label>Town<input required value={application.town} onChange={(e) => setApplication({ ...application, town: e.target.value })} /></label><label>Physical address (optional)<input value={application.physical_address} onChange={(e) => setApplication({ ...application, physical_address: e.target.value })} /></label></div>
            <label>Primary contact name<input required autoComplete="name" value={application.primary_contact_name} onChange={(e) => setApplication({ ...application, primary_contact_name: e.target.value })} /></label>
            <div className="portal-form-row"><label>Contact email<input type="email" required autoComplete="email" value={application.primary_contact_email} onChange={(e) => setApplication({ ...application, primary_contact_email: e.target.value })} /></label><label>Contact phone<input type="tel" inputMode="tel" required autoComplete="tel" value={application.primary_contact_phone} onChange={(e) => setApplication({ ...application, primary_contact_phone: e.target.value })} /></label></div>
            <label>2027 KPC categories of interest<input required value={application.intended_categories.join(", ")} placeholder="Enter categories separated by commas" onChange={(e) => setApplication({ ...application, intended_categories: e.target.value.split(",").map((value) => value.trim()).filter(Boolean) })} /></label>
            <p className="portal-form-hint">Use the official category names when they are published. Categories and age eligibility are confirmed by the organizers before team registration.</p>
            <label>Expected number of teams<input type="number" min="1" max="100" required value={application.intended_team_count} onChange={(e) => setApplication({ ...application, intended_team_count: e.target.value })} /></label>
            <p className="portal-form-message">Competition categories are configured by tournament administrators. After approval, your academy can register each team against an available database competition; no age categories are hardcoded in this portal.</p>
            <label className="portal-consent"><input type="checkbox" required checked={application.rules_accepted} onChange={(e) => setApplication({ ...application, rules_accepted: e.target.checked })} />I confirm I am authorized to submit this application, have reviewed the 2027 KPC football rules and code of conduct, and understand that complete player documentation and vetting are required before participation.</label>
            <button className="button button-dark" disabled={busy}>{busy ? "Submitting…" : "Submit for administrator review"}</button>
          </form>}
        </> : hasPortalRole ? <>
          <div className="portal-role-summary"><CheckCircle2 size={18} /><span>Authorized role(s): {roles.map((row) => row.role.replaceAll("_", " ")).join(", ")}</span></div>
          {canReview && <><div className="admin-metric-grid"><div className="admin-metric"><strong>{adminStats.applications}</strong><small>Total applications</small></div><div className="admin-metric success"><strong>{adminStats.approvedAcademies}</strong><small>Approved academies</small></div><div className="admin-metric warning"><strong>{adminStats.pendingApplications}</strong><small>Awaiting action</small></div><div className="admin-metric danger"><strong>{adminStats.rejectedApplications}</strong><small>Rejected applications</small></div><div className="admin-metric"><strong>{adminStats.registeredCategories ?? teamEntries.length}</strong><small>Registered categories</small></div><div className="admin-metric"><strong>{adminStats.officials}</strong><small>Active match officials</small></div></div><div className="portal-application-list"><h2>Pending Academy Approvals <span className="live-pill">LIVE</span></h2>{applications.filter((app) => app.status !== "approved" && app.status !== "rejected").length === 0 ? <p>No applications are awaiting review.</p> : applications.filter((app) => app.status !== "approved" && app.status !== "rejected").map((app) => <article className="portal-application-item" key={app.id}><div><strong>{app.organization_name}</strong><span className="portal-application-status">{statusLabel(app.status)}</span></div><p>Reference: <code>{app.application_reference}</code> · Submitted {new Date(app.created_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</p>{app.review_notes && <p className="portal-review-note">Applicant message: {app.review_notes}</p>}{app.status !== "approved" && <div className="portal-review-actions"><button disabled={busy} onClick={() => void review(app, "under_review")}>Mark reviewing</button><button disabled={busy} onClick={() => void review(app, "more_information_required")}>Request information</button><button disabled={busy} onClick={() => void review(app, "rejected")}>Reject</button><button disabled={busy} onClick={() => void review(app, "approved")}>Approve academy</button></div>}</article>)}</div></>}
          {isAdmin && <section className="portal-invite-panel"><h2>Invite a Match Official</h2><p>The invitation email links to the Match Official Portal; database authorization is limited to the selected fixture.</p>{fixtures.length === 0 ? <p>No fixtures are currently available in your authorized scope.</p> : <form className="portal-form" onSubmit={inviteOfficial}><label>Official email<input type="email" required autoComplete="email" value={officialEmail} onChange={(event) => setOfficialEmail(event.target.value)} /></label><label>Assign to fixture<select required value={officialFixtureId} onChange={(event) => setOfficialFixtureId(event.target.value)}>{fixtures.map((fixture) => <option key={fixture.id} value={fixture.id}>{fixtureLabel(fixture)}</option>)}</select></label><button className="button button-dark" disabled={busy}>{busy ? "Sending invitation…" : "Invite and assign"}</button></form>}</section>}
          {portal === "administration" && !canReview && <p className="portal-auth-footnote">Tournament Administrator access is limited to the assigned edition. Academy application approvals and system-wide visibility belong to the Super Administrator.</p>}
        </> : <div className="portal-role-summary pending"><ShieldCheck size={18} /><span>No {portal === "administration" ? "administrator" : "Match Official"} role is assigned to this account yet. Contact the system owner; signing in does not grant access.</span></div>}
      </section>}
    </main><footer className={`site-footer${isFullScreenAdmin ? " admin-dashboard-chrome" : ""}`}><Link href="/" className="brand-link"><img className="brand-symbol" src="/kilele.jpeg" alt="Kilele Challenge Cup crest" /><span>Kilele Challenge Cup</span></Link><span>Football only · Kenya</span><a href="https://wa.me/254719479011" target="_blank" rel="noreferrer">WhatsApp</a></footer></div>;
}
