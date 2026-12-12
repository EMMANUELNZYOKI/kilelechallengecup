import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Bell, Building2, CalendarDays, CheckCircle2, ClipboardList, FileCheck2, Flag, LockKeyhole, Mail, MapPin, Menu, MessageCircle, Phone, RefreshCw, Trophy, UsersRound, X } from "lucide-react";
import { codeResourceComingSoon, codeResources, type CodeResource, type CodeResourceCategory } from "@/lib/code-resources";
import { getPublicContent, getPublicMatchCentre, getPublicStandings, type PublicContentKind, type PublicMatch, type PublicRecord, type PublicStanding } from "@/lib/public-data";

type InfoPage = {
  eyebrow: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyText: string;
  points: string[];
  icon: typeof Trophy;
  dataKind?: PublicContentKind;
};

type ContentState =
  | { status: "idle" | "loading" }
  | { status: "error" }
  | { status: "success"; records: PublicRecord[] };

const pages: Record<string, InfoPage> = {
  "/about": {
    eyebrow: "ABOUT KILELE CHALLENGE CUP",
    title: "A football tournament platform for academies across Kenya.",
    description: "Kilele Challenge Cup connects youth football academies through organized categories, scheduled fixtures, matchday operations and a shared results record. Academy account creation and organization applications are open.",
    emptyTitle: "Tournament information is being prepared",
    emptyText: "The organizers will publish the competition profile, dates, venues and committee details here when those details are confirmed.",
    points: ["Football-only competition", "Tournament rules published by organizers", "Academy applications reviewed before approval"],
    icon: Flag,
  },
  "/categories": {
    eyebrow: "COMPETITION CATEGORIES",
    title: "Category rules will be clear before registration opens.",
    description: "This page shows only categories that organizers have published for an official tournament edition. No age bands or eligibility cutoffs are assumed.",
    emptyTitle: "No official categories published",
    emptyText: "Categories and eligibility rules will appear after organizers configure and publish a tournament edition.",
    points: ["Organizer-defined age bands", "Published eligibility cutoffs", "Official format and squad rules"],
    icon: Trophy,
    dataKind: "categories",
  },
  "/academies": {
    eyebrow: "PARTICIPATING ACADEMIES",
    title: "An official directory, when approved entries are available.",
    description: "Only academy profiles approved by the organizers are listed in this directory.",
    emptyTitle: "No academies published",
    emptyText: "Approved academy profiles will appear here when organizers publish them. Academy representatives can apply through the Academy Portal.",
    points: ["Approved academy profiles only", "Public details selected by organizers", "Organizer-reviewed entries"],
    icon: UsersRound,
    dataKind: "academies",
  },
  "/fixtures": {
    eyebrow: "OFFICIAL FIXTURES",
    title: "The match schedule, published by tournament organizers.",
    description: "Only fixtures linked to a published tournament, category and approved academy records are shown.",
    emptyTitle: "Fixtures are not published",
    emptyText: "No official tournament schedule is available yet. Fixtures will appear after organizers confirm and publish them.",
    points: ["Official kickoff times", "Published venue information", "Clear schedule updates"],
    icon: CalendarDays,
    dataKind: "fixtures",
  },
  "/results": {
    eyebrow: "APPROVED RESULTS",
    title: "A clear record of completed matches.",
    description: "Only approved, published results for completed fixtures are shown here.",
    emptyTitle: "No approved results available",
    emptyText: "Results will appear when matches have been played and an authorized organizer publishes the confirmed score.",
    points: ["Completed fixtures only", "Tournament and category shown", "Approved scores only"],
    icon: CheckCircle2,
    dataKind: "results",
  },
  "/standings": {
    eyebrow: "COMPETITION TABLES",
    title: "Standings that follow the published rules.",
    description: "Tables depend on official results and organizer-approved points and tie-break rules.",
    emptyTitle: "Standings are not available yet",
    emptyText: "An official tournament edition and approved results are needed before standings can be displayed. Only approved completed matches contribute.",
    points: ["Derived from approved final scores", "3 points for a win, 1 for a draw", "Unapproved and disputed reports excluded"],
    icon: ClipboardList,
    dataKind: "standings",
  },
  "/match-centre": {
    eyebrow: "MATCH CENTRE",
    title: "Follow official match updates.",
    description: "This page lists fixtures that organizers have marked live. It is not a real-time scoring feed.",
    emptyTitle: "No live matches published",
    emptyText: "There is no public fixture currently marked live. Match updates will appear after official publication.",
    points: ["Scheduled, live and completed states", "Official match details", "Organizer-approved updates"],
    icon: Bell,
    dataKind: "live",
  },
  "/announcements": {
    eyebrow: "TOURNAMENT UPDATES",
    title: "Official notices from the organizers.",
    description: "Only approved announcements that organizers have published are shown.",
    emptyTitle: "No official announcements",
    emptyText: "Tournament notices will appear here after organizers publish them.",
    points: ["Publication dates shown", "Edition-linked updates", "No unconfirmed contact claims"],
    icon: Bell,
    dataKind: "announcements",
  },
  "/contact": {
    eyebrow: "CONTACT",
    title: "Reach the Kilele Challenge Cup team directly.",
    description: "Use the official phone, WhatsApp and email contacts below for registration questions, tournament information and organizer support.",
    emptyTitle: "Contact the organizers",
    emptyText: "Choose a direct contact option below to call, message or email the Kilele Challenge Cup team.",
    points: ["Official organizer contacts", "Call or message on WhatsApp", "Email for detailed enquiries"],
    icon: MapPin,
  },
  "/resources": {
    eyebrow: "RESOURCE CENTRE",
    title: "Official information, organised and easy to use.",
    description: "Find approved Kilele tournament rules, team documents, match resources and travel guidance in one place. Available documents can be opened or downloaded directly.",
    emptyTitle: "No official resources published",
    emptyText: "Approved Kilele documents will appear here when organizers publish them.",
    points: ["Tournament documents", "Match-day resources", "Team and player forms", "Travel guidance"],
    icon: FileCheck2,
    dataKind: "resources",
  },
  "/registration": {
    eyebrow: "FOOTBALL CATEGORY REGISTRATION",
    title: "Start with an academy account and application.",
    description: "Academy representatives can create an account and submit their organization for review. The planned entry fee is KES 15,000 per category; late entry is intended to cost more.",
    emptyTitle: "Academy application opens in the Academy Portal",
    emptyText: "Create an account, verify your email, then submit your academy organization and contact details for review.",
    points: ["Academy applications require administrator approval", "KES 15,000/category is the planned entry fee", "Paystack and late-entry surcharge are not active"],
    icon: FileCheck2,
  },
  "/login": {
    eyebrow: "PORTAL ACCESS",
    title: "Choose a secure portal.",
    description: "Academy representatives may create an account. Administration and Match Official access requires trusted role assignment; sign-in alone grants no privileges.",
    emptyTitle: "Use the portal directory",
    emptyText: "Academy account creation and sign-in are available in the Academy Portal. Administrator and Match Official roles are not self-assigned.",
    points: ["Academy access follows application review", "Administration access is operator-assigned", "Active Match Officials can report published played fixtures"],
    icon: LockKeyhole,
  },
  "/register-academy": {
    eyebrow: "ACADEMY REGISTRATION",
    title: "Create an account and apply for your academy.",
    description: "The academy onboarding flow is open for verified-email accounts and organization/contact details. Planned entry remains KES 15,000 per category, with a higher late-entry charge.",
    emptyTitle: "Use the secure Academy Portal to apply",
    emptyText: "The official categories, age cutoffs, deadlines, team caps, late-entry surcharge and payment instructions still need confirmation.",
    points: ["Coach or academy owner creates and manages the academy account", "Add teams and choose from the officially published categories", "Review the official category and eligibility requirements", "Pay KES 15,000 for each category; late entry will cost more", "Complete the registration steps published by the organizers"],
    icon: FileCheck2,
  },
};

function BrandMark() {
  return <span className="brand-lockup"><img className="brand-symbol" src="/kilele.jpeg" alt="Kilele Challenge Cup crest" /><span className="brand-wordmark"><strong>Kilele Challenge Cup</strong><small>KENYA · FOOTBALL</small></span></span>;
}

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [location] = useLocation();
  const closeMenu = () => setMenuOpen(false);
  const isActive = (path: string) => location === path;

  return <header className={`site-header${menuOpen ? " menu-open" : ""}`}>
    <Link href="/" className="brand-link"><BrandMark /></Link>
    <button className="site-menu-toggle" type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} aria-controls="public-info-site-nav" onClick={() => setMenuOpen(open => !open)}>
      {menuOpen ? <X size={20} /> : <Menu size={20} />}
    </button>
    <nav id="public-info-site-nav" className={`site-nav${menuOpen ? " is-open" : ""}`} aria-label="Public navigation">
      <Link href="/football#overview" className={isActive("/football") ? "is-active" : undefined} aria-current={isActive("/football") ? "page" : undefined} onClick={closeMenu}>Football</Link>
      <Link href="/categories" className={isActive("/categories") ? "is-active" : undefined} aria-current={isActive("/categories") ? "page" : undefined} onClick={closeMenu}>Categories</Link>
      <Link href="/fixtures" className={isActive("/fixtures") ? "is-active" : undefined} aria-current={isActive("/fixtures") ? "page" : undefined} onClick={closeMenu}>Fixtures</Link>
      <Link href="/results" className={isActive("/results") ? "is-active" : undefined} aria-current={isActive("/results") ? "page" : undefined} onClick={closeMenu}>Results</Link>
      <Link href="/resources" className={isActive("/resources") ? "is-active" : undefined} aria-current={isActive("/resources") ? "page" : undefined} onClick={closeMenu}>Resources</Link>
      <Link href="/about" className={isActive("/about") ? "is-active" : undefined} aria-current={isActive("/about") ? "page" : undefined} onClick={closeMenu}>About</Link>
      <Link href="/contact" className={isActive("/contact") ? "is-active" : undefined} aria-current={isActive("/contact") ? "page" : undefined} onClick={closeMenu}>Contact</Link>
      <Link href="/portals" className={isActive("/portals") ? "is-active" : undefined} aria-current={isActive("/portals") ? "page" : undefined} onClick={closeMenu}>Portal access</Link>
    </nav>
    <div className="header-actions"><Link href="/portals" className="button button-dark button-small" onClick={closeMenu}>Portal access <ArrowRight size={15} /></Link></div>
  </header>;
}

function RecordList({ records }: { records: PublicRecord[] }) {
  return <div className="public-record-list">{records.map((record) => <article className="public-record-card" key={record.id}><div className="public-record-copy">{record.subtitle && <span className="mini-label">{record.subtitle}</span>}<h2>{record.title}</h2>{record.body && <p className="public-record-body">{record.body}</p>}{record.details.length > 0 && <div className="public-record-details">{record.details.map((detail) => <span key={detail}>{detail}</span>)}</div>}</div></article>)}</div>;
}

function PublicFixturesView({ matches, onRefresh }: { matches: PublicMatch[]; onRefresh: () => void }) {
  const dates = [...new Set(matches.filter((match) => match.kickoff_at).map((match) => match.kickoff_at!.slice(0, 10)))].sort();
  const [selectedDate, setSelectedDate] = useState(() => new URLSearchParams(window.location.search).get("date") || dates[0] || "");
  const [ageBand, setAgeBand] = useState("all");
  const [venue, setVenue] = useState("all");
  const [academy, setAcademy] = useState("all");
  const [status, setStatus] = useState("all");
  const ageBands = [...new Set(matches.map((match) => match.age_band || match.category_name || "Competition"))].sort();
  const venues = [...new Set(matches.map((match) => match.venue).filter((value): value is string => Boolean(value)))].sort();
  const academies = [...new Set(matches.flatMap((match) => [match.home_name, match.away_name]))].sort();
  const dateMatches = matches.filter((match) => !selectedDate || (match.kickoff_at ?? "").slice(0, 10) === selectedDate);
  const filtered = dateMatches.filter((match) => (ageBand === "all" || (match.age_band || match.category_name || "Competition") === ageBand) && (venue === "all" || match.venue === venue) && (academy === "all" || match.home_name === academy || match.away_name === academy) && (status === "all" || (status === "scheduled" ? !match.report_status : status === "live" ? match.report_status === "live" : match.report_status === "approved")));
  const grouped = [...new Map(filtered.map((match) => [match.category_id, [] as PublicMatch[]])).entries()];
  filtered.forEach((match) => grouped.find(([key]) => key === match.category_id)?.[1].push(match));
  const labelDate = (value: string) => new Intl.DateTimeFormat("en-KE", { weekday: "short", day: "numeric", month: "short" }).format(new Date(`${value}T12:00:00`));
  const time = (value: string | null) => value ? new Intl.DateTimeFormat("en-KE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Nairobi" }).format(new Date(value)) : "Time TBC";
  const matchState = (match: PublicMatch) => match.report_status === "approved" ? "FT" : match.report_status === "live" ? "LIVE" : match.match_status === "cancelled" ? "OFF" : time(match.kickoff_at);

  return <section className="public-fixtures-centre" aria-label="KCP fixtures match centre"><div className="public-fixtures-summary"><div><span className="mini-label">FOOTBALL MATCH CENTRE</span><h2>Fixtures and live scores</h2><p>All times are East Africa Time (EAT). Scores appear only after an assigned Match Official submits them.</p></div><div className="public-fixtures-summary-actions"><button type="button" className="button button-light button-small" onClick={onRefresh}><RefreshCw size={15} /> Refresh official scores</button><Link href="/standings" className="button button-dark button-small">View standings <ArrowRight size={15} /></Link></div></div><div className="public-matchday-tabs" aria-label="Matchdays">{dates.length === 0 ? <span>No published matchdays</span> : dates.map((date) => <button type="button" key={date} className={selectedDate === date ? "is-selected" : undefined} onClick={() => setSelectedDate(date)}>{labelDate(date)}</button>)}</div><div className="public-fixture-filters"><label>Age group<select value={ageBand} onChange={(event) => setAgeBand(event.target.value)}><option value="all">All age groups</option>{ageBands.map((value) => <option key={value} value={value}>{value}</option>)}</select></label><label>Venue<select value={venue} onChange={(event) => setVenue(event.target.value)}><option value="all">All venues</option>{venues.map((value) => <option key={value} value={value}>{value}</option>)}</select></label><label>Academy<select value={academy} onChange={(event) => setAcademy(event.target.value)}><option value="all">All academies</option>{academies.map((value) => <option key={value} value={value}>{value}</option>)}</select></label><label>Status<select value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All matches</option><option value="scheduled">Scheduled</option><option value="live">Live</option><option value="approved">Final scores</option></select></label></div>{grouped.length === 0 ? <div className="empty-state-panel"><span className="empty-state-icon"><CalendarDays size={22} /></span><div className="empty-state-copy"><span className="mini-label">PUBLISHED FIXTURES</span><h2>No matches for this filter</h2><p>Fixtures will appear after the organizers publish the tournament schedule.</p></div></div> : <div className="public-fixture-groups">{grouped.map(([categoryId, categoryMatches]) => { const first = categoryMatches[0]; return <section className="public-fixture-group" key={categoryId}><div className="public-fixture-group-heading"><div><span className="mini-label">{first.age_band || "COMPETITION"}</span><h3>{first.category_name || "Competition"}</h3></div><span>{categoryMatches.length} match{categoryMatches.length === 1 ? "" : "es"}</span></div>{categoryMatches.map((match) => <article className="public-match-card" key={match.id}><div className="public-match-time"><strong>{matchState(match)}</strong><span>{match.kickoff_at ? labelDate(match.kickoff_at.slice(0, 10)) : "Date TBC"}</span></div><div className="public-match-teams"><span>{match.home_name}</span><b>{match.home_score !== null && match.away_score !== null ? `${match.home_score} – ${match.away_score}` : "vs"}</b><span>{match.away_name}</span></div><div className="public-match-meta"><span>{match.venue || "Venue TBC"}</span><span>{match.report_status === "approved" ? "Approved result" : match.report_status === "live" ? "Live update" : "Scheduled"}</span></div></article>)}</section>; })}</div>}</section>;
}

function PublicResourcesView({ resources }: { resources: CodeResource[] }) {
  const categories: CodeResourceCategory[] = ["Tournament Documents", "Match Documents", "Team Documents", "Travel Documents"];
  return <section className="public-resource-centre" aria-label="Published resource centre">
    <div className="public-resource-lead"><div><span className="mini-label">KILELE CHALLENGE CUP RESOURCE CENTRE</span><h2>Tournament information, organised and easy to use.</h2><p>Find official rules, agreements, forms, match resources and travel guidance in one place.</p></div><div className="public-resource-lead-actions"><Link href="/registration" className="button button-dark button-small">Register an academy <ArrowRight size={15} /></Link><Link href="/contact" className="resource-text-link">Contact organisers <ArrowRight size={15} /></Link></div></div>
    {categories.map((category) => {
      const items = resources.filter((resource) => resource.category === category);
      const planned = codeResourceComingSoon[category];
      return <section className="public-resource-category" key={category}><div className="public-resource-category-heading"><span className="mini-label">RESOURCE CATEGORY</span><h2>{category}</h2><span>{items.length ? `${items.length} published ${items.length === 1 ? "document" : "documents"}` : "Documents being prepared"}</span></div><div className="public-resource-table"><div className="public-resource-table-head"><span>Document name</span><span>Description</span><span>PDF / Download</span></div>{items.length > 0 && items.map((resource) => <article className="public-resource-row" key={resource.id}><div><h3>{resource.title}</h3><small>Published {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium" }).format(new Date(resource.publishedAt))}</small></div><p>{resource.description}</p><div className="public-resource-actions">{resource.filePath ? <><a href={resource.filePath} target="_blank" rel="noreferrer">View PDF</a><a href={resource.filePath} target="_blank" rel="noreferrer" download>Download</a></> : <span>Published notice</span>}</div></article>)}{planned.map((item) => <article className="public-resource-row public-resource-coming-soon" key={item.title}><div><h3>{item.title}</h3><small>Official Kilele document · Coming soon</small></div><p>{item.description}</p><div className="public-resource-actions"><span>Coming soon</span></div></article>)}</div></section>;
    })}
    <div className="public-resource-help"><div><span className="mini-label">STILL LOOKING?</span><h2>Ask the Kilele team for the correct document.</h2><p>Contact the organizers if you need a resource that is not listed yet.</p></div><Link href="/contact" className="button button-dark button-small">Contact organisers <ArrowRight size={15} /></Link></div>
  </section>;
}

function ContactView() {
  const phone = "+254719479011";
  const whatsapp = "254719479011";
  const email = "kilelechallengecup@gmail.com";

  return <section className="contact-panel" aria-label="Kilele Challenge Cup contact options">
    <div className="contact-panel-heading"><span className="mini-label">KILELE CHALLENGE CUP</span><h2>Contact the tournament team</h2><p>For registration support, tournament information and general enquiries, use the official contacts below.</p></div>
    <div className="contact-card-grid">
      <a className="contact-card" href={`tel:${phone}`}><span className="contact-card-icon"><Phone size={19} /></span><span className="contact-card-copy"><span className="mini-label">DIRECT LINE</span><strong>{phone}</strong><small>Speak to the organizers directly.</small></span><span className="contact-card-action">Call now <ArrowRight size={15} /></span></a>
      <a className="contact-card" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer"><span className="contact-card-icon"><MessageCircle size={19} /></span><span className="contact-card-copy"><span className="mini-label">WHATSAPP SUPPORT</span><strong>Message Kilele</strong><small>Send a quick question on WhatsApp.</small></span><span className="contact-card-action">Open WhatsApp <ArrowRight size={15} /></span></a>
      <a className="contact-card" href={`mailto:${email}`}><span className="contact-card-icon"><Mail size={19} /></span><span className="contact-card-copy"><span className="mini-label">MAIN EMAIL</span><strong>{email}</strong><small>Send a detailed written enquiry.</small></span><span className="contact-card-action">Send email <ArrowRight size={15} /></span></a>
    </div>
    <div className="contact-callout"><div><span className="mini-label">NEED HELP NOW?</span><h3>Call or chat with the Kilele team</h3><p>Use the official number for direct calls and WhatsApp messages.</p></div><div className="contact-callout-actions"><a className="button button-dark button-small" href={`tel:${phone}`}><Phone size={15} /> Call now</a><a className="button button-dark button-small" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer"><MessageCircle size={15} /> Chat on WhatsApp</a></div></div>
  </section>;
}

function RegistrationView() {
  return <section className="registration-panel" aria-label="Academy registration">
    <div className="registration-panel-copy"><span className="registration-panel-icon"><Building2 size={22} /></span><div><span className="mini-label">ACADEMY REGISTRATION IS OPEN</span><h2>Register your academy</h2><p>Create an Academy Portal account and submit your organization for administrator review. It only takes a few steps to get started.</p><Link href="/portal?portal=academy" className="button button-dark registration-primary">Register an academy <ArrowRight size={16} /></Link><p className="registration-signin">Already have an account? <Link href="/portal?portal=academy">Sign in to the Academy Portal</Link></p></div></div>
    <div className="registration-steps" aria-label="Academy registration steps"><div><span>01</span><strong>Create an account</strong><p>Use your email to create a secure academy account.</p></div><div><span>02</span><strong>Verify your email</strong><p>Confirm your email address before continuing.</p></div><div><span>03</span><strong>Submit your academy</strong><p>Provide adult organization and contact details for review.</p></div></div>
  </section>;
}

function AboutView() {
  const journey = [
    ["01", "Academies come together", "Football academies enter through the same tournament pathway and bring their teams into one organized competition."],
    ["02", "Teams are placed in categories", "Approved teams are matched to the published category rules, fixtures and competition schedule."],
    ["03", "Every match has a purpose", "Teams play scheduled fixtures, build their standings and compete for a route to the final."],
    ["04", "Results shape the tournament", "Approved scores update the match centre, standings and the next stage of the competition."],
  ];
  const reasons = [
    { number: "01", icon: UsersRound, title: "Child-centred competition", text: "Kilele gives young players a clear, respectful football setting where participation, enjoyment and fair play matter alongside the result." },
    { number: "02", icon: CheckCircle2, title: "Organized matchdays", text: "Teams follow a published pathway with category rules, fixtures, match details and an accountable record of approved results." },
    { number: "03", icon: MapPin, title: "Purposeful playing venues", text: "Venue information is part of the tournament plan, helping academies, officials and families prepare for each matchday." },
    { number: "04", icon: Bell, title: "Clear match updates", text: "Fixtures, results, standings and official notices are brought together through the public match centre and tournament pages." },
    { number: "05", icon: Trophy, title: "Player development", text: "Meaningful fixtures give players opportunities to prepare, compete, learn from setbacks and build teamwork, discipline and confidence." },
    { number: "06", icon: Flag, title: "A stronger academy community", text: "Teams meet through football, share a structured competition and create connections that continue beyond one matchday." },
  ];

  return <section className="about-tournament" aria-label="How Kilele Challenge Cup works">
    <div className="about-tournament-intro"><div><span className="mini-label">THE KILELE IDEA</span><h2>One football platform for academies across Kenya.</h2><p>Kilele Challenge Cup brings youth football teams into one clear tournament system. Academies meet through organized categories, scheduled matches and a shared competition record.</p><p>The focus is football: prepare a team, play the fixture, respect the rules and earn the next result on the pitch.</p></div><div className="about-tournament-badge"><Trophy size={24} /><strong>FOOTBALL<br />TOGETHER</strong><small>Academies · Teams · Matchdays</small></div></div>
    <div className="about-journey"><div className="about-section-heading"><span className="mini-label">HOW THE TOURNAMENT WORKS</span><h3>From academy entry to the final whistle.</h3></div><div className="about-journey-grid">{journey.map(([number, title, text]) => <article key={number}><span>{number}</span><h4>{title}</h4><p>{text}</p></article>)}</div></div>
    <div className="about-reasons"><div className="about-section-heading"><span className="mini-label">WHY TEAMS CHOOSE KILELE</span><h3>A tournament experience built around the people behind every team.</h3><p>Good football needs more than a scoreline. It needs clear information, prepared matchdays and a setting that helps young players keep growing.</p></div><div className="about-reasons-grid">{reasons.map((reason) => { const Icon = reason.icon; return <article key={reason.number}><div className="about-reason-top"><span>{reason.number}</span><Icon size={19} /></div><h4>{reason.title}</h4><p>{reason.text}</p></article>; })}</div></div>
    <div className="about-expectations"><div><span className="mini-label">WHAT TEAMS CAN EXPECT</span><h3>One shared standard from preparation to progression.</h3></div><div className="about-expectation-list"><span><CheckCircle2 size={16} /> Published competition information</span><span><CheckCircle2 size={16} /> Organized fixtures and matchday details</span><span><CheckCircle2 size={16} /> Approved results and standings</span><span><CheckCircle2 size={16} /> A clear route to ask questions or get support</span></div></div>
    <div className="about-football-principles"><div><span className="mini-label">THE FOOTBALL BASIS</span><h3>A competition built around shared rules and shared opportunity.</h3></div><div className="about-principle-list"><div><UsersRound size={18} /><span><strong>Academy community</strong>Teams meet new opponents and build lasting football connections.</span></div><div><CheckCircle2 size={18} /><span><strong>Clear matchdays</strong>Fixtures, venues, results and standings follow the published tournament record.</span></div><div><Trophy size={18} /><span><strong>Fair progression</strong>Approved results determine how teams move through the competition.</span></div></div></div>
    <div className="about-tournament-actions"><div><span className="mini-label">READY TO TAKE PART?</span><h3>Start with your academy application.</h3></div><div><Link href="/registration" className="button button-dark button-small">Register an academy <ArrowRight size={15} /></Link><Link href="/contact" className="resource-text-link">Contact organisers <ArrowRight size={15} /></Link></div></div>
  </section>;
}

function PublicStandingsView({ rows, matches }: { rows: PublicStanding[]; matches: PublicMatch[] }) {
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedDate, setSelectedDate] = useState("");
  const [activeTab, setActiveTab] = useState<"standings" | "fixtures">("standings");
  const categories = [...new Map([...rows.map((row) => [row.category_id, row.category_name] as const), ...matches.map((match) => [match.category_id, match.category_name ?? "Competition"] as const)]).entries()];
  const dates = [...new Set(matches.filter((match) => match.kickoff_at).map((match) => match.kickoff_at!.slice(0, 10)))].sort();
  const categoryMatches = matches.filter((match) => selectedCategory === "all" || match.category_id === selectedCategory);
  const approvedMatches = categoryMatches.filter((match) => match.home_score !== null && match.away_score !== null && match.report_status);
  const throughMatches = approvedMatches.filter((match) => !selectedDate || (match.kickoff_at ?? "").slice(0, 10) <= selectedDate);
  const makeStandings = (): PublicStanding[] => {
    const map = new Map<string, PublicStanding>();
    const add = (match: PublicMatch, id: string, name: string, gf: number, ga: number, result: "win" | "draw" | "loss") => {
      const key = `${match.category_id}:${id}`;
      const old = map.get(key) ?? { edition_id: match.edition_id, edition_name: match.edition_name ?? "Competition", season_label: match.season_label ?? "", category_id: match.category_id, category_name: match.category_name ?? "Competition", age_band: match.age_band ?? "", academy_id: id, academy_name: name, played: 0, wins: 0, draws: 0, losses: 0, goals_for: 0, goals_against: 0, goal_difference: 0, points: 0 };
      old.played += 1; old.goals_for += gf; old.goals_against += ga; old.goal_difference = old.goals_for - old.goals_against;
      if (result === "win") { old.wins += 1; old.points += 3; } else if (result === "draw") { old.draws += 1; old.points += 1; } else old.losses += 1;
      map.set(key, old);
    };
    throughMatches.forEach((match) => { const home = match.home_score!; const away = match.away_score!; add(match, match.home_academy_id, match.home_name, home, away, home > away ? "win" : home === away ? "draw" : "loss"); add(match, match.away_academy_id, match.away_name, away, home, away > home ? "win" : home === away ? "draw" : "loss"); });
    return [...map.values()].sort((a, b) => b.points - a.points || b.goal_difference - a.goal_difference || b.goals_for - a.goals_for || a.academy_name.localeCompare(b.academy_name));
  };
  const calculatedRows = makeStandings();
  const groups = [...new Map(calculatedRows.map((row) => [`${row.edition_id}:${row.category_id}`, [] as PublicStanding[]])).entries()];
  calculatedRows.forEach((row) => groups.find(([key]) => key === `${row.edition_id}:${row.category_id}`)?.[1].push(row));
  const fixtureRows = categoryMatches.filter((match) => !selectedDate || (match.kickoff_at ?? "").slice(0, 10) === selectedDate).sort((a, b) => (a.kickoff_at ?? "").localeCompare(b.kickoff_at ?? ""));
  const teamStats = [...new Map(calculatedRows.map((row) => [row.academy_id, row])).values()].sort((a, b) => b.goals_for - a.goals_for).slice(0, 4);
  const formatDate = (value: string | null) => value ? new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "Date to be confirmed";

  return <section className="public-standings-shell" aria-label="Published match centre">
    <div className="public-standings-toolbar"><div><span className="mini-label">MATCH CENTRE</span><h2>Kilele fixtures and standings</h2></div><span className="public-standings-note">Approved results only · 3 points for a win · 1 point for a draw</span></div>
    <div className="public-centre-tabs" role="tablist" aria-label="Match centre views"><button type="button" role="tab" aria-selected={activeTab === "standings"} className={activeTab === "standings" ? "is-selected" : undefined} onClick={() => setActiveTab("standings")}>Standings</button><button type="button" role="tab" aria-selected={activeTab === "fixtures"} className={activeTab === "fixtures" ? "is-selected" : undefined} onClick={() => setActiveTab("fixtures")}>Fixtures &amp; results</button></div>
    <div className="public-standings-filters" role="tablist" aria-label="Standings categories"><button type="button" className={selectedCategory === "all" ? "is-selected" : undefined} onClick={() => setSelectedCategory("all")}>All categories</button>{categories.map(([id, name]) => <button type="button" key={id} className={selectedCategory === id ? "is-selected" : undefined} onClick={() => setSelectedCategory(id)}>{name}</button>)}</div>
    <div className="public-date-filter"><label htmlFor="standings-date">Matchday / standings through</label><input id="standings-date" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />{selectedDate && <button type="button" onClick={() => setSelectedDate("")}>Clear date</button>}{dates.length > 0 && <span>{dates.length} published matchday{dates.length === 1 ? "" : "s"}</span>}</div>
    {activeTab === "fixtures" ? <div className="public-fixture-list">{fixtureRows.length === 0 ? <div className="empty-state-panel"><span className="empty-state-icon"><CalendarDays size={22} /></span><div className="empty-state-copy"><span className="mini-label">PUBLISHED FIXTURES</span><h2>No fixtures for this filter</h2><p>Published fixtures and approved results will appear here when available.</p></div></div> : fixtureRows.map((match) => <article className="public-fixture-card" key={match.id}><div><span className="mini-label">{match.age_band || match.category_name || "COMPETITION"}</span><p>{formatDate(match.kickoff_at)} · {match.venue || "Venue to be confirmed"}</p></div><div className="public-fixture-teams"><strong>{match.home_name}</strong><b>{match.home_score !== null && match.away_score !== null ? `${match.home_score} – ${match.away_score}` : "vs"}</b><strong>{match.away_name}</strong></div><span className="fixture-status">{match.report_status === "approved" ? "Approved result" : match.report_status === "live" ? "Live" : match.match_status}</span></article>)}</div> : <>
      {groups.length === 0 ? <div className="empty-state-panel"><span className="empty-state-icon"><ClipboardList size={22} /></span><div className="empty-state-copy"><span className="mini-label">PUBLISHED STANDINGS</span><h2>No approved results available</h2><p>Standings will appear here when completed match results are approved and published by the organizers.</p></div></div> : <div className="public-standings-groups">{groups.map(([key, group]) => { const first = group[0]; return <article className="public-standings-group" key={key}><div className="public-standings-group-heading"><div><span className="mini-label">{first.age_band || "COMPETITION"}</span><h3>{first.category_name}</h3></div><span>{[first.edition_name, first.season_label].filter(Boolean).join(" · ")}</span></div><div className="public-standings-table-wrap"><table className="public-standings-table"><thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>D</th><th>L</th><th>GD</th><th>Pts</th></tr></thead><tbody>{group.map((row, index) => <tr key={`${row.category_id}:${row.academy_id}`}><td>{index + 1}</td><th scope="row">{row.academy_name}</th><td>{row.played}</td><td>{row.wins}</td><td>{row.draws}</td><td>{row.losses}</td><td>{row.goal_difference}</td><td><strong>{row.points}</strong></td></tr>)}</tbody></table></div></article>; })}</div>}
      <div className="public-stat-panels"><article><span className="mini-label">TOP SCORERS</span><h3>Player scoring leaders</h3><p className="public-muted">No public scorer records are available yet. Scorer information will appear when organizers publish it.</p></article><article><span className="mini-label">TEAM STATISTICS</span><h3>Goals and form</h3>{teamStats.length === 0 ? <p className="public-muted">Team statistics will appear after approved scores are published.</p> : <div className="team-stat-list">{teamStats.map((team) => <div key={team.academy_id}><span>{team.academy_name}</span><strong>{team.goals_for} GF · {team.played} P</strong></div>)}</div>}</article></div>
    </>}
  </section>;
}

export default function PublicInfo() {
  const [location] = useLocation();
  const page = pages[location] ?? pages["/about"];
  const Icon = page.icon;
  const [contentState, setContentState] = useState<ContentState>({ status: "idle" });
  const [standingsRows, setStandingsRows] = useState<PublicStanding[]>([]);
  const [publicMatches, setPublicMatches] = useState<PublicMatch[]>([]);
  const [fixtureMatches, setFixtureMatches] = useState<PublicMatch[]>([]);
  const [fixtureRefreshKey, setFixtureRefreshKey] = useState(0);

  useEffect(() => {
    if (!page.dataKind) { setContentState({ status: "idle" }); setStandingsRows([]); setPublicMatches([]); setFixtureMatches([]); return; }
    let active = true;
    setContentState({ status: "loading" });
    if (page.dataKind === "standings") {
      setStandingsRows([]);
      Promise.all([getPublicStandings(), getPublicMatchCentre()]).then(([rows, matches]) => { if (active) { setStandingsRows(rows); setPublicMatches(matches); setContentState({ status: "success", records: [] }); } }).catch(() => { if (active) setContentState({ status: "error" }); });
    } else if (page.dataKind === "fixtures") {
      getPublicMatchCentre().then((matches) => { if (active) { setFixtureMatches(matches); setContentState({ status: "success", records: [] }); } }).catch(() => { if (active) setContentState({ status: "error" }); });
    } else if (page.dataKind !== "resources") {
      getPublicContent(page.dataKind).then((records) => { if (active) setContentState({ status: "success", records }); }).catch(() => { if (active) setContentState({ status: "error" }); });
    } else {
      setContentState({ status: "success", records: [] });
    }
    return () => { active = false; };
  }, [page.dataKind, fixtureRefreshKey]);

  const emptyPanel = <section className="empty-state-panel"><span className="empty-state-icon"><Icon size={22} /></span><div className="empty-state-copy"><span className="mini-label">KILELE CHALLENGE CUP</span><h2>{page.emptyTitle}</h2><p>{page.emptyText}</p></div></section>;

  const isStandings = page.dataKind === "standings";
  const isFixtures = page.dataKind === "fixtures";
  const isResources = page.dataKind === "resources";
  const isContact = location === "/contact";
  const isRegistration = location === "/registration";
  const isAbout = location === "/about";
  return <div className="portal-shell public-info-shell"><SiteHeader /><main className={`public-info-main${isStandings ? " standings-page" : isResources ? " resources-page" : isFixtures ? " fixtures-page" : isContact ? " contact-page" : isRegistration ? " registration-page" : isAbout ? " about-page" : ""}`}><Link href="/" className="back-link"><ArrowLeft size={15} /> Back to home</Link><div className="public-info-heading">{isStandings ? <><p className="eyebrow dark-eyebrow">MATCH CENTRE · STANDINGS</p><h1>Competition tables</h1><p>Follow published league tables, matchday fixtures and approved results for each Kilele Challenge Cup category.</p></> : isFixtures ? <><p className="eyebrow dark-eyebrow">FOOTBALL MATCH CENTRE</p><h1>Fixtures and live scores</h1><p>Choose a matchday to see published fixtures, venues and official scores across KCP age groups.</p></> : <><p className="eyebrow dark-eyebrow">{page.eyebrow}</p><h1>{page.title}</h1><p>{page.description}</p></>}</div>{isContact ? <ContactView /> : isRegistration ? <RegistrationView /> : isAbout ? <AboutView /> : !page.dataKind && emptyPanel}{isStandings && contentState.status === "loading" && <div className="public-data-message" role="status">Loading published match centre…</div>}{isFixtures && contentState.status === "loading" && <div className="public-data-message" role="status">Loading published fixtures…</div>}{isStandings && contentState.status === "error" && <div className="public-data-message public-data-error" role="alert"><strong>Public standings could not be loaded.</strong><span>No public standings are available at the moment.</span></div>}{isFixtures && contentState.status === "error" && <div className="public-data-message public-data-error" role="alert"><strong>Public fixtures could not be loaded.</strong><span>Try again later.</span></div>}{isStandings && contentState.status === "success" && <PublicStandingsView key={location} rows={standingsRows} matches={publicMatches} />}{isFixtures && contentState.status === "success" && <PublicFixturesView matches={fixtureMatches} onRefresh={() => setFixtureRefreshKey((value) => value + 1)} />}{isResources && <PublicResourcesView resources={codeResources} />}{!isStandings && !isFixtures && !isResources && page.dataKind && contentState.status === "loading" && <div className="public-data-message" role="status">Loading published public records…</div>}{!isStandings && !isFixtures && !isResources && page.dataKind && contentState.status === "error" && <div className="public-data-message public-data-error" role="alert"><strong>Public records could not be loaded.</strong><span>Try again later.</span></div>}{!isStandings && !isFixtures && !isResources && page.dataKind && contentState.status === "success" && contentState.records.length === 0 && emptyPanel}{!isStandings && !isFixtures && !isResources && page.dataKind && contentState.status === "success" && contentState.records.length > 0 && <RecordList records={contentState.records} />}<section className="info-principles"><p className="eyebrow dark-eyebrow">PLATFORM PRINCIPLES</p><div className="principle-grid">{page.points.map((point, index) => <div className="principle-card" key={point}><span>0{index + 1}</span><p>{point}</p></div>)}</div></section></main><footer className="site-footer"><Link href="/" className="brand-link"><BrandMark /></Link><span>Football only · Kenya</span><nav aria-label="Footer navigation"><Link href="/portals">Portals</Link><Link href="/registration">Registration</Link><Link href="/resources">Resources</Link><Link href="/fixtures">Fixtures</Link><Link href="/results">Results</Link><Link href="/standings">Standings</Link><Link href="/contact">Contact</Link><a href="https://wa.me/254719479011" target="_blank" rel="noreferrer">WhatsApp</a></nav></footer></div>;

}
