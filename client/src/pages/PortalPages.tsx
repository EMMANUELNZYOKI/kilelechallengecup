import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, Building2, ClipboardCheck, LockKeyhole, ShieldCheck, type LucideIcon } from "lucide-react";
import { Link } from "wouter";

type PortalKey = "academy" | "administration" | "official";

type PortalContent = {
  key: PortalKey;
  title: string;
  audience: string;
  summary: string;
  scopeTitle: string;
  scope: string;
  tasks: string[];
  icon: LucideIcon;
  href: string;
  registrationHref?: string;
  registrationLabel?: string;
};

const portalContent: PortalContent[] = [
  {
    key: "academy",
    title: "Academy Portal",
    audience: "Academy administrators, coaches and team managers",
    summary: "Create an academy account, submit the organization for review and—after approval—manage teams and category entries through the competition.",
    scopeTitle: "Your academy and assigned teams",
    scope: "Academy representatives will be able to register an account and submit an application. While it is pending, they can sign in to track review status; team and player tournament entry opens only after the academy is approved. Staff then see only their assigned academy or teams.",
    tasks: ["Create an academy account and track its application review", "After approval, create teams and select tournament categories", "Manage rosters and player-verification status when registration opens", "Review category fees, payment status, fixtures and results"],
    icon: Building2,
    href: "/academy-portal",
    registrationHref: "/portal?portal=academy",
    registrationLabel: "Register or sign in to the Academy Portal",
  },
  {
    key: "administration",
    title: "Administration Portal",
    audience: "Super Administrator and Tournament Administrators",
    summary: "Review and approve academy applications, coordinate tournament operations and provision Match Official accounts and assignments.",
    scopeTitle: "System-wide owner access and delegated tournament access",
    scope: "The system owner’s Super Administrator role is intended to provide overall platform visibility. Tournament Administrators will be limited to the editions and duties assigned to them. Authorized administrators review academy applications and provision official accounts.",
    tasks: ["Review academy applications and approve, reject or request information", "Configure editions, categories, deadlines and capacity", "Create/manage Match Official accounts and assign individual matches", "View real system counts and export authorized reports"],
    icon: ShieldCheck,
    href: "/administration-portal",
  },
  {
    key: "official",
    title: "Match Official Portal",
    audience: "Referees and authorized match officials",
    summary: "Open assigned match information, complete permitted team-list checks and record match events and results.",
    scopeTitle: "Assigned matches only",
    scope: "A Super Administrator or authorized Tournament Administrator creates or approves each official account and assigns its matches. Officials see only those assigned matches, not unrelated academy records or unassigned fixtures.",
    tasks: ["Review assigned match schedule and venue", "Check approved match lists before kickoff", "Record permitted goals, cards, substitutions and match reports", "Submit results for the approved review and dispute process"],
    icon: ClipboardCheck,
    href: "/match-official-portal",
  },
];

function BrandMark() {
  return (
    <span className="brand-lockup">
      <img className="brand-symbol" src="/kilele.jpeg" alt="Kilele Challenge Cup crest" />
      <span className="brand-wordmark"><strong>Kilele Challenge Cup</strong><small>KENYA · FOOTBALL</small></span>
    </span>
  );
}

function SiteHeader() {
  return (
    <header className="site-header">
      <Link href="/" className="brand-link"><BrandMark /></Link>
      <nav className="site-nav" aria-label="Main navigation">
        <Link href="/football#overview">Football</Link>
        <Link href="/football#categories">Categories</Link>
        <Link href="/academies">Academies</Link>
        <Link href="/fixtures">Fixtures</Link>
        <Link href="/results">Results</Link>
        <Link href="/portals">Portals</Link>
      </nav>
      <div className="header-actions"><Link href="/portals" className="button button-dark button-small">Portal access <ArrowRight size={15} /></Link></div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link href="/" className="brand-link"><BrandMark /></Link>
      <span>Football only · Kenya</span>
      <nav aria-label="Footer navigation">
        <Link href="/portals">Portals</Link>
        <Link href="/standings">Standings</Link>
        <Link href="/match-centre">Match centre</Link>
        <Link href="/announcements">Updates</Link>
        <Link href="/contact">Contact</Link>
      </nav>
    </footer>
  );
}

function PortalShell({ children }: { children: ReactNode }) {
  return <div className="portal-shell"><SiteHeader />{children}<SiteFooter /></div>;
}

export function PortalsPage() {
  return (
    <PortalShell>
      <main className="public-info-main portal-page-main">
        <Link href="/" className="back-link"><ArrowLeft size={15} /> Back to public website</Link>
        <section className="portal-directory-heading">
          <p className="eyebrow dark-eyebrow">KILELE WORKSPACES</p>
          <h1>Three portals.<br />One tournament system.</h1>
          <p>The public website is open to everyone. Academy representatives can create an account and submit an organization application. Administration and Match Official access is assigned by the system owner.</p>
        </section>
        <aside className="portal-security-note" role="status">
          <LockKeyhole size={19} />
          <p><strong>Academy applications are open.</strong> Player information, birth certificates, player photos and payments are not collected through this onboarding flow.</p>
        </aside>
        <section className="portal-card-grid" aria-label="Choose a portal">
          {portalContent.map(({ key, title, audience, summary, icon: Icon, href }) => (
            <article className="portal-card" key={key}>
              <div className="portal-card-topline"><span className="portal-card-icon"><Icon size={21} /></span><span className="portal-access-label">Secure access</span></div>
              <p className="mini-label">{audience}</p>
              <h2>{title}</h2>
              <p className="portal-card-summary">{summary}</p>
              <Link href={href} className="portal-card-link">Explore this portal <ArrowRight size={16} /></Link>
            </article>
          ))}
        </section>
        <p className="public-status-note"><ShieldCheck size={17} />Academy onboarding uses verified email and database-enforced access. Administrator roles are never self-assigned.</p>
      </main>
    </PortalShell>
  );
}

function PortalDetail({ portal }: { portal: PortalContent }) {
  const Icon = portal.icon;
  return (
    <PortalShell>
      <main className="public-info-main portal-page-main">
        <Link href="/portals" className="back-link"><ArrowLeft size={15} /> All portals</Link>
        <section className="portal-detail-heading">
          <span className="portal-detail-icon"><Icon size={24} /></span>
          <p className="eyebrow dark-eyebrow">KILELE WORKSPACE</p>
          <h1>{portal.title}</h1>
          <p>{portal.audience}</p>
        </section>
        <div className="portal-detail-layout">
          <section className="portal-detail-panel">
            <p className="eyebrow dark-eyebrow">WHAT THIS PORTAL IS FOR</p>
            <p className="portal-detail-summary">{portal.summary}</p>
            <h2>Planned workspace tools</h2>
            <ul className="portal-task-list">{portal.tasks.map((task) => <li key={task}><span aria-hidden="true">✓</span>{task}</li>)}</ul>
          </section>
          <aside className="portal-access-panel">
            <span className="portal-access-label"><LockKeyhole size={14} /> Supabase-secured access</span>
            <h2>{portal.scopeTitle}</h2>
            <p>{portal.scope}</p>
            <div className="portal-access-divider" />
            <p className="portal-access-explainer">Sign-in is role-checked in the database. Administrators and Match Officials must be assigned by an authorized system owner.</p>
            <Link href={`/portal?portal=${portal.key === "official" ? "official" : portal.key}`} className="button button-dark portal-login-button">{portal.key === "academy" ? "Register or sign in" : "Sign in securely"}</Link>
            {portal.registrationHref && <Link href={portal.registrationHref} className="portal-card-link">{portal.registrationLabel} <ArrowRight size={15} /></Link>}
          </aside>
        </div>
        <aside className="portal-security-note" role="note"><ShieldCheck size={18} /><p>No child records, birth certificates, player photos or payment details are requested here. The related workflows will be enabled only after their safeguards are ready.</p></aside>
      </main>
    </PortalShell>
  );
}

export function AcademyPortalPage() { return <PortalDetail portal={portalContent[0]} />; }
export function AdministrationPortalPage() { return <PortalDetail portal={portalContent[1]} />; }
export function MatchOfficialPortalPage() { return <PortalDetail portal={portalContent[2]} />; }
