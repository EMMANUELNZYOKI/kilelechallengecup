import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { ArrowRight, CalendarDays, MapPin, Menu, ShieldCheck, X } from "lucide-react";
import { getPublishedEditions, type PublicEdition } from "@/lib/public-data";

type EditionState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "success"; editions: PublicEdition[] };

function BrandMark() {
  return (
    <span className="brand-lockup">
      <img className="brand-symbol" src="/kilele.jpeg" alt="Kilele Challenge Cup crest" />
      <span className="brand-wordmark"><strong>Kilele Challenge Cup</strong><small>KENYA · FOOTBALL</small></span>
    </span>
  );
}

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [location] = useLocation();
  const closeMenu = () => setMenuOpen(false);
  const isActive = (path: string) => location === path;

  return (
    <header className={`site-header${menuOpen ? " menu-open" : ""}`}>
      <Link href="/" className="brand-link"><BrandMark /></Link>
      <button className="site-menu-toggle" type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} aria-controls="primary-site-nav" onClick={() => setMenuOpen(open => !open)}>
        {menuOpen ? <X size={20} /> : <Menu size={20} />}
      </button>
      <nav id="primary-site-nav" className={`site-nav${menuOpen ? " is-open" : ""}`} aria-label="Main navigation">
        <Link href="/football#overview" className={isActive("/football") ? "is-active" : undefined} aria-current={isActive("/football") ? "page" : undefined} onClick={closeMenu}>Football</Link>
        <Link href="/football#categories" className={isActive("/categories") ? "is-active" : undefined} aria-current={isActive("/categories") ? "page" : undefined} onClick={closeMenu}>Categories</Link>
        <Link href="/academies" className={isActive("/academies") ? "is-active" : undefined} aria-current={isActive("/academies") ? "page" : undefined} onClick={closeMenu}>Academies</Link>
        <Link href="/fixtures" className={isActive("/fixtures") ? "is-active" : undefined} aria-current={isActive("/fixtures") ? "page" : undefined} onClick={closeMenu}>Fixtures</Link>
        <Link href="/results" className={isActive("/results") ? "is-active" : undefined} aria-current={isActive("/results") ? "page" : undefined} onClick={closeMenu}>Results</Link>
        <Link href="/about" className={isActive("/about") ? "is-active" : undefined} aria-current={isActive("/about") ? "page" : undefined} onClick={closeMenu}>About</Link>
        <Link href="/portals" className={isActive("/portals") ? "is-active" : undefined} aria-current={isActive("/portals") ? "page" : undefined} onClick={closeMenu}>Portal access</Link>
      </nav>
      <div className="header-actions"><Link href="/portals" className="button button-dark button-small" onClick={closeMenu}>Portal access <ArrowRight size={15} /></Link></div>
    </header>
  );
}

function SiteFooter() {
  return (
    <footer className="site-footer">
      <Link href="/" className="brand-link"><BrandMark /></Link>
      <span>Football only · Kenya</span>
      <nav aria-label="Footer navigation"><Link href="/portals">Portals</Link><Link href="/registration">Registration</Link><Link href="/resources">Resources</Link><Link href="/standings">Standings</Link><Link href="/match-centre">Match centre</Link><Link href="/announcements">Updates</Link><Link href="/contact">Contact</Link></nav>
    </footer>
  );
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function dateRange(edition: PublicEdition): string | null {
  const start = formatDate(edition.start_date);
  const end = formatDate(edition.end_date);
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start ?? end;
}

export default function Home() {
  const [editionState, setEditionState] = useState<EditionState>({ status: "loading" });

  useEffect(() => {
    let active = true;
    getPublishedEditions()
      .then((editions) => { if (active) setEditionState({ status: "success", editions }); })
      .catch(() => { if (active) setEditionState({ status: "error" }); });
    return () => { active = false; };
  }, []);

  return (
    <div className="portal-shell">
      <SiteHeader />
      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <p className="hero-kicker">KENYA · FOOTBALL ACADEMIES</p>
            <h1>Kilele<br />Challenge Cup</h1>
            <p className="hero-description">A football tournament platform being built for academies across Kenya. Find official tournament information, categories, fixtures and results in one place.</p>
            <div className="hero-actions">
              <Link href="/register-academy" className="button button-tangerine">Start academy registration <ArrowRight size={17} /></Link>
              <Link href="/portals" className="hero-text-link">View all portals</Link>
              <Link href="/football#categories" className="hero-text-link">KES 15,000 per category</Link>
            </div>
            <p className="hero-note"><ShieldCheck size={17} />Account access and team registration will open when the full system is ready.</p>
          </div>
          <div className="home-hero-visual">
            <img src="/images/kilele-pitch-sideline.jpg" alt="Football players on a pitch under floodlights" />
            <div className="home-hero-visual-content">
              <span className="hero-visual-kicker">KILELE CHALLENGE CUP</span>
              <strong>Kenya's football academies</strong>
              <div className="hero-visual-facts">
                <article><span>REGISTRATION</span><b>Not open</b></article>
                <article><span>ENTRY FEE</span><b>KES 15,000</b><small>per category</small></article>
              </div>
            </div>
          </div>
          <div className="hero-bottomline"><span>OFFICIAL TOURNAMENT INFORMATION</span><span>PUBLIC INFORMATION ONLY · NO ACCOUNT OR PLAYER SUBMISSIONS</span></div>
        </section>

        <section className="intro-strip" aria-label="Platform scope">
          <span>Football only</span><span>Kenya-wide academy focus</span><span>KES 15,000 per category</span><span>Published records only</span>
        </section>

        <section className="section tournaments-section" id="official-events">
          <div className="section-heading">
            <div><p className="eyebrow dark-eyebrow">TOURNAMENT INFORMATION</p><h2>Official editions</h2></div>
            <p>Dates, categories and venues appear only after tournament organizers approve and publish them.</p>
          </div>
          <div className="edition-grid" aria-live="polite">
            {editionState.status === "success" && editionState.editions.length > 0 ? editionState.editions.map((edition) => (
              <article className="tournament-card" key={edition.id}>
                <div className="event-title-row"><h3>{edition.name}</h3>{edition.season_label && <span className="event-season">{edition.season_label}</span>}</div>
                <div className="event-meta">
                  {dateRange(edition) && <span><CalendarDays size={15} />{dateRange(edition)}</span>}
                  {edition.primary_venue && <span><MapPin size={15} />{edition.primary_venue}</span>}
                  {!dateRange(edition) && !edition.primary_venue && <span>Dates and venue have not been published</span>}
                </div>
                {edition.summary && <p className="edition-summary">{edition.summary}</p>}
                <Link href="/football#categories" className="card-link">View categories <ArrowRight size={15} /></Link>
              </article>
            )) : (
              <div className="public-event-state" role={editionState.status === "error" ? "alert" : "status"}>
                <p className="eyebrow dark-eyebrow">OFFICIAL RECORDS</p>
                <h3>{editionState.status === "loading" ? "Loading tournament information" : editionState.status === "error" ? "Tournament information is unavailable" : "No tournament editions published"}</h3>
                <p>{editionState.status === "loading" ? "Checking for approved public records." : editionState.status === "error" ? "The public records could not be loaded. Please try again later." : "Official event details will appear here once they are confirmed and published by the organizers."}</p>
              </div>
            )}
          </div>
        </section>

        <section className="photo-band">
          <div className="photo-band-copy">
            <p className="hero-kicker">BUILT AROUND THE GAME</p>
            <h2>From team entry<br />to the final whistle.</h2>
            <p>The complete tournament system is still being prepared. This site currently presents approved public information only; it does not create accounts or accept player records, documents, photos or payments.</p>
            <Link href="/about" className="button button-light">Read about the platform <ArrowRight size={16} /></Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
