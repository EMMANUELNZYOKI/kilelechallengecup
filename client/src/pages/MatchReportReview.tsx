import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, CircleAlert, FileClock, RefreshCw, RotateCcw, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  eventLabel, fixtureSubtitle, fixtureTitle, formatKickoff, relationOne, statusLabel,
  type MatchEvent, type MatchFixture, type MatchOfficialProfile, type MatchReportCase, type MatchResult,
} from "@/lib/match-operations";

type Props = { fixtures: MatchFixture[] };
type ReviewDecision = "approved" | "disputed" | "rejected" | "requires_correction";

export default function MatchReportReview({ fixtures }: Props) {
  const [cases, setCases] = useState<MatchReportCase[]>([]);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [events, setEvents] = useState<MatchEvent[]>([]);
  const [officials, setOfficials] = useState<MatchOfficialProfile[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [expanded, setExpanded] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyFixture, setBusyFixture] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const resultByFixture = useMemo(() => new Map(results.map((row) => [row.fixture_id, row])), [results]);
  const fixtureById = useMemo(() => new Map(fixtures.map((row) => [row.id, row])), [fixtures]);
  const officialById = useMemo(() => new Map(officials.map((row) => [row.user_id, row])), [officials]);
  const pendingCount = cases.filter((row) => row.report_status === "submitted" || row.report_status === "disputed").length;

  async function loadReports() {
    setLoading(true); setError("");
    const [caseQuery, resultQuery, eventQuery, officialQuery] = await Promise.all([
      supabase.from("match_report_cases").select("fixture_id,report_status,submitted_by,submitted_at,reviewed_by,reviewed_at,review_notes,revision,updated_at").order("updated_at", { ascending: false }).limit(300),
      supabase.from("match_results").select("fixture_id,home_score,away_score,is_published,approved_at,created_at").limit(300),
      supabase.from("match_events").select("id,fixture_id,event_type,minute,team_side,details,is_current,recorded_by,created_at").order("minute", { ascending: true, nullsFirst: false }).limit(1000),
      supabase.from("match_official_profiles").select("user_id,email,full_name,phone,official_role,license_number,is_active,created_at").limit(300),
    ]);
    const failure = caseQuery.error ?? resultQuery.error ?? eventQuery.error ?? officialQuery.error;
    if (failure) setError(failure.message);
    setCases((caseQuery.data ?? []) as MatchReportCase[]);
    setResults((resultQuery.data ?? []) as MatchResult[]);
    setEvents((eventQuery.data ?? []) as MatchEvent[]);
    setOfficials((officialQuery.data ?? []) as MatchOfficialProfile[]);
    setLoading(false);
  }

  useEffect(() => { void loadReports(); }, [fixtures.map((fixture) => fixture.id).join("|")]);

  async function review(fixtureId: string, decision: ReviewDecision) {
    const reason = reasons[fixtureId]?.trim() ?? "";
    if (decision !== "approved" && reason.length < 5) {
      setError("Enter a clear review reason (at least five characters) before disputing, rejecting or returning a report.");
      return;
    }
    setBusyFixture(fixtureId); setError(""); setNotice("");
    const { error: reviewError } = await supabase.rpc("review_match_report", {
      requested_fixture_id: fixtureId,
      requested_decision: decision,
      requested_message: reason || null,
    });
    if (reviewError) setError(reviewError.message);
    else {
      setNotice(`Report ${decision === "approved" ? "approved and published" : statusLabel(decision).toLowerCase()}.`);
      await loadReports();
    }
    setBusyFixture("");
  }

  const activeCases = cases.filter((row) => ["submitted", "disputed", "approved", "rejected", "requires_correction"].includes(row.report_status));
  const orderedCases = activeCases.slice().sort((a, b) => {
    const priority = (status: string) => status === "disputed" ? 0 : status === "submitted" ? 1 : 2;
    return priority(a.report_status) - priority(b.report_status) || b.updated_at.localeCompare(a.updated_at);
  });

  return <section className="official-report-review" aria-labelledby="report-review-title">
    <div className="official-admin-heading"><div><p className="official-kicker">ADMINISTRATOR REVIEW</p><h2 id="report-review-title">Match Reports</h2><p>Review the Centre Referee’s submitted score and event record. Only an approval publishes the final result.</p></div><button type="button" className="official-refresh-button" onClick={() => void loadReports()} disabled={loading}><RefreshCw size={14} />{loading ? "Refreshing…" : "Refresh"}</button></div>
    {error && <p className="official-message error" role="alert">{error}</p>}{notice && <p className="official-message success" role="status">{notice}</p>}
    <div className="official-review-summary"><span><FileClock size={17} />{pendingCount} awaiting decision</span><span><ShieldCheck size={17} />{cases.filter((row) => row.report_status === "approved").length} approved</span><span><CircleAlert size={17} />{cases.filter((row) => row.report_status === "disputed").length} disputed</span></div>
    {loading ? <p className="official-muted">Loading authorized reports…</p> : orderedCases.length === 0 ? <div className="official-empty-inline"><p>No match reports have been submitted.</p><span>Reports from appointed officials will appear here. With no fixtures and assignments yet, this queue is empty.</span></div> : <div className="official-review-list">{orderedCases.map((report) => {
      const fixture = fixtureById.get(report.fixture_id);
      const result = resultByFixture.get(report.fixture_id);
      const matchEvents = events.filter((event) => event.fixture_id === report.fixture_id && event.is_current !== false);
      const submitter = report.submitted_by ? officialById.get(report.submitted_by) : null;
      const isOpen = expanded === report.fixture_id;
      const canDecide = report.report_status === "submitted" || report.report_status === "disputed";
      return <article className="official-review-card" key={report.fixture_id}>
        <div className="official-review-card-head"><div><p className="official-kicker">{fixture ? fixtureSubtitle(fixture) : "Fixture details unavailable"}</p><h3>{fixture ? fixtureTitle(fixture) : "Assigned match report"}</h3><p>{fixture ? `${formatKickoff(fixture.kickoff_at)} · ${fixture.venue ?? "Venue not set"}` : `Fixture ${report.fixture_id.slice(0, 8)}`}</p></div><span className={`official-status-pill ${report.report_status}`}>{statusLabel(report.report_status)}</span></div>
        <div className="official-review-score-strip"><div><span>{relationOne(fixture?.home)?.name ?? "Home side"}</span><strong>{result ? result.home_score : "—"}</strong></div><b>–</b><div><strong>{result ? result.away_score : "—"}</strong><span>{relationOne(fixture?.away)?.name ?? "Away side"}</span></div></div>
        <div className="official-review-meta"><span>Submitted by <strong>{submitter?.full_name ?? "Match Official"}</strong></span><span>{formatKickoff(report.submitted_at)}</span><span>Revision {report.revision}</span></div>
        {report.review_notes && <p className="official-review-note"><strong>Administrator note:</strong> {report.review_notes}</p>}
        <button type="button" className="official-review-toggle" onClick={() => setExpanded(isOpen ? "" : report.fixture_id)}>{isOpen ? "Hide match events" : `Review match events (${matchEvents.length})`}</button>
        {isOpen && <div className="official-review-events">{matchEvents.length ? <ul>{matchEvents.map((event) => <li key={event.id}><strong>{event.minute === null ? "—" : `${event.minute}′`} · {eventLabel(event.event_type)} · {statusLabel(event.team_side)}</strong>{event.details && <p>{event.details}</p>}</li>)}</ul> : <p>No pitch events were recorded with this report.</p>}</div>}
        {canDecide && <div className="official-review-actions"><label>Review reason or resolution message<textarea minLength={5} maxLength={2000} placeholder="Required to dispute, reject or return for correction" value={reasons[report.fixture_id] ?? ""} onChange={(event) => setReasons({ ...reasons, [report.fixture_id]: event.target.value })} /></label><div className="official-review-buttons"><button type="button" className="official-approve-button" disabled={busyFixture === report.fixture_id} onClick={() => void review(report.fixture_id, "approved")}><CheckCircle2 size={15} />Approve and publish</button><button type="button" className="official-secondary-button" disabled={busyFixture === report.fixture_id} onClick={() => void review(report.fixture_id, "disputed")}><CircleAlert size={15} />Mark disputed</button><button type="button" className="official-secondary-button" disabled={busyFixture === report.fixture_id} onClick={() => void review(report.fixture_id, "requires_correction")}><RotateCcw size={15} />Return for correction</button><button type="button" className="official-danger-button" disabled={busyFixture === report.fixture_id} onClick={() => void review(report.fixture_id, "rejected")}>Reject report</button></div></div>}
      </article>;
    })}</div>}
  </section>;
}
