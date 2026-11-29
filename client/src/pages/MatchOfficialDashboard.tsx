import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  Bell, CalendarDays, CheckCircle2, ChevronDown, ClipboardList, Flag,
  LayoutDashboard, LogOut, MapPin, Menu, ShieldCheck, UserRound, X,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  eventLabel, fixtureSubtitle, fixtureTitle, formatKickoff, matchEventTypes,
  relationOne, roleLabel, statusLabel,
  type MatchEvent, type MatchEventType, type MatchFixture, type MatchOfficialAssignment,
  type MatchOfficialProfile, type MatchReportCase, type MatchResult,
} from "@/lib/match-operations";

type Props = { session: Session };
type NavKey = "dashboard" | "matches" | "entry" | "reports" | "notifications" | "account";
type DraftEvent = {
  localId: string;
  event_type: MatchEventType;
  minute: string;
  team_side: "home" | "away" | "neutral";
  details: string;
};

type DashboardMatch = MatchFixture & { assignment_role: MatchOfficialAssignment["assignment_role"] };

const navigation: { key: NavKey; label: string; icon: typeof LayoutDashboard }[] = [
  { key: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "matches", label: "My Matches", icon: CalendarDays },
  { key: "entry", label: "Enter Match Result", icon: Flag },
  { key: "reports", label: "Match Reports", icon: ClipboardList },
  { key: "notifications", label: "Notifications", icon: Bell },
  { key: "account", label: "Account Settings", icon: UserRound },
];

function relationArray<T>(value: T[] | T | null): T[] {
  return Array.isArray(value) ? value : value ? [value] : [];
}

function dateOrder(a: DashboardMatch, b: DashboardMatch) {
  if (!a.kickoff_at && !b.kickoff_at) return 0;
  if (!a.kickoff_at) return 1;
  if (!b.kickoff_at) return -1;
  return new Date(a.kickoff_at).getTime() - new Date(b.kickoff_at).getTime();
}

function formatScore(result: MatchResult | undefined) {
  return result ? `${result.home_score} – ${result.away_score}` : "—";
}

export default function MatchOfficialDashboard({ session }: Props) {
  const [section, setSection] = useState<NavKey>("dashboard");
  const [profile, setProfile] = useState<MatchOfficialProfile | null>(null);
  const [matches, setMatches] = useState<DashboardMatch[]>([]);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [reports, setReports] = useState<MatchReportCase[]>([]);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [selectedFixtureId, setSelectedFixtureId] = useState("");
  const [homeScore, setHomeScore] = useState("");
  const [awayScore, setAwayScore] = useState("");
  const [draftEvents, setDraftEvents] = useState<DraftEvent[]>([]);
  const [eventForm, setEventForm] = useState<DraftEvent>({
    localId: "", event_type: "goal", minute: "", team_side: "neutral", details: "",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const resultByFixture = useMemo(() => new Map(results.map((row) => [row.fixture_id, row])), [results]);
  const reportByFixture = useMemo(() => new Map(reports.map((row) => [row.fixture_id, row])), [reports]);
  const selectedMatch = matches.find((row) => row.id === selectedFixtureId) ?? matches[0] ?? null;
  const selectedResult = selectedMatch ? resultByFixture.get(selectedMatch.id) : undefined;
  const selectedReport = selectedMatch ? reportByFixture.get(selectedMatch.id) : undefined;
  const selectedEvents = selectedMatch ? events.filter((event) => event.fixture_id === selectedMatch.id && event.is_current !== false) : [];
  const isCentreReferee = selectedMatch?.assignment_role === "centre_referee";
  const upcomingCount = matches.filter((row) => row.match_status === "scheduled").length;
  const liveCount = matches.filter((row) => row.match_status === "live").length;
  const awaitingCount = reports.filter((row) => row.report_status === "submitted" || row.report_status === "disputed").length;

  async function loadDashboard() {
    setLoading(true);
    setError("");
    const [profileQuery, assignmentQuery] = await Promise.all([
      supabase.from("match_official_profiles")
        .select("user_id,email,full_name,phone,official_role,license_number,is_active,created_at")
        .eq("user_id", session.user.id).maybeSingle(),
      supabase.from("match_official_assignments")
        .select("id,fixture_id,official_user_id,assignment_role,created_at")
        .eq("official_user_id", session.user.id).order("created_at", { ascending: false }).limit(200),
    ]);
    if (profileQuery.error) setError(profileQuery.error.message);
    else setProfile(profileQuery.data as MatchOfficialProfile | null);
    if (assignmentQuery.error) {
      setError(assignmentQuery.error.message);
      setMatches([]); setResults([]); setReports([]); setEvents([]); setLoading(false);
      return;
    }
    const assignmentRows = (assignmentQuery.data ?? []) as MatchOfficialAssignment[];
    const fixtureIds = [...new Set(assignmentRows.map((row) => row.fixture_id))];
    if (fixtureIds.length === 0 || profileQuery.data?.is_active === false) {
      setMatches([]); setResults([]); setReports([]); setEvents([]); setLoading(false);
      return;
    }
    const [fixtureQuery, resultQuery, reportQuery, eventQuery] = await Promise.all([
      supabase.from("fixtures").select(
        "id,edition_id,category_id,home_academy_id,away_academy_id,kickoff_at,scheduled_end_at,venue,match_status,edition:tournament_editions!fixtures_edition_id_fkey(name,season_label),category:tournament_categories!fixtures_category_id_fkey(name,age_band),home:academies!fixtures_home_academy_id_fkey(name),away:academies!fixtures_away_academy_id_fkey(name)",
      ).in("id", fixtureIds).limit(200),
      supabase.from("match_results").select("fixture_id,home_score,away_score,is_published,approved_at,created_at")
        .in("fixture_id", fixtureIds).limit(200),
      supabase.from("match_report_cases").select("fixture_id,report_status,submitted_by,submitted_at,reviewed_by,reviewed_at,review_notes,revision,updated_at")
        .in("fixture_id", fixtureIds).limit(200),
      supabase.from("match_events").select("id,fixture_id,event_type,minute,team_side,details,is_current,recorded_by,created_at")
        .in("fixture_id", fixtureIds).order("minute", { ascending: true, nullsFirst: false }).limit(1000),
    ]);
    const failed = [fixtureQuery.error, resultQuery.error, reportQuery.error, eventQuery.error].find(Boolean);
    if (failed) setError(failed?.message ?? "Match data could not be loaded.");
    const fixtureRows = (fixtureQuery.data ?? []) as unknown as MatchFixture[];
    const assignmentRoleByFixture = new Map(assignmentRows.map((row) => [row.fixture_id, row.assignment_role]));
    const withRole = fixtureRows.map((row) => ({
      ...row,
      assignment_role: assignmentRoleByFixture.get(row.id) ?? "centre_referee",
    })) as DashboardMatch[];
    setMatches(withRole.sort(dateOrder));
    setResults((resultQuery.data ?? []) as MatchResult[]);
    setReports((reportQuery.data ?? []) as MatchReportCase[]);
    setEvents((eventQuery.data ?? []) as MatchEvent[]);
    setSelectedFixtureId((current) => current && fixtureIds.includes(current) ? current : withRole[0]?.id ?? "");
    setLoading(false);
  }

  useEffect(() => { void loadDashboard(); }, [session.user.id]);

  useEffect(() => {
    if (!selectedMatch) {
      setHomeScore(""); setAwayScore(""); setDraftEvents([]);
      return;
    }
    const result = resultByFixture.get(selectedMatch.id);
    setHomeScore(result ? String(result.home_score) : "");
    setAwayScore(result ? String(result.away_score) : "");
    setDraftEvents([]);
    setEventForm({ localId: "", event_type: "goal", minute: "", team_side: "neutral", details: "" });
  }, [selectedMatch?.id, selectedResult?.home_score, selectedResult?.away_score]);

  function selectSection(key: NavKey) {
    setSection(key); setMenuOpen(false); setError(""); setNotice("");
  }

  function selectMatch(fixtureId: string) {
    setSelectedFixtureId(fixtureId);
    setSection("entry");
    setMenuOpen(false);
  }

  function addEvent() {
    setError(""); setNotice("");
    if (eventForm.event_type === "incident" && !eventForm.details.trim()) {
      setError("Add a short incident summary before adding this event."); return;
    }
    if (eventForm.minute && (!Number.isInteger(Number(eventForm.minute)) || Number(eventForm.minute) < 0 || Number(eventForm.minute) > 150)) {
      setError("Match minute must be between 0 and 150."); return;
    }
    setDraftEvents((current) => [...current, { ...eventForm, localId: crypto.randomUUID() }]);
    setEventForm({ ...eventForm, localId: "", minute: "", details: "" });
  }

  async function saveReport(isFinal: boolean) {
    if (!selectedMatch) return;
    setBusy(true); setError(""); setNotice("");
    const home = homeScore.trim() === "" ? null : Number(homeScore);
    const away = awayScore.trim() === "" ? null : Number(awayScore);
    if (isCentreReferee && ((home === null) !== (away === null))) {
      setError("Enter both home and away scores, or leave both empty while saving events only.");
      setBusy(false); return;
    }
    if (isCentreReferee && isFinal && (home === null || away === null)) {
      setError("Enter both final scores before submitting the full-time report.");
      setBusy(false); return;
    }
    if (isCentreReferee && home !== null && away !== null && (!Number.isInteger(home) || !Number.isInteger(away) || home < 0 || away < 0)) {
      setError("Scores must be whole numbers of zero or higher.");
      setBusy(false); return;
    }
    try {
      const { data, error: submitError } = await supabase.rpc("submit_match_report", {
        requested_fixture_id: selectedMatch.id,
        requested_home_score: isCentreReferee ? home : null,
        requested_away_score: isCentreReferee ? away : null,
        requested_is_final: isFinal,
        requested_events: draftEvents.map(({ event_type, minute, team_side, details }) => ({
          event_type,
          minute: minute === "" ? null : Number(minute),
          team_side,
          details: details.trim() || null,
        })),
      });
      if (submitError) throw submitError;
      setNotice(isFinal
        ? "Full-time report submitted to the Super Administrator for review. It is not public until approved."
        : `Match update saved to Supabase${draftEvents.length ? ` with ${draftEvents.length} event${draftEvents.length === 1 ? "" : "s"}` : ""}.`);
      setDraftEvents([]);
      await loadDashboard();
      if (!data && !submitError) setNotice("Match update saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The match report could not be saved.");
    } finally { setBusy(false); }
  }

  async function requestPasswordReset() {
    if (!session.user.email) { setError("No email address is available for password recovery."); return; }
    setBusy(true); setError(""); setNotice("");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(session.user.email, {
      redirectTo: `${window.location.origin}/portal?portal=official&set-password=1`,
    });
    if (resetError) setError(resetError.message);
    else setNotice("If the account can receive recovery emails, password reset instructions have been sent.");
    setBusy(false);
  }

  async function signOut() {
    await supabase.auth.signOut();
    window.location.assign("/portal?portal=official");
  }

  const emptyAssignments = !loading && matches.length === 0;
  const scoreSection = selectedMatch ? <section className="official-match-entry-panel">
    <div className="official-panel-heading"><div><p className="official-kicker">MATCH REPORT</p><h2>{fixtureTitle(selectedMatch)}</h2><p>{fixtureSubtitle(selectedMatch)}</p></div>
      <span className={`official-status-pill ${selectedReport?.report_status ?? selectedMatch.match_status}`}>{statusLabel(selectedReport?.report_status ?? selectedMatch.match_status)}</span>
    </div>
    <div className="official-match-meta"><span><CalendarDays size={15} />{formatKickoff(selectedMatch.kickoff_at)}</span><span><MapPin size={15} />{selectedMatch.venue ?? "Venue not set"}</span><span><ShieldCheck size={15} />{roleLabel(selectedMatch.assignment_role)}</span></div>
    {!isCentreReferee && <p className="official-role-notice">Your appointment allows event reporting. Only the assigned Centre Referee may enter the score and submit the final result.</p>}
    <div className="official-scoreboard">
      <div className="official-score-team"><span className="official-team-label">HOME</span><strong>{relationOne(selectedMatch.home)?.name ?? "Home side"}</strong></div>
      {isCentreReferee ? <div className="official-score-inputs"><label><span>Home</span><input aria-label="Home score" type="number" min="0" step="1" value={homeScore} onChange={(event) => setHomeScore(event.target.value)} /></label><b>–</b><label><span>Away</span><input aria-label="Away score" type="number" min="0" step="1" value={awayScore} onChange={(event) => setAwayScore(event.target.value)} /></label></div>
        : <div className="official-score-display">{formatScore(selectedResult)}</div>}
      <div className="official-score-team away"><span className="official-team-label">AWAY</span><strong>{relationOne(selectedMatch.away)?.name ?? "Away side"}</strong></div>
    </div>
    {selectedReport?.review_notes && <p className="official-review-note"><strong>Administrator feedback:</strong> {selectedReport.review_notes}</p>}
    <div className="official-event-builder"><div className="official-section-title"><div><p className="official-kicker">ON-PITCH EVENTS</p><h3>Add to the match timeline</h3></div><span>{draftEvents.length} unsaved</span></div>
      <div className="official-event-form">
        <label>Event<select value={eventForm.event_type} onChange={(event) => setEventForm({ ...eventForm, event_type: event.target.value as MatchEventType })}>{matchEventTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
        <label>Minute<input inputMode="numeric" type="number" min="0" max="150" placeholder="—" value={eventForm.minute} onChange={(event) => setEventForm({ ...eventForm, minute: event.target.value })} /></label>
        <label>Side<select value={eventForm.team_side} onChange={(event) => setEventForm({ ...eventForm, team_side: event.target.value as DraftEvent["team_side"] })}><option value="neutral">Match / neutral</option><option value="home">Home</option><option value="away">Away</option></select></label>
        <label className="official-event-details">Details<input maxLength={500} placeholder="Optional summary; do not include player names or personal details" value={eventForm.details} onChange={(event) => setEventForm({ ...eventForm, details: event.target.value })} /></label>
        <button className="official-secondary-button" type="button" onClick={addEvent}>Add event</button>
      </div>
      {draftEvents.length > 0 && <div className="official-draft-events" aria-label="Events not yet saved">{draftEvents.map((event, index) => <div key={event.localId}><span>{event.minute ? `${event.minute}′ · ` : ""}{eventLabel(event.event_type)} · {statusLabel(event.team_side)}</span><button type="button" aria-label={`Remove event ${index + 1}`} onClick={() => setDraftEvents((current) => current.filter((item) => item.localId !== event.localId))}>Remove</button></div>)}</div>}
    </div>
    <div className="official-submit-row">{isCentreReferee ? <><button className="official-primary-button" type="button" disabled={busy || (!draftEvents.length && homeScore.trim() === "" && awayScore.trim() === "")} onClick={() => void saveReport(false)}>{busy ? "Saving…" : "Save live update"}</button><button className="official-final-button" type="button" disabled={busy || homeScore.trim() === "" || awayScore.trim() === ""} onClick={() => void saveReport(true)}>{busy ? "Submitting…" : "Submit full-time report"}</button></> : <button className="official-primary-button" type="button" disabled={busy || draftEvents.length === 0} onClick={() => void saveReport(false)}>{busy ? "Saving…" : "Submit event updates"}</button>}
      <p>Submitted reports are reviewed by an authorized administrator. Unapproved or disputed results are excluded from public standings.</p>
    </div>
  </section> : <section className="official-empty-state"><CalendarDays size={22} /><h2>No match selected</h2><p>Choose one of your assigned matches to open its report.</p></section>;

  function renderEvents(fixtureId: string) {
    const saved = events.filter((event) => event.fixture_id === fixtureId && event.is_current !== false);
    if (!saved.length) return <p className="official-muted">No pitch events have been recorded for this match.</p>;
    return <ol className="official-timeline">{saved.map((event) => <li key={event.id}><span className="official-timeline-minute">{event.minute === null ? "—" : `${event.minute}′`}</span><span><strong>{eventLabel(event.event_type)}</strong><small>{statusLabel(event.team_side)}{event.details ? ` · ${event.details}` : ""}</small></span></li>)}</ol>;
  }

  const sectionTitle = navigation.find((item) => item.key === section)?.label ?? "Dashboard";

  return <div className="official-workspace">
    <header className="official-topbar"><a className="official-brand" href="/"><img src="/kilele.jpeg" alt="Kilele crest" /><span><strong>Kilele Challenge Cup</strong><small>Match operations</small></span></a><div className="official-topbar-right"><span className="official-user-email">{session.user.email}</span><button className="official-signout" type="button" onClick={() => void signOut()}><LogOut size={15} /> Sign out</button><button className="official-mobile-menu" type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} onClick={() => setMenuOpen((value) => !value)}>{menuOpen ? <X size={19} /> : <Menu size={19} />}</button></div></header>
    <div className="official-workspace-body">
      <aside className={`official-sidebar ${menuOpen ? "open" : ""}`}><div className="official-sidebar-title"><span>WORKSPACE</span><strong>{profile?.full_name ?? "Match Official"}</strong><small>{profile ? roleLabel(profile.official_role) : "Assigned matches only"}</small></div><nav aria-label="Match Official navigation">{navigation.map(({ key, label, icon: Icon }) => <button type="button" key={key} className={section === key ? "active" : ""} onClick={() => selectSection(key)}><Icon size={17} /><span>{label}</span>{key === "reports" && awaitingCount > 0 && <i>{awaitingCount}</i>}</button>)}</nav><div className="official-sidebar-foot"><ShieldCheck size={16} /><span>Secure, assignment-scoped access</span></div></aside>
      <main className="official-content"><div className="official-content-heading"><div><p className="official-kicker">MATCH OFFICIAL PORTAL</p><h1>{section === "dashboard" ? `Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 18 ? "afternoon" : "evening"}${profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""}` : sectionTitle}</h1><p>{section === "dashboard" ? "Your appointed fixtures and matchday reporting." : "Tournament information and actions within your assigned match scope."}</p></div><button className="official-refresh-button" type="button" onClick={() => void loadDashboard()} disabled={loading}><ChevronDown size={15} />{loading ? "Refreshing…" : "Refresh data"}</button></div>
        {error && <p className="official-message error" role="alert">{error}</p>}{notice && <p className="official-message success" role="status">{notice}</p>}
        {loading ? <div className="official-loading" role="status">Loading assigned match data…</div> : profile && !profile.is_active ? <section className="official-empty-state"><ShieldCheck size={24} /><h2>Official access is inactive</h2><p>Your account cannot open match records while it is inactive. Contact the Super Administrator if you believe this is an error.</p></section> : !profile ? <section className="official-empty-state"><ShieldCheck size={24} /><h2>Official profile not found</h2><p>This account has no active Match Official profile. Contact the Super Administrator; access is not granted by signing in alone.</p></section> : section === "dashboard" ? <>
          <section className="official-dashboard-hero"><div><p className="official-kicker">KILELE CHALLENGE CUP · MATCHDAY OPERATIONS</p><h2>Ready for the next whistle?</h2><p>Your appointed fixtures, live match records and review status in one secure workspace.</p></div><div className="official-hero-mark"><ShieldCheck size={28} /><span>ASSIGNMENT<br />SCOPED</span></div></section><div className="official-stat-grid"><article><span>Assigned matches</span><strong>{matches.length}</strong><small>Your authorized appointments</small></article><article><span>Upcoming</span><strong>{upcomingCount}</strong><small>Scheduled assignments</small></article><article><span>Live</span><strong>{liveCount}</strong><small>Matches in progress</small></article><article><span>Awaiting decision</span><strong>{awaitingCount}</strong><small>Reports with an admin</small></article></div>
          <div className="official-dashboard-grid"><section className="official-list-panel"><div className="official-section-title"><div><p className="official-kicker">YOUR APPOINTMENTS</p><h2>Next matches</h2></div><button className="official-link-button" type="button" onClick={() => selectSection("matches")}>View all</button></div>{matches.length === 0 ? <div className="official-empty-inline"><p>No fixtures are assigned to this account yet.</p><span>Your Super Administrator will assign matches here when the official schedule is ready.</span></div> : matches.slice(0, 4).map((match) => <button type="button" className="official-match-list-row" key={match.id} onClick={() => selectMatch(match.id)}><span className={`official-match-dot ${match.match_status}`} /><span className="official-match-row-copy"><strong>{fixtureTitle(match)}</strong><small>{fixtureSubtitle(match)} · {formatKickoff(match.kickoff_at)}</small></span><span className="official-match-row-role">{roleLabel(match.assignment_role)}</span><span className="official-row-score">{formatScore(resultByFixture.get(match.id))}</span></button>)}</section>
            <section className="official-list-panel official-quick-panel"><p className="official-kicker">REPORTING STATUS</p><h2>One shared match record</h2><p>Events and scores are saved to Supabase. A Centre Referee submits the final report; the Super Administrator reviews it before the result appears publicly.</p><div><CheckCircle2 size={17} /><span>Only assigned fixtures are available to this account.</span></div><div><ShieldCheck size={17} /><span>Disputed and unapproved results do not update standings.</span></div></section></div>
          {selectedMatch && <><div className="official-dashboard-entry-head"><div><p className="official-kicker">SELECTED MATCH</p><h2>{fixtureTitle(selectedMatch)}</h2></div><button className="official-link-button" type="button" onClick={() => selectSection("entry")}>Open report <ChevronDown size={14} /></button></div>{scoreSection}<section className="official-list-panel official-timeline-panel"><div className="official-section-title"><div><p className="official-kicker">MATCH TIMELINE</p><h2>Recorded events</h2></div><span>{selectedEvents.length} events</span></div>{renderEvents(selectedMatch.id)}</section></>}
        </> : section === "matches" ? <section className="official-list-panel"><div className="official-section-title"><div><p className="official-kicker">ASSIGNED FIXTURES</p><h2>My matches</h2></div><span>{matches.length} assigned</span></div>{matches.length === 0 ? <div className="official-empty-inline"><p>No match assignments are available.</p><span>Only fixtures explicitly assigned to your account will appear here.</span></div> : matches.map((match) => <button type="button" key={match.id} className="official-match-list-row expanded" onClick={() => selectMatch(match.id)}><span className={`official-match-dot ${match.match_status}`} /><span className="official-match-row-copy"><strong>{fixtureTitle(match)}</strong><small>{fixtureSubtitle(match)} · {formatKickoff(match.kickoff_at)} · {match.venue ?? "Venue not set"}</small></span><span className="official-match-row-role">{roleLabel(match.assignment_role)}</span><span className={`official-status-pill ${reportByFixture.get(match.id)?.report_status ?? match.match_status}`}>{statusLabel(reportByFixture.get(match.id)?.report_status ?? match.match_status)}</span></button>)}</section> : section === "entry" ? <div className="official-entry-grid">{matches.length === 0 ? <section className="official-empty-state"><CalendarDays size={22} /><h2>No assigned matches</h2><p>Match reporting opens after an administrator assigns a fixture to your account.</p></section> : <><section className="official-list-panel official-match-picker"><label htmlFor="official-match-select">Select an assigned fixture</label><select id="official-match-select" value={selectedMatch?.id ?? ""} onChange={(event) => setSelectedFixtureId(event.target.value)}>{matches.map((match) => <option key={match.id} value={match.id}>{fixtureTitle(match)} · {formatKickoff(match.kickoff_at)}</option>)}</select></section>{scoreSection}<section className="official-list-panel official-timeline-panel"><div className="official-section-title"><div><p className="official-kicker">MATCH TIMELINE</p><h2>Recorded events</h2></div><span>{selectedEvents.length} events</span></div>{renderEvents(selectedMatch?.id ?? "")}</section></>}</div> : section === "reports" ? <section className="official-list-panel"><div className="official-section-title"><div><p className="official-kicker">REPORT HISTORY</p><h2>Your match reports</h2></div><span>{reports.length} reports</span></div>{reports.length === 0 ? <div className="official-empty-inline"><p>No reports have been submitted.</p><span>Live updates and final reports for your assigned matches will be listed here.</span></div> : reports.slice().sort((a, b) => b.updated_at.localeCompare(a.updated_at)).map((report) => { const match = matches.find((row) => row.id === report.fixture_id); return <article className="official-report-row" key={report.fixture_id}><div><strong>{match ? fixtureTitle(match) : "Assigned match"}</strong><small>{match ? fixtureSubtitle(match) : "Match details unavailable"} · Updated {formatKickoff(report.updated_at)}</small>{report.review_notes && <p>Administrator note: {report.review_notes}</p>}</div><span className={`official-status-pill ${report.report_status}`}>{statusLabel(report.report_status)}</span>{match && <button className="official-link-button" type="button" onClick={() => selectMatch(match.id)}>Open</button>}</article>; })}</section> : section === "notifications" ? <section className="official-empty-state"><Bell size={22} /><h2>No match updates yet</h2><p>Assignment changes and administrator report decisions will appear here when notifications are connected to real tournament events.</p></section> : <section className="official-list-panel official-account-panel"><div className="official-account-mark"><UserRound size={22} /></div><p className="official-kicker">PRIVATE ACCOUNT</p><h2>{profile.full_name}</h2><dl><div><dt>Email</dt><dd>{profile.email}</dd></div><div><dt>Official designation</dt><dd>{roleLabel(profile.official_role)}</dd></div><div><dt>Phone</dt><dd>{profile.phone || "Not provided"}</dd></div><div><dt>License / identification</dt><dd>{profile.license_number || "Not provided"}</dd></div><div><dt>Account status</dt><dd>{profile.is_active ? "Active" : "Inactive"}</dd></div></dl><button className="official-secondary-button" type="button" disabled={busy} onClick={() => void requestPasswordReset()}>{busy ? "Please wait…" : "Send password reset email"}</button><p className="official-muted">Keep login details private. Account activation and assignment permissions are managed by the Super Administrator.</p></section>}
        {emptyAssignments && section !== "dashboard" && section !== "entry" && <p className="official-scope-footnote">Your account is active, but no matches are assigned yet. No sample data is shown.</p>}
      </main>
    </div>
    {menuOpen && <button className="official-menu-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}
  </div>;
}
