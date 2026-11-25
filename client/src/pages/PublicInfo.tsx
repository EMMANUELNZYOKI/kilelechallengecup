import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Bell, CalendarDays, CheckCircle2, ClipboardList, FileCheck2, Flag, LockKeyhole, MapPin, ShieldCheck, Trophy, UsersRound } from "lucide-react";
import { getPublicContent, type PublicContentKind, type PublicRecord } from "@/lib/public-data";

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
    description: "Kilele Challenge Cup is being developed to support the full tournament journey, from official event information and team entry to matchday operations and results. Account access and registration will open only when the complete system is ready.",
    emptyTitle: "Tournament information is being prepared",
    emptyText: "The organizers will publish the competition profile, dates, venues and committee details here when those details are confirmed.",
    points: ["Football-only competition", "Tournament rules published by organizers", "No active accounts or unapproved records"],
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
    description: "Only academy profiles approved for public display are listed. Account details and player information are never part of the public directory.",
    emptyTitle: "No academies published",
    emptyText: "Approved academy profiles will appear here when organizers publish them. Academy applications are not currently being collected.",
    points: ["Approved academy profiles only", "Public details selected by organizers", "No player or guardian information"],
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
    emptyText: "An official tournament edition, its competition rules and approved results are needed before standings can be published.",
    points: ["Published competition rules", "Configured tie-breaks", "Traceable match results"],
    icon: ClipboardList,
  },
  "/match-centre": {
    eyebrow: "MATCH CENTRE",
    title: "Follow official match updates.",
    description: "This page lists fixtures that organizers have marked live. It is not a real-time scoring feed.",
    emptyTitle: "No live matches published",
    emptyText: "There is no public fixture currently marked live. Match updates will appear after official publication.",
    points: ["Scheduled, live and completed states", "Official match details", "No private player records"],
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
    title: "Verified tournament contacts will be listed here.",
    description: "Only contact details confirmed by Kilele Challenge Cup organizers will be published.",
    emptyTitle: "Contact details not published",
    emptyText: "No official phone number, email address or office location has been provided for publication.",
    points: ["Verified organizer contacts", "No invented support details", "Private matters handled through authorized channels"],
    icon: MapPin,
  },
  "/registration": {
    eyebrow: "FOOTBALL TEAM REGISTRATION",
    title: "Academy registration is not open yet.",
    description: "Kilele is planned for academy/team entry. The entry fee is KES 15,000 per category, and late entry will cost more. Exact age categories, team caps, deadlines and the late-entry surcharge have not yet been published.",
    emptyTitle: "Registration information only",
    emptyText: "This page does not create an academy account or collect a team application. Player records, birth certificates, photos, uploads, OCR and payments are not active.",
    points: ["KES 15,000 for each category entered", "Late-entry surcharge not yet published", "No live M-Pesa or payment collection"],
    icon: FileCheck2,
  },
  "/login": {
    eyebrow: "COACH & ACADEMY ACCESS",
    title: "Coach login is not open yet.",
    description: "When enabled, a coach or academy owner will sign in to manage their academy, teams, categories and player registration. Super-admin access will be separately role-restricted.",
    emptyTitle: "No accounts or sign-in submissions",
    emptyText: "There is no login form here. Coach accounts and private administrator access will open only after the complete system and its safeguards are ready.",
    points: ["No coach or academy accounts are active", "No login form or password collection", "Administrator tools are not public"],
    icon: LockKeyhole,
  },
  "/register-academy": {
    eyebrow: "ACADEMY REGISTRATION",
    title: "Coach-led team registration is not open yet.",
    description: "The planned flow starts with a coach or academy owner creating an account, then adding the academy, teams and intended football categories. For each player, the system is intended to read an original scanned birth certificate to extract details, calculate age and determine the eligible category, then attach a player photo to the verified record. Entry is planned at KES 15,000 per category, with a higher late-entry charge.",
    emptyTitle: "This page explains the process only",
    emptyText: "No application, account, child-data or document form is active. The official categories, age cutoffs, deadlines, team caps, late-entry surcharge and payment instructions still need confirmation.",
    points: ["Coach or academy owner creates and manages the academy account", "Add teams and choose from the officially published categories", "Upload an original scanned birth certificate for each player when intake opens", "Extract player details and date of birth; calculate age and determine category", "Capture a player photo and associate it with the verified player record", "Pay KES 15,000 for each category; late entry will cost more", "Complete registration only after the required verification and payment are confirmed"],
    icon: FileCheck2,
  },
};

function BrandMark() {
  return <span className="brand-lockup"><span className="brand-symbol" aria-hidden="true">K</span><span className="brand-wordmark"><strong>Kilele Challenge Cup</strong><small>KENYA · FOOTBALL</small></span></span>;
}

function SiteHeader() {
  return <header className="site-header"><Link href="/" className="brand-link"><BrandMark /></Link><nav className="site-nav" aria-label="Public navigation"><Link href="/football#overview">Football</Link><Link href="/football#categories">Categories</Link><Link href="/academies">Academies</Link><Link href="/fixtures">Fixtures</Link><Link href="/results">Results</Link></nav><div className="header-actions"><Link href="/announcements" className="button button-dark button-small">Official updates <ArrowRight size={15} /></Link></div></header>;
}

function RecordList({ records }: { records: PublicRecord[] }) {
  return <div className="public-record-list">{records.map((record) => <article className="public-record-card" key={record.id}><div className="public-record-copy">{record.subtitle && <span className="mini-label">{record.subtitle}</span>}<h2>{record.title}</h2>{record.body && <p className="public-record-body">{record.body}</p>}{record.details.length > 0 && <div className="public-record-details">{record.details.map((detail) => <span key={detail}>{detail}</span>)}</div>}</div></article>)}</div>;
}

export default function PublicInfo() {
  const [location] = useLocation();
  const page = pages[location] ?? pages["/about"];
  const Icon = page.icon;
  const [contentState, setContentState] = useState<ContentState>({ status: "idle" });

  useEffect(() => {
    if (!page.dataKind) { setContentState({ status: "idle" }); return; }
    let active = true;
    setContentState({ status: "loading" });
    getPublicContent(page.dataKind).then((records) => { if (active) setContentState({ status: "success", records }); }).catch(() => { if (active) setContentState({ status: "error" }); });
    return () => { active = false; };
  }, [page.dataKind]);

  const emptyPanel = <section className="empty-state-panel"><span className="empty-state-icon"><Icon size={22} /></span><div className="empty-state-copy"><span className="mini-label">KILELE CHALLENGE CUP</span><h2>{page.emptyTitle}</h2><p>{page.emptyText}</p></div></section>;

  return <div className="portal-shell public-info-shell"><SiteHeader /><main className="public-info-main"><Link href="/" className="back-link"><ArrowLeft size={15} /> Back to home</Link><div className="public-info-heading"><p className="eyebrow dark-eyebrow">{page.eyebrow}</p><h1>{page.title}</h1><p>{page.description}</p></div>{!page.dataKind && emptyPanel}{page.dataKind && contentState.status === "loading" && <div className="public-data-message" role="status">Loading published public records…</div>}{page.dataKind && contentState.status === "error" && <div className="public-data-message public-data-error" role="alert"><strong>Public records could not be loaded.</strong><span>No unapproved content is shown. Please try again later.</span></div>}{page.dataKind && contentState.status === "success" && contentState.records.length === 0 && emptyPanel}{page.dataKind && contentState.status === "success" && contentState.records.length > 0 && <RecordList records={contentState.records} />}<section className="info-principles"><p className="eyebrow dark-eyebrow">PLATFORM PRINCIPLES</p><div className="principle-grid">{page.points.map((point, index) => <div className="principle-card" key={point}><span>0{index + 1}</span><p>{point}</p></div>)}</div></section><p className="public-status-note"><ShieldCheck size={17} />No accounts or submission forms are active.</p></main><footer className="site-footer"><Link href="/" className="brand-link"><BrandMark /></Link><span>Football only · Kenya</span><nav aria-label="Footer navigation"><Link href="/standings">Standings</Link><Link href="/match-centre">Match centre</Link><Link href="/announcements">Updates</Link><Link href="/contact">Contact</Link></nav></footer></div>;
}
