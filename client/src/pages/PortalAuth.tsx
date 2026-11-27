import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import type { Session } from "@supabase/supabase-js";
import { ArrowLeft, Building2, CheckCircle2, LogOut, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import SuperAdminDashboard, { type AdminActivity, type AdminApplication, type AdminCompetition, type AdminOfficial, type AdminResult, type AdminStats } from "@/components/SuperAdminDashboard";

type Portal = "academy" | "administration" | "official";
type RoleRow = { role: string; academy_id: string | null; edition_id: string | null; team_id: string | null };
type ApplicationRow = AdminApplication;
type FixtureRow = { id: string; kickoff_at: string | null; venue: string | null; match_status: string; home_name?: string | null; away_name?: string | null };
const portalNames: Record<Portal, string> = {
  academy: "Academy Portal",
  administration: "Administration Portal",
  official: "Match Official Portal",
};
const categories = ["U7", "U9", "U11", "U13", "U15", "U17", "U19", "Open"];
const adminSessionHintKey = "kilele-admin-session-hint";

function getPortal(): Portal {
  const value = new URLSearchParams(window.location.search).get("portal");
  return value === "administration" || value === "official" ? value : "academy";
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function PortalAuthPage() {
  const portal = useMemo(getPortal, []);
  const [, navigate] = useLocation();
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [applications, setApplications] = useState<ApplicationRow[]>([]);
  const [fixtures, setFixtures] = useState<FixtureRow[]>([]);
  const [officials, setOfficials] = useState<AdminOfficial[]>([]);
  const [results, setResults] = useState<AdminResult[]>([]);
  const [competitions, setCompetitions] = useState<AdminCompetition[]>([]);
  const [adminStats, setAdminStats] = useState<AdminStats>({ applications: 0, approvedAcademies: 0, pendingApplications: 0, rejectedApplications: 0, academies: 0, teams: 0, fixtures: 0, teamSubmissions: 0 });
  const [activities, setActivities] = useState<AdminActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminSessionHint] = useState(() => portal === "administration" && typeof window !== "undefined" && window.sessionStorage.getItem(adminSessionHintKey) === "true");
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [form, setForm] = useState({ email: "", password: "", name: "", phone: "" });
  const [officialEmail, setOfficialEmail] = useState("");
  const [officialFixtureId, setOfficialFixtureId] = useState("");
  const [officialResult, setOfficialResult] = useState({ fixtureId: "", homeScore: "", awayScore: "", homeShots: "", awayShots: "", homeFouls: "", awayFouls: "", notes: "" });
  const [application, setApplication] = useState({
    organization_type: "academy", organization_name: "", registration_number: "", county: "", town: "",
    physical_address: "", primary_contact_name: "", primary_contact_email: "", primary_contact_phone: "",
    intended_team_count: "1", intended_categories: [] as string[], rules_accepted: false,
  });

  async function loadAccess(current: Session | null) {
    setSession(current);
    setRoles([]);
    setApplications([]);
    setFixtures([]);
    setOfficials([]);
    setResults([]);
    setCompetitions([]);
    setAdminStats({ applications: 0, approvedAcademies: 0, pendingApplications: 0, rejectedApplications: 0, academies: 0, teams: 0, fixtures: 0, teamSubmissions: 0 });
    setActivities([]);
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
    } else if (portal === "administration" && (roleData ?? []).some((row) => row.role === "super_admin")) {
      const query = await supabase.from("academy_applications")
        .select("id,application_reference,organization_name,county,town,primary_contact_name,primary_contact_email,primary_contact_phone,status,review_notes,created_at", { count: "exact" })
        .order("created_at", { ascending: false }).limit(100);
      if (query.error) setError(query.error.message);
      setApplications((query.data ?? []) as ApplicationRow[]);
      const [approved, pending, rejected, academies, teams, fixtures, teamSubmissions, notificationData, auditData] = await Promise.all([
        supabase.from("academy_applications").select("id", { count: "exact", head: true }).eq("status", "approved"),
        supabase.from("academy_applications").select("id", { count: "exact", head: true }).in("status", ["pending", "under_review", "more_information_required"]),
        supabase.from("academy_applications").select("id", { count: "exact", head: true }).eq("status", "rejected"),
        supabase.from("academies").select("id", { count: "exact", head: true }).eq("approval_status", "approved"),
        supabase.from("teams").select("id", { count: "exact", head: true }),
        supabase.from("fixtures").select("id", { count: "exact", head: true }),
        supabase.from("team_category_entries").select("id", { count: "exact", head: true }).eq("status", "pending_review"),
        supabase.from("notifications").select("id,kind,title,body,created_at").order("created_at", { ascending: false }).limit(8),
        supabase.from("audit_events").select("id,action,resource_table,occurred_at,metadata").order("occurred_at", { ascending: false }).limit(8),
      ]);
      setAdminStats({ applications: query.count ?? 0, approvedAcademies: approved.count ?? 0, pendingApplications: pending.count ?? 0, rejectedApplications: rejected.count ?? 0, academies: academies.count ?? 0, teams: teams.count ?? 0, fixtures: fixtures.count ?? 0, teamSubmissions: teamSubmissions.count ?? 0 });
      const notifications: AdminActivity[] = (notificationData.data ?? []).map((item) => ({ id: item.id, title: item.title, body: item.body, created_at: item.created_at, kind: "notification" }));
      const audits: AdminActivity[] = (auditData.data ?? []).map((item) => ({ id: String(item.id), title: item.action.replaceAll("_", " ").replace(/\b\w/g, (letter: string) => letter.toUpperCase()), body: `${item.resource_table.replaceAll("_", " ")} was updated`, created_at: item.occurred_at, kind: "audit" }));
      setActivities([...notifications, ...audits].sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime()).slice(0, 12));
      const { data: editionData, error: editionError } = await supabase.from("tournament_editions").select("id,name,season_label,status,tournament_categories(count)").order("created_at", { ascending: false }).limit(100);
      if (editionError) setError(editionError.message);
      setCompetitions(((editionData ?? []) as Array<Record<string, unknown>>).map(row => ({ id: String(row.id), name: String(row.name), season_label: row.season_label ? String(row.season_label) : null, status: String(row.status), category_count: Array.isArray(row.tournament_categories) ? Number((row.tournament_categories[0] as { count?: number })?.count ?? 0) : 0 })));
      const [{ data: officialData, error: officialError }, { data: resultData, error: resultError }] = await Promise.all([
        supabase.rpc("list_match_officials"),
        supabase.from("match_results").select("fixture_id,home_score,away_score,result_status,submitted_at,match_statistics,fixture:fixtures!match_results_fixture_id_fkey(home:academies!fixtures_home_academy_id_fkey(name),away:academies!fixtures_away_academy_id_fkey(name))").order("submitted_at", { ascending: false }).limit(100),
      ]);
      if (officialError) setError(officialError.message);
      if (resultError) setError(resultError.message);
      setOfficials((officialData ?? []) as AdminOfficial[]);
      setResults(((resultData ?? []) as Array<Record<string, unknown>>).map(row => {
        const fixture = row.fixture as { home?: { name?: string } | null; away?: { name?: string } | null } | null;
        return { fixture_id: String(row.fixture_id), home_score: Number(row.home_score), away_score: Number(row.away_score), result_status: String(row.result_status ?? "approved"), submitted_at: row.submitted_at ? String(row.submitted_at) : null, match_statistics: (row.match_statistics as Record<string, unknown> | null) ?? null, home_name: fixture?.home?.name ?? null, away_name: fixture?.away?.name ?? null };
      }));
    }
    if (portal === "administration" && rolesIncludeAdmin(roleData, portal)) {
      const { data, error: fixtureError } = await supabase.from("fixtures")
        .select("id,kickoff_at,venue,match_status,home:academies!fixtures_home_academy_id_fkey(name),away:academies!fixtures_away_academy_id_fkey(name)").order("kickoff_at", { ascending: true, nullsFirst: false }).limit(100);
      if (fixtureError) setError(fixtureError.message);
      setFixtures(((data ?? []) as Array<Record<string, unknown>>).map(row => ({ id: String(row.id), kickoff_at: row.kickoff_at ? String(row.kickoff_at) : null, venue: row.venue ? String(row.venue) : null, match_status: String(row.match_status), home_name: (row.home as { name?: string } | null)?.name ?? null, away_name: (row.away as { name?: string } | null)?.name ?? null })));
      if (data?.length && !officialFixtureId) setOfficialFixtureId(data[0].id);
    } else if (portal === "official" && rolesIncludeAdmin(roleData, portal)) {
      const { data, error: fixtureError } = await supabase.from("fixtures")
        .select("id,kickoff_at,venue,match_status,home:academies!fixtures_home_academy_id_fkey(name),away:academies!fixtures_away_academy_id_fkey(name)").order("kickoff_at", { ascending: true, nullsFirst: false }).limit(100);
      if (fixtureError) setError(fixtureError.message);
      setFixtures(((data ?? []) as Array<Record<string, unknown>>).map(row => ({ id: String(row.id), kickoff_at: row.kickoff_at ? String(row.kickoff_at) : null, venue: row.venue ? String(row.venue) : null, match_status: String(row.match_status), home_name: (row.home as { name?: string } | null)?.name ?? null, away_name: (row.away as { name?: string } | null)?.name ?? null })));
      const { data: resultData, error: resultError } = await supabase.from("match_results").select("fixture_id,home_score,away_score,result_status,submitted_at,match_statistics").order("submitted_at", { ascending: false }).limit(100);
      if (resultError) setError(resultError.message);
      setResults((resultData ?? []) as AdminResult[]);
    }
    setLoading(false);
  }

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => { if (mounted) void loadAccess(data.session); });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) void loadAccess(nextSession);
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, [portal]);

  function rolesIncludeAdmin(rows: unknown, currentPortal: Portal) {
    const list = (rows ?? []) as RoleRow[];
    return currentPortal === "administration"
      ? list.some((row) => row.role === "super_admin" || row.role === "tournament_admin")
      : list.some((row) => row.role === "match_official");
  }

  const isAdmin = roles.some((row) => row.role === "super_admin" || row.role === "tournament_admin");
  const canReview = roles.some((row) => row.role === "super_admin");
  const hasPortalRole = portal === "academy"
    ? roles.some((row) => row.role === "academy_admin" || row.role === "coach_manager") || applications.length > 0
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
        const { error: authError } = await supabase.auth.resetPasswordForEmail(form.email.trim(), { redirectTo: `${window.location.origin}/portal?portal=${portal}` });
        if (authError) throw authError;
        setNotice("If that address is registered, a password-reset email has been sent.");
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: form.email.trim(), password: form.password });
        if (authError) throw authError;
      }
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Authentication could not be completed."); }
    finally { setBusy(false); }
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

  async function provisionOfficial(email: string, temporaryPassword: string, fixtureIds: string[]) {
    setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: provisionError } = await supabase.functions.invoke("provision-match-official", { body: { email, temporary_password: temporaryPassword, fixture_ids: fixtureIds } });
      if (provisionError) throw provisionError;
      setNotice(data?.message ?? "Match Official account created and assigned.");
      if (session) await loadAccess(session);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "The Match Official account could not be created."); }
    finally { setBusy(false); }
  }

  async function reviewResult(fixtureId: string, status: "approved" | "rejected") {
    setBusy(true); setError("");
    const message = status === "rejected" ? window.prompt("Optional correction note for the official:") ?? "" : "";
    const { data, error: reviewError } = await supabase.rpc("review_match_result", { requested_fixture_id: fixtureId, requested_status: status, requested_message: message });
    if (reviewError) setError(reviewError.message);
    else setResults(rows => rows.map(row => row.fixture_id === fixtureId ? { ...row, result_status: data?.result_status ?? status } : row));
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

  function fixtureLabel(fixture: FixtureRow) {
    const kickoff = fixture.kickoff_at ? new Date(fixture.kickoff_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" }) : "Time not set";
    return [kickoff, fixture.venue, fixture.match_status.replaceAll("_", " ")].filter(Boolean).join(" · ");
  }

  async function signOut() { await supabase.auth.signOut(); window.sessionStorage.removeItem(adminSessionHintKey); window.sessionStorage.removeItem("kilele-admin-active-section"); setApplications([]); setRoles([]); setSession(null); }

  const showAdminShell = portal === "administration" && Boolean(session || (loading && adminSessionHint));
  const isFullScreenAdmin = showAdminShell;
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
    busy={busy}
    onReview={(application, status) => void review(application, status)}
    onProvisionOfficial={provisionOfficial}
    onReviewResult={reviewResult}
    onSignOut={() => void signOut()}
    onRefresh={() => { if (session) void loadAccess(session); }}
  />;

  return <div className="portal-shell"><header className={`site-header${isFullScreenAdmin ? " admin-dashboard-chrome" : ""}`}><Link href="/portals" className="back-link"><ArrowLeft size={15} /> All portals</Link><span className="portal-auth-brand">Kilele Challenge Cup</span></header>
    <main className={`portal-auth-main${isFullScreenAdmin ? " admin-fullscreen-host" : ""}`}>
      {!isFullScreenAdmin && <section className="portal-auth-heading"><span className="portal-detail-icon">{portal === "academy" ? <Building2 size={23} /> : <ShieldCheck size={23} />}</span><p className="eyebrow dark-eyebrow">{portalNames[portal]}</p><h1>{portal === "administration" ? "Sign in to continue" : portalNames[portal]}</h1><p>{portal === "academy" ? "Register an academy account, submit organization details and monitor its approval." : portal === "administration" ? "Use your administrator account to open the operations dashboard." : "Match Official accounts are invited by an administrator and limited to assigned matches."}</p></section>}
      {showAdminShell && loading ? adminDashboard : loading ? <div className="portal-auth-card" role="status">Checking your secure session…</div> : !session ? <section className="portal-auth-card">
        <div className="portal-auth-tabs"><button type="button" className={mode === "signin" ? "active" : ""} onClick={() => { setMode("signin"); setError(""); }}>Sign in</button>{portal === "academy" && <button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); }}>Create academy account</button>}</div>
        <form className="portal-form" onSubmit={handleAuth}>
          {mode === "signup" && <><label>Full name<input required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label><label>Phone (optional)<input autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label></>}
          <label>Email address<input type="email" required autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          {mode !== "reset" && <label>Password<input type="password" required minLength={12} autoComplete={mode === "signup" ? "new-password" : "current-password"} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /><small>Use at least 12 characters.</small></label>}
          {error && <p className="portal-form-message error" role="alert">{error}</p>}{notice && <p className="portal-form-message success" role="status">{notice}</p>}
          <button className="button button-dark" disabled={busy}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "reset" ? "Send reset email" : "Sign in securely"}</button>
          {mode === "signin" && <button type="button" className="portal-text-button" onClick={() => { setMode("reset"); setError(""); }}>Forgot password?</button>}
          {mode !== "signin" && <button type="button" className="portal-text-button" onClick={() => { setMode("signin"); setError(""); }}>Back to sign in</button>}
        </form>
        {portal !== "academy" && <p className="portal-auth-footnote">Sign in with an authorized account to continue.</p>}
      </section> : portal === "administration" && hasPortalRole ? adminDashboard : <section className="portal-auth-card">
        <div className="portal-signed-in"><div><p className="eyebrow dark-eyebrow">SIGNED IN</p><strong>{session.user.email}</strong></div><button className="button button-outline button-small" onClick={() => void signOut()}><LogOut size={14} /> Sign out</button></div>
        {error && <p className="portal-form-message error" role="alert">{error}</p>}{notice && <p className="portal-form-message success" role="status">{notice}</p>}
        {portal === "academy" ? <>
          {applications.length > 0 && <div className="portal-application-list"><h2>Your applications</h2>{applications.map((app) => <article className="portal-application-item" key={app.id}><div><strong>{app.organization_name}</strong><span className="portal-application-status">{statusLabel(app.status)}</span></div><p>Reference: <code>{app.application_reference}</code></p>{app.review_notes && <p className="portal-review-note">Administrator message: {app.review_notes}</p>}</article>)}</div>}
          {roles.some((row) => row.role === "academy_admin") && <div className="portal-form-message success">Academy access is active for your approved organization. Your academy records are restricted to your assigned scope.</div>}
          {applications.length === 0 && <form className="portal-form portal-application-form" onSubmit={submitApplication}><h2>Academy application</h2><p>Provide organization and adult contact details. Player documents and child data are not collected here.</p>
            <label>Organization type<select value={application.organization_type} onChange={(e) => setApplication({ ...application, organization_type: e.target.value })}><option value="academy">Academy</option><option value="school">School</option><option value="club">Club</option><option value="independent_team">Independent team</option></select></label>
            <label>Organization name<input required value={application.organization_name} onChange={(e) => setApplication({ ...application, organization_name: e.target.value })} /></label>
            <div className="portal-form-row"><label>Registration number (optional)<input value={application.registration_number} onChange={(e) => setApplication({ ...application, registration_number: e.target.value })} /></label><label>County<input value={application.county} onChange={(e) => setApplication({ ...application, county: e.target.value })} /></label></div>
            <div className="portal-form-row"><label>Town<input value={application.town} onChange={(e) => setApplication({ ...application, town: e.target.value })} /></label><label>Physical address (optional)<input value={application.physical_address} onChange={(e) => setApplication({ ...application, physical_address: e.target.value })} /></label></div>
            <label>Primary contact name<input required value={application.primary_contact_name} onChange={(e) => setApplication({ ...application, primary_contact_name: e.target.value })} /></label>
            <div className="portal-form-row"><label>Contact email<input type="email" required value={application.primary_contact_email} onChange={(e) => setApplication({ ...application, primary_contact_email: e.target.value })} /></label><label>Contact phone<input required value={application.primary_contact_phone} onChange={(e) => setApplication({ ...application, primary_contact_phone: e.target.value })} /></label></div>
            <label>Expected number of teams<input type="number" min="1" max="100" required value={application.intended_team_count} onChange={(e) => setApplication({ ...application, intended_team_count: e.target.value })} /></label>
            <fieldset><legend>Intended categories (optional)</legend><div className="portal-category-options">{categories.map((category) => <label key={category}><input type="checkbox" checked={application.intended_categories.includes(category)} onChange={(e) => setApplication({ ...application, intended_categories: e.target.checked ? [...application.intended_categories, category] : application.intended_categories.filter((item) => item !== category) })} />{category}</label>)}</div></fieldset>
            <label className="portal-consent"><input type="checkbox" required checked={application.rules_accepted} onChange={(e) => setApplication({ ...application, rules_accepted: e.target.checked })} />I confirm I am authorized to submit this organization application and consent to being contacted about its review.</label>
            <button className="button button-dark" disabled={busy}>{busy ? "Submitting…" : "Submit for administrator review"}</button>
          </form>}
        </> : hasPortalRole ? <>
          <div className="portal-role-summary"><CheckCircle2 size={18} /><span>Authorized role(s): {roles.map((row) => row.role.replaceAll("_", " ")).join(", ")}</span></div>
          {canReview && <><div className="admin-metric-grid"><div className="admin-metric"><strong>{adminStats.applications}</strong><small>Total applications</small></div><div className="admin-metric success"><strong>{adminStats.approvedAcademies}</strong><small>Approved academies</small></div><div className="admin-metric warning"><strong>{adminStats.pendingApplications}</strong><small>Awaiting action</small></div><div className="admin-metric danger"><strong>{adminStats.rejectedApplications}</strong><small>Rejected applications</small></div><div className="admin-metric"><strong>{adminStats.teams}</strong><small>Registered teams</small></div><div className="admin-metric warning"><strong>{adminStats.teamSubmissions}</strong><small>Team submissions</small></div></div><div className="portal-application-list"><h2>Pending Academy Approvals <span className="live-pill">LIVE</span></h2>{applications.filter((app) => app.status !== "approved" && app.status !== "rejected").length === 0 ? <p>No applications are awaiting review.</p> : applications.filter((app) => app.status !== "approved" && app.status !== "rejected").map((app) => <article className="portal-application-item" key={app.id}><div><strong>{app.organization_name}</strong><span className="portal-application-status">{statusLabel(app.status)}</span></div><p>Reference: <code>{app.application_reference}</code> · Submitted {new Date(app.created_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</p>{app.review_notes && <p className="portal-review-note">Applicant message: {app.review_notes}</p>}{app.status !== "approved" && <div className="portal-review-actions"><button disabled={busy} onClick={() => void review(app, "under_review")}>Mark reviewing</button><button disabled={busy} onClick={() => void review(app, "more_information_required")}>Request information</button><button disabled={busy} onClick={() => void review(app, "rejected")}>Reject</button><button disabled={busy} onClick={() => void review(app, "approved")}>Approve academy</button></div>}</article>)}</div></>}
          {isAdmin && <section className="portal-invite-panel"><h2>Invite a Match Official</h2><p>The invitation email links to the Match Official Portal; database authorization is limited to the selected fixture.</p>{fixtures.length === 0 ? <p>No fixtures are currently available in your authorized scope.</p> : <form className="portal-form" onSubmit={inviteOfficial}><label>Official email<input type="email" required autoComplete="email" value={officialEmail} onChange={(event) => setOfficialEmail(event.target.value)} /></label><label>Assign to fixture<select required value={officialFixtureId} onChange={(event) => setOfficialFixtureId(event.target.value)}>{fixtures.map((fixture) => <option key={fixture.id} value={fixture.id}>{fixtureLabel(fixture)}</option>)}</select></label><button className="button button-dark" disabled={busy}>{busy ? "Sending invitation…" : "Invite and assign"}</button></form>}</section>}
          {portal === "administration" && !canReview && <p className="portal-auth-footnote">Tournament Administrator access is limited to the assigned edition. Academy application approvals and system-wide visibility belong to the Super Administrator.</p>}
        {portal === "official" && <section className="portal-application-list"><h2>Your assigned matches</h2>{fixtures.length === 0 ? <p>No match assignments are available to this account.</p> : fixtures.map((fixture) => <article className="portal-application-item" key={fixture.id}><div><strong>{fixture.home_name || "Home"} v {fixture.away_name || "Away"}</strong><span className="portal-application-status">{statusLabel(fixture.match_status)}</span></div><p>{fixtureLabel(fixture)}</p><button type="button" className="button button-outline button-small" onClick={() => setOfficialResult(current => ({ ...current, fixtureId: fixture.id }))}>Enter report</button></article>)}{fixtures.length > 0 && <form className="portal-form portal-invite-panel" onSubmit={submitOfficialResult}><h2>Submit match report</h2><label>Match<select required value={officialResult.fixtureId} onChange={event => setOfficialResult({ ...officialResult, fixtureId: event.target.value })}><option value="">Select an assigned match</option>{fixtures.map(fixture => <option key={fixture.id} value={fixture.id}>{fixture.home_name || "Home"} v {fixture.away_name || "Away"}</option>)}</select></label><div className="portal-form-row"><label>Home score<input type="number" min="0" required value={officialResult.homeScore} onChange={event => setOfficialResult({ ...officialResult, homeScore: event.target.value })} /></label><label>Away score<input type="number" min="0" required value={officialResult.awayScore} onChange={event => setOfficialResult({ ...officialResult, awayScore: event.target.value })} /></label></div><div className="portal-form-row"><label>Home shots<input type="number" min="0" value={officialResult.homeShots} onChange={event => setOfficialResult({ ...officialResult, homeShots: event.target.value })} /></label><label>Away shots<input type="number" min="0" value={officialResult.awayShots} onChange={event => setOfficialResult({ ...officialResult, awayShots: event.target.value })} /></label></div><div className="portal-form-row"><label>Home fouls<input type="number" min="0" value={officialResult.homeFouls} onChange={event => setOfficialResult({ ...officialResult, homeFouls: event.target.value })} /></label><label>Away fouls<input type="number" min="0" value={officialResult.awayFouls} onChange={event => setOfficialResult({ ...officialResult, awayFouls: event.target.value })} /></label></div><label>Official notes<textarea value={officialResult.notes} onChange={event => setOfficialResult({ ...officialResult, notes: event.target.value })} /></label><button className="button button-dark" disabled={busy}>{busy ? "Submitting…" : "Submit for approval"}</button></form>}<p className="portal-auth-footnote">Only assigned fixtures are returned by the database. Reports stay pending until a Super Admin approves them.</p></section>}
        </> : <div className="portal-role-summary pending"><ShieldCheck size={18} /><span>No {portal === "administration" ? "administrator" : "Match Official"} role is assigned to this account yet. Contact the system owner; signing in does not grant access.</span></div>}
      </section>}
    </main><footer className={`site-footer${isFullScreenAdmin ? " admin-dashboard-chrome" : ""}`}><Link href="/" className="brand-link">Kilele Challenge Cup</Link><span>Football only · Kenya</span></footer></div>;
}
