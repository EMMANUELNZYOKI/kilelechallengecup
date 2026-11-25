import { Link, useLocation } from "wouter";
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  Flag,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Trophy,
  UsersRound,
} from "lucide-react";

type InfoPage = {
  eyebrow: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyText: string;
  points: string[];
  icon: typeof Trophy;
  cta?: { label: string; href: string };
};

const pages: Record<string, InfoPage> = {
  "/about": {
    eyebrow: "ABOUT THE PLATFORM",
    title: "Football first. Fair processes from registration to final whistle.",
    description: "Kilele Challenge Cup is being shaped as a football tournament platform for academies in Kenya. It brings public event information and academy/organizer workflows together, with an age-review process that keeps people responsible for eligibility decisions.",
    emptyTitle: "Official tournament profile not configured",
    emptyText: "Tournament objectives, edition dates, venues and committee details will appear here once organizers provide and approve them.",
    points: ["Football-only competition scope", "Age rules set per tournament edition", "Human review for unclear eligibility records"],
    icon: Flag,
  },
  "/categories": {
    eyebrow: "COMPETITION CATEGORIES",
    title: "Age divisions should be clear before teams register.",
    description: "Each tournament edition will publish its own categories, gender divisions, eligibility rules and cutoff date. Categories are intentionally not hardcoded in this prototype.",
    emptyTitle: "No official categories published",
    emptyText: "An organizer must configure and publish an edition before category information appears here.",
    points: ["Organizer-defined age bands", "Visible eligibility cutoff date", "Published format and squad rules"],
    icon: Trophy,
    cta: { label: "Explore organizer structure", href: "/organizer" },
  },
  "/academies": {
    eyebrow: "PARTICIPATING ACADEMIES",
    title: "A directory of approved teams—when there are official entries to show.",
    description: "Only academy details explicitly approved for public display should appear in this directory. Private account data and player records do not belong on public academy pages.",
    emptyTitle: "No academies published yet",
    emptyText: "The public directory will show approved academies after an event is configured and administrators publish entries.",
    points: ["Approved academy profiles only", "County and town when approved for display", "No private player or guardian information"],
    icon: UsersRound,
  },
  "/fixtures": {
    eyebrow: "OFFICIAL FIXTURES",
    title: "The match schedule belongs to the organizers—and the teams that need it.",
    description: "Published fixtures will include tournament edition, category, teams, venue, kickoff time and match status. Changes should remain visible to participating academies.",
    emptyTitle: "Fixtures are not published",
    emptyText: "There is no official tournament schedule in this preview. Sample fixtures are deliberately omitted so no invented match appears genuine.",
    points: ["Filter by edition and category", "Show venue and kickoff time", "Publish schedule changes clearly"],
    icon: CalendarDays,
  },
  "/results": {
    eyebrow: "APPROVED RESULTS",
    title: "Only reviewed match results count on the record.",
    description: "Organizers will publish match results after the required review. A correction history should be kept for changes to official scores.",
    emptyTitle: "No approved results available",
    emptyText: "Results will appear here after a real match has been played and an authorized organizer approves the score.",
    points: ["Clearly show match status", "Identify the tournament and category", "Use approved scores only"],
    icon: CheckCircle2,
  },
  "/standings": {
    eyebrow: "COMPETITION TABLES",
    title: "Standings should follow the rules published for each competition.",
    description: "Tables will be calculated from approved results using the tie-break rules configured by tournament administrators.",
    emptyTitle: "Standings are not available yet",
    emptyText: "A published competition and approved results are required before a table can be calculated.",
    points: ["Points and goal difference", "Administrator-configured tie-breaks", "Results traceable to approved matches"],
    icon: ClipboardList,
  },
  "/match-centre": {
    eyebrow: "MATCH CENTRE",
    title: "Follow match events when the tournament is underway.",
    description: "A future match centre can display live status, approved events, score updates and the final report without exposing private player records.",
    emptyTitle: "No live matches",
    emptyText: "Live scores and match events are not connected in this preview. No real-time feed is implied.",
    points: ["Separate scheduled, live and completed matches", "Publish official events after review", "Keep private registration data out of public views"],
    icon: Bell,
  },
  "/announcements": {
    eyebrow: "TOURNAMENT UPDATES",
    title: "Official notices in one place.",
    description: "Tournament administrators can publish announcements for public visitors and participating academies once the communication tools are configured.",
    emptyTitle: "No official announcements",
    emptyText: "Announcements will appear here when an administrator publishes an approved update.",
    points: ["Clear publication dates", "Event-related updates", "No claims of email or SMS delivery in this preview"],
    icon: Bell,
  },
  "/contact": {
    eyebrow: "CONTACT KILELE CHALLENGE CUP",
    title: "A tournament contact point will be published here.",
    description: "The contact page is reserved for verified organizer contact details and an approved support route.",
    emptyTitle: "Contact details not configured",
    emptyText: "No phone number, email address or office location has been supplied for publication.",
    points: ["Only verified organizer contacts", "No invented support details", "Private player questions handled through authorized channels"],
    icon: MapPin,
  },
  "/login": {
    eyebrow: "SECURE ACCESS",
    title: "Academy and staff sign-in is not connected yet.",
    description: "The preview does not authenticate academy users, organizers, coaches or match officials. Do not enter passwords or private account information here.",
    emptyTitle: "Authentication is not active",
    emptyText: "Role-based access and private data isolation must be implemented and reviewed before account access is enabled.",
    points: ["No password form in this prototype", "No simulated administrator identity", "Private workflows remain unavailable"],
    icon: LockKeyhole,
    cta: { label: "Return to public portal", href: "/" },
  },
  "/register-academy": {
    eyebrow: "ACADEMY ONBOARDING",
    title: "Academy applications will open after the registration workflow is ready.",
    description: "The full process needs account access, academy review, clear data notices and secure handling of submitted information.",
    emptyTitle: "Applications are not being collected",
    emptyText: "This preview does not store academy applications or personal contact details. No form submission is available yet.",
    points: ["Application status workflow planned", "Academy data kept separate from annual entries", "Approval required before official tournament entry"],
    icon: FileCheck2,
    cta: { label: "Return to public portal", href: "/" },
  },
};

function BrandMark() {
  return <Link href="/" className="brand-link"><span className="brand-symbol" aria-hidden="true"><span /></span><span className="brand-wordmark"><strong>KILELE</strong><small>CHALLENGE CUP · KENYA</small></span></Link>;
}

export default function PublicInfo() {
  const [location] = useLocation();
  const page = pages[location] ?? pages["/about"];
  const Icon = page.icon;
  return <div className="portal-shell public-info-shell">
    <header className="site-header">
      <BrandMark />
      <nav className="site-nav" aria-label="Public navigation">
        <Link href="/about">About</Link><Link href="/categories">Categories</Link><Link href="/academies">Academies</Link><Link href="/fixtures">Fixtures</Link><Link href="/results">Results</Link><Link href="/standings">Standings</Link><Link href="/match-centre">Match centre</Link><Link href="/announcements">News</Link><Link href="/contact">Contact</Link>
      </nav>
      <div className="header-actions"><Link href="/login" className="text-link header-login">Login</Link><Link href="/register-academy" className="button button-dark button-small">Register academy <ArrowRight size={14} /></Link></div>
    </header>
    <main className="public-info-main">
      <Link href="/" className="back-link"><ArrowLeft size={14} /> Back to home</Link>
      <div className="public-info-heading"><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> {page.eyebrow}</div><h1>{page.title}</h1><p>{page.description}</p></div>
      <section className="empty-state-panel"><span className="empty-state-icon"><Icon size={23} /></span><div className="empty-state-copy"><span className="mini-label">KILELE CHALLENGE CUP · PREVIEW</span><h2>{page.emptyTitle}</h2><p>{page.emptyText}</p></div>{page.cta && <Link href={page.cta.href} className="button button-outline">{page.cta.label} <ArrowRight size={14} /></Link>}</section>
      <section className="info-principles"><div className="mini-label">WHAT THIS SECTION WILL SUPPORT</div><div className="principle-grid">{page.points.map((point, index) => <div className="principle-card" key={point}><span>0{index + 1}</span><p>{point}</p></div>)}</div></section>
      <div className="public-preview-warning"><ShieldCheck size={17} /><span>Preview only. No official tournament records or user submissions are connected here.</span></div>
    </main>
    <footer className="site-footer"><BrandMark /><span>Football only · Kenya-wide academy focus</span><span>Prototype · no real records connected</span><Link href="/results">Results</Link><Link href="/standings">Standings</Link><Link href="/match-centre">Match centre</Link><Link href="/announcements">News</Link><Link href="/contact">Contact</Link></footer>
  </div>;
}
