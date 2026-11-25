import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardList,
  FileCheck2,
  Files,
  Filter,
  Flag,
  Home,
  LockKeyhole,
  MapPin,
  MoreHorizontal,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
  Users,
  UsersRound,
} from "lucide-react";

type NavItem = { label: string; href: string; icon: typeof Home };
const navigation: NavItem[] = [
  { label: "Overview", href: "/organizer", icon: Home },
  { label: "Tournaments", href: "/tournaments", icon: Trophy },
  { label: "Academies", href: "/academy", icon: UsersRound },
  { label: "Player registry", href: "/players", icon: Users },
  { label: "Age review queue", href: "/organizer/review", icon: ShieldCheck },
  { label: "Fixtures & results", href: "/organizer/fixtures", icon: CalendarDays },
  { label: "Resources", href: "/resources", icon: Files },
];

const roster = [
  { ref: "P-014", team: "U13 · Demo academy", age: "Age to confirm", verification: "Review required", tone: "amber" },
  { ref: "P-022", team: "U15 · Demo academy", age: "Age to confirm", verification: "Awaiting review", tone: "blue" },
  { ref: "P-031", team: "U11 · Demo academy", age: "Age to confirm", verification: "Not submitted", tone: "gray" },
  { ref: "P-046", team: "U13 · Demo academy", age: "Age to confirm", verification: "Ready for review", tone: "green" },
];

const cases = [
  { ref: "CASE-028", player: "Player P-014", academy: "Sample academy · Nairobi County", division: "U13", reason: "DOB extraction needs confirmation", age: "Not confirmed", status: "Needs review", tone: "amber" },
  { ref: "CASE-024", player: "Player P-022", academy: "Sample academy · Coast Region", division: "U15", reason: "Certificate image quality is low", age: "Not calculated", status: "Action needed", tone: "red" },
  { ref: "CASE-019", player: "Player P-046", academy: "Sample academy · Central Region", division: "U13", reason: "Organizer check pending", age: "Provisional only", status: "In queue", tone: "blue" },
];

function BrandMark() {
  return <Link href="/" className="brand-link"><span className="brand-symbol" aria-hidden="true"><span /></span><span className="brand-wordmark"><strong>KILELE</strong><small>CHALLENGE CUP · KENYA</small></span></Link>;
}

function StatusBadge({ children, tone = "gray" }: { children: React.ReactNode; tone?: string }) {
  return <span className={`status-badge status-${tone}`}><span />{children}</span>;
}

function WorkspaceFrame({ children, title, subtitle, current }: { children: React.ReactNode; title: string; subtitle: string; current: string }) {
  return <div className="workspace-shell">
    <aside className="workspace-sidebar">
      <div className="sidebar-brand"><BrandMark /><span className="preview-label">SYSTEM PREVIEW</span></div>
      <div className="workspace-context"><span className="context-icon"><Flag size={16} /></span><span><small>VIEWING AS</small><b>Organizer workspace</b></span><ChevronDown size={14} /></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="workspace-nav" aria-label="Workspace navigation">
        {navigation.map((item) => { const Icon = item.icon; const active = item.href === current || (current === "/academy" && item.href === "/academy"); return <Link href={item.href} key={item.href} className={`workspace-nav-link ${active ? "active" : ""}`}><Icon size={17} /><span>{item.label}</span>{item.label === "Age review queue" && <span className="nav-count">03</span>}</Link>; })}
      </nav>
      <div className="sidebar-bottom-card"><div className="sidebar-bottom-icon"><LockKeyhole size={16} /></div><b>Privacy-first by design</b><p>Private player documents are not available in this preview.</p><Link href="/resources">View safeguards <ArrowRight size={13} /></Link></div>
      <Link href="/" className="back-to-site"><ArrowLeft size={15} /> Public tournament portal</Link>
    </aside>
    <div className="workspace-main">
      <header className="workspace-topbar"><div className="breadcrumb">Football Kenya <ChevronRight size={14} /> <span>{title}</span></div><div className="topbar-tools"><span className="sample-workspace-pill"><span /> SAMPLE WORKSPACE</span><button className="icon-button" aria-label="Search"><Search size={18} /></button><button className="icon-button" aria-label="Notifications"><Bell size={18} /><i /></button><div className="user-avatar">OP</div></div></header>
      <main className="workspace-content"><div className="workspace-title-row"><div><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> FOOTBALL TOURNAMENT OPERATIONS</div><h1>{title}</h1><p>{subtitle}</p></div><span className="demo-callout"><ShieldAlert size={15} /> Sample data only</span></div>{children}</main>
    </div>
  </div>;
}

function MetricCard({ icon: Icon, label, value, detail, tone = "green" }: { icon: typeof Users; label: string; value: string; detail: string; tone?: string }) {
  return <div className="metric-card"><span className={`metric-icon metric-${tone}`}><Icon size={19} /></span><div><span className="metric-label">{label}</span><strong>{value}</strong><small>{detail}</small></div><MoreHorizontal size={17} className="metric-more" /></div>;
}

function AcademyView() {
  return <><div className="metric-grid"><MetricCard icon={UsersRound} label="Roster entries" value="28" detail="Synthetic demo count" /><MetricCard icon={ShieldCheck} label="Ready for review" value="06" detail="No eligibility decision implied" tone="amber" /><MetricCard icon={Trophy} label="Teams entered" value="04" detail="Sample academy workspace" tone="blue" /><MetricCard icon={CalendarDays} label="Upcoming events" value="02" detail="Illustrative listings only" tone="purple" /></div>
    <section className="panel-card roster-panel"><div className="panel-heading"><div><span className="mini-label">ACADEMY ROSTER</span><h2>Player records</h2><p>Use reference IDs in this demo. No real child information is shown.</p></div><button className="button button-dark button-small" onClick={() => window.alert("Real player entry and certificate upload are not enabled in this preview.")}>Add player <ArrowRight size={15} /></button></div><div className="toolbar"><div className="search-box"><Search size={16} /><span>Search by player reference</span></div><button className="filter-button"><Filter size={15} /> Filter <ChevronDown size={14} /></button><span className="table-count">4 SAMPLE RECORDS</span></div><div className="table-wrap"><table><thead><tr><th>PLAYER REF</th><th>TEAM / DIVISION</th><th>AGE AT CUTOFF</th><th>RECORD STATUS</th><th /></tr></thead><tbody>{roster.map((player) => <tr key={player.ref}><td><span className="player-ref"><span className="player-avatar">{player.ref.slice(-2)}</span><b>{player.ref}</b></span></td><td>{player.team}</td><td>{player.age}</td><td><StatusBadge tone={player.tone}>{player.verification}</StatusBadge></td><td><button className="row-menu" aria-label={`Options for ${player.ref}`}><MoreHorizontal size={17} /></button></td></tr>)}</tbody></table></div><div className="panel-footer"><span>Showing synthetic sample rows</span><Link href="/players">Open player registry <ArrowRight size={14} /></Link></div></section>
    <div className="info-callout"><LockKeyhole size={18} /><div><b>Real certificate uploads are not active in this preview.</b><p>The eventual intake flow must use private storage and role checks. Never upload a real birth certificate here.</p></div></div></>;
}

function ReviewView() {
  return <><div className="review-banner"><span className="review-banner-icon"><ShieldAlert size={19} /></span><div><b>Organizer review—not an automated verdict.</b><p>These examples show possible review reasons only. Extracted data is provisional; the authorized reviewer checks the source document and records a decision.</p></div><span className="review-banner-count">03 SAMPLE CASES</span></div><div className="review-controls"><div><button className="filter-button"><SlidersHorizontal size={15} /> All review cases <ChevronDown size={14} /></button><button className="filter-button">All counties <ChevronDown size={14} /></button></div><span className="table-count">SORTED BY PRIORITY</span></div><section className="panel-card review-panel"><div className="table-wrap"><table><thead><tr><th>CASE / PLAYER REF</th><th>ACADEMY</th><th>DIVISION</th><th>REVIEW REASON</th><th>STATUS</th><th /></tr></thead><tbody>{cases.map((item) => <tr key={item.ref}><td><span className="case-reference">{item.ref}</span><b className="case-player">{item.player}</b></td><td>{item.academy}</td><td><span className="division-chip">{item.division}</span><small className="table-subline">Age {item.age.toLowerCase()}</small></td><td>{item.reason}<small className="table-subline">OCR is not an authenticity check</small></td><td><StatusBadge tone={item.tone}>{item.status}</StatusBadge></td><td><button className="review-row-button" onClick={() => window.alert("Review actions are placeholders. No document or real player data is available in this demo.")}>Review <ChevronRight size={14} /></button></td></tr>)}</tbody></table></div><div className="panel-footer"><span>3 illustrative cases · no real documents linked</span><span className="privacy-inline"><LockKeyhole size={13} /> Demo only · no sign-in or private records</span></div></section><div className="review-guidance"><div className="guidance-mark"><Check size={18} /></div><div><b>Review principles</b><p>Check the certificate and tournament cutoff date, document uncertainty, and allow correction or appeal. Never make a final decision from OCR alone.</p></div><Link href="/resources">Read safeguards <ArrowRight size={14} /></Link></div></>;
}

function OrganizerView() {
  return <><div className="metric-grid"><MetricCard icon={Trophy} label="Published events" value="02" detail="Demo setup only" /><MetricCard icon={UsersRound} label="Academies" value="18" detail="Synthetic overview" tone="blue" /><MetricCard icon={ClipboardList} label="Review queue" value="03" detail="Sample cases" tone="amber" /><MetricCard icon={CalendarDays} label="Fixtures" value="—" detail="No real schedule configured" tone="purple" /></div><div className="organizer-columns"><section className="panel-card"><div className="panel-heading"><div><span className="mini-label">EVENT SETUP</span><h2>Tournament operations</h2><p>Organize age rules and match-day information.</p></div><button className="button button-dark button-small" onClick={() => window.alert("Tournament creation is a planned workflow, not active in this preview.")}>Create tournament <ArrowRight size={15} /></button></div><div className="operation-list"><Link href="/tournaments" className="operation-row"><span className="operation-icon"><Trophy size={18} /></span><span><b>Tournaments & divisions</b><small>Events, categories and eligibility rules</small></span><ChevronRight size={16} /></Link><Link href="/organizer/fixtures" className="operation-row"><span className="operation-icon"><CalendarDays size={18} /></span><span><b>Schedules & fixtures</b><small>Match times, venues and results</small></span><ChevronRight size={16} /></Link><Link href="/organizer/review" className="operation-row"><span className="operation-icon operation-icon-warn"><ShieldCheck size={18} /></span><span><b>Player age review</b><small>Human review of flagged eligibility cases</small></span><ChevronRight size={16} /></Link></div></section><section className="panel-card readiness-card"><span className="mini-label">PLATFORM READINESS</span><h2>Build trust into the process.</h2><p>Before any real event uses this system, define the cutoff date, evidence rules, authorized roles, and correction process.</p><div className="readiness-item"><span className="ready-check"><Check size={13} /></span>Football-only scope</div><div className="readiness-item"><span className="ready-check"><Check size={13} /></span>Sample data separated</div><div className="readiness-item pending"><span />Secure document workflow pending</div><Link href="/resources" className="card-link">View platform safeguards <ArrowRight size={15} /></Link></section></div></>;
}

function ListView({ section }: { section: string }) {
  const content: Record<string, { icon: typeof Trophy; eyebrow: string; title: string; description: string; note: string; bullets: string[] }> = {
    "/tournaments": { icon: Trophy, eyebrow: "EVENT DIRECTORY", title: "Tournaments", description: "Football event listings, age divisions, entry requirements, and organizer-owned cut-off rules belong here.", note: "No real tournament details are configured in this preview.", bullets: ["Tournament profile and organizer contact", "Age categories with explicit cutoff dates", "Academy registration status and deadlines"] },
    "/players": { icon: Users, eyebrow: "PLAYER RECORDS", title: "Player registry", description: "Academies manage roster references and event eligibility, while birth-certificate files remain private and access-controlled.", note: "This view contains synthetic IDs only; document intake is disabled.", bullets: ["Player reference and academy/team assignment", "Tournament-specific age calculation status", "Private document status with reviewer audit trail"] },
    "/organizer/fixtures": { icon: CalendarDays, eyebrow: "MATCH CENTRE", title: "Fixtures & results", description: "Published match schedules, venues, results, and standings for football tournaments.", note: "Fixture, result, and standings data will appear once an organizer publishes a real event.", bullets: ["Filter fixtures by tournament and division", "Publish results and standings", "Keep schedule changes visible to participating academies"] },
    "/resources": { icon: Files, eyebrow: "RULES & GUIDANCE", title: "Resource centre", description: "A central library for tournament rules, registration guidance, safeguarding information, and academy procedures.", note: "Draft policy documents must be approved before real child records are collected.", bullets: ["Tournament rules and age-cutoff policy", "Guardian consent and correction process", "Document access, retention, and reporting guidance"] },
  };
  const data = content[section] ?? content["/tournaments"];
  const Icon = data.icon;
  return <section className="panel-card structural-card"><span className="structural-icon"><Icon size={22} /></span><span className="mini-label">{data.eyebrow} · STRUCTURE PREVIEW</span><h2>{data.title}</h2><p>{data.description}</p><div className="structural-list">{data.bullets.map((item) => <div key={item}><span><Check size={14} /></span>{item}</div>)}</div><div className="structural-note"><ShieldCheck size={17} />{data.note}</div></section>;
}

export default function Workspace() {
  const [location] = useLocation();
  let title = "Organizer overview";
  let subtitle = "A single control room for Kenya's youth football tournaments.";
  let content: React.ReactNode = <OrganizerView />;
  let current = "/organizer";
  if (location === "/academy") { title = "Academy workspace"; subtitle = "Manage your teams and player records for tournament entry."; content = <AcademyView />; current = "/academy"; }
  if (location === "/organizer/review") { title = "Age review queue"; subtitle = "Resolve eligibility questions with a documented human review."; content = <ReviewView />; current = "/organizer/review"; }
  if (["/tournaments", "/players", "/organizer/fixtures", "/resources"].includes(location)) { const titles: Record<string, [string, string, string]> = { "/tournaments": ["Tournaments", "Manage football events, age divisions, cutoff dates, and registration windows.", "Tournaments"], "/players": ["Player registry", "Keep player identity and event-age records separate from public listings.", "Player registry"], "/organizer/fixtures": ["Fixtures & results", "Publish the official schedule, results, standings, and venue information.", "Fixtures & results"], "/resources": ["Resource centre", "Rules, registration guidance, safeguarding, and document policies.", "Resources"] }; const [pageTitle, pageSubtitle, navTitle] = titles[location]; title = pageTitle; subtitle = pageSubtitle; content = <ListView section={location} />; current = navigation.find((item) => item.label === navTitle)?.href ?? "/organizer"; }
  return <WorkspaceFrame title={title} subtitle={subtitle} current={current}>{content}</WorkspaceFrame>;
}
