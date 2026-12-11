import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, MapPin, Menu, Radio, ShieldCheck, Sparkles, Trophy, Users, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import { getPublishedEditions, type PublicEdition } from "@/lib/public-data";

type EditionState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "success"; editions: PublicEdition[] };

type Countdown = { days: string; hours: string; minutes: string; seconds: string } | null;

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
        <Link href="/categories" className={isActive("/categories") ? "is-active" : undefined} aria-current={isActive("/categories") ? "page" : undefined} onClick={closeMenu}>Categories</Link>
        <Link href="/fixtures" className={isActive("/fixtures") ? "is-active" : undefined} aria-current={isActive("/fixtures") ? "page" : undefined} onClick={closeMenu}>Fixtures</Link>
        <Link href="/results" className={isActive("/results") ? "is-active" : undefined} aria-current={isActive("/results") ? "page" : undefined} onClick={closeMenu}>Results</Link>
        <Link href="/resources" className={isActive("/resources") ? "is-active" : undefined} aria-current={isActive("/resources") ? "page" : undefined} onClick={closeMenu}>Resources</Link>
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
      <nav aria-label="Footer navigation"><Link href="/portals">Portals</Link><Link href="/registration">Registration</Link><Link href="/resources">Resources</Link><Link href="/fixtures">Fixtures</Link><Link href="/results">Results</Link><Link href="/standings">Standings</Link><Link href="/contact">Contact</Link><a href="https://wa.me/254719479011" target="_blank" rel="noreferrer">WhatsApp</a></nav>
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

function useCountdown(target: string | null): Countdown {
  const [remaining, setRemaining] = useState<Countdown>(null);
  useEffect(() => {
    if (!target) { setRemaining(null); return; }
    const tick = () => {
      const difference = Math.max(0, new Date(target.length === 10 ? `${target}T00:00:00` : target).getTime() - Date.now());
      const totalSeconds = Math.floor(difference / 1000);
      setRemaining({
        days: String(Math.floor(totalSeconds / 86400)).padStart(2, "0"),
        hours: String(Math.floor((totalSeconds % 86400) / 3600)).padStart(2, "0"),
        minutes: String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0"),
        seconds: String(totalSeconds % 60).padStart(2, "0"),
      });
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [target]);
  return remaining;
}

function EditionStateCard({ state }: { state: EditionState }) {
  if (state.status === "loading") return <div className="event-empty"><span className="status-dot" /><span>Checking approved tournament records…</span></div>;
  if (state.status === "error") return <div className="event-empty"><span>Public tournament records are temporarily unavailable.</span></div>;
  if (!state.editions.length) return <div className="event-empty"><span>No tournament editions have been published yet.</span></div>;
  return <>{state.editions.slice(0, 2).map((edition, index) => <article className="edition-feature-card" key={edition.id}>
    <span className="edition-number">0{index + 1}</span>
    <div><p className="eyebrow dark-eyebrow">{edition.season_label || "OFFICIAL EDITION"}</p><h3>{edition.name}</h3><p>{edition.summary || "Official tournament information, academy pathways and matchday updates."}</p></div>
    <div className="edition-feature-meta">{dateRange(edition) && <span><CalendarDays size={14} />{dateRange(edition)}</span>}{edition.primary_venue && <span><MapPin size={14} />{edition.primary_venue}</span>}</div>
    <Link href="/football#categories" className="card-link">Explore the tournament <ArrowRight size={15} /></Link>
  </article>)}</>;
}

export default function Home() {
  const [editionState, setEditionState] = useState<EditionState>({ status: "loading" });
  useEffect(() => {
    let active = true;
    getPublishedEditions().then((editions) => { if (active) setEditionState({ status: "success", editions }); }).catch(() => { if (active) setEditionState({ status: "error" }); });
    return () => { active = false; };
  }, []);
  const nextEdition = useMemo(() => editionState.status === "success" ? editionState.editions.find((edition) => edition.start_date) ?? null : null, [editionState]);
  const countdown = useCountdown(nextEdition?.start_date ?? null);

  return <div className="portal-shell home-event-shell">
    <SiteHeader />
    <main>
      <section className="event-hero">
        <div className="event-hero-copy">
          <p className="hero-kicker"><Sparkles size={13} /> KENYA · ACADEMY FOOTBALL</p>
          <h1>Where young<br /><em>players rise.</em></h1>
          <p className="hero-description">Kilele Challenge Cup brings Kenya’s football academies together for serious competition, clear pathways and a tournament experience worth remembering.</p>
          <div className="hero-actions"><Link href="/football#categories" className="button button-tangerine">Explore the tournament <ArrowRight size={17} /></Link><Link href="/match-centre" className="hero-text-link">View match centre <ArrowRight size={15} /></Link></div>
          <div className="hero-trust-row"><span><CheckCircle2 size={15} /> Academy-focused</span><span><ShieldCheck size={15} /> Built for fair play</span></div>
        </div>
        <div className="event-hero-visual scroll-zoom-frame">
          <img src="/images/kilele-pitch-sideline.jpg" alt="Football pitch under evening floodlights" />
          <div className="hero-image-stamp"><span>KPC</span><small>2027<br />KENYA</small></div>
          <div className="hero-image-caption"><span>THE NEXT GENERATION OF THE GAME</span><strong>Compete with purpose.</strong></div>
        </div>
        <div className="hero-bottomline"><span>01 — THE KILELE EXPERIENCE</span><span>OFFICIAL INFORMATION · LIVE UPDATES · ACADEMY COMMUNITY</span></div>
      </section>

      <section className="pathway-section" aria-label="Start here">
        <div className="section-heading compact-heading"><div><p className="eyebrow dark-eyebrow">START HERE</p><h2>Choose your pathway</h2></div><p>Everything you need before the first whistle, in one place.</p></div>
        <div className="pathway-grid">
          <Link href="/football#categories" className="pathway-card"><span className="pathway-icon"><Trophy size={19} /></span><span><small>01</small><strong>Enter the tournament</strong><em>Categories, fees and requirements</em></span><ArrowRight size={17} /></Link>
          <Link href="/match-centre" className="pathway-card"><span className="pathway-icon"><Radio size={19} /></span><span><small>02</small><strong>Follow matchday</strong><em>Fixtures, scores and standings</em></span><ArrowRight size={17} /></Link>
          <Link href="/academies" className="pathway-card"><span className="pathway-icon"><Users size={19} /></span><span><small>03</small><strong>Meet the community</strong><em>Academies and tournament updates</em></span><ArrowRight size={17} /></Link>
        </div>
      </section>

      <section className="match-centre-banner"><div><p className="eyebrow">KILELE MATCH CENTRE</p><h2>Every fixture.<br /><span>Every moment.</span></h2><p>Follow the official tournament record as it is published: fixtures, approved results and standings.</p></div><Link href="/match-centre" className="button button-light">Open match centre <ArrowRight size={16} /></Link></section>

      <section className="partner-band"><div><p className="eyebrow dark-eyebrow">OUR PARTNERS & COMMUNITY</p><h2>Built together.</h2></div><p>Academies, coaches, officials, families and local partners make the Kilele experience possible.</p><div className="partner-tags"><span>Academies</span><span>Coaches</span><span>Match officials</span><span>Families</span><span>Local partners</span></div></section>

      <section className="countdown-section">
        <div><p className="eyebrow">COUNTDOWN TO KICK-OFF</p><h2>{nextEdition?.start_date ? `Opening day begins on ${formatDate(nextEdition.start_date)}` : "The next Kilele edition is on its way"}</h2></div>
        {countdown ? <div className="countdown-grid">{[[countdown.days, "DAYS"], [countdown.hours, "HOURS"], [countdown.minutes, "MINUTES"], [countdown.seconds, "SECONDS"]].map(([value, label]) => <div key={label}><strong>{value}</strong><span>{label}</span></div>)}</div> : <div className="countdown-pending"><Clock3 size={18} /> Official dates will appear here when published.</div>}
      </section>

      <section className="kpc-schedule-section" aria-label="2027 KPC event schedule"><div><p className="eyebrow dark-eyebrow">2027 KPC EVENT SCHEDULE</p><h2>{dateRange(nextEdition ?? { start_date: "2027-07-03", end_date: "2027-07-07" } as PublicEdition)}</h2><p>The official KPC event window is confirmed. Daily fixtures, category matchups and kickoff times will be added to the public match centre when published.</p><Link href="/fixtures" className="button button-dark button-small">View published schedule <ArrowRight size={15} /></Link></div><div className="kpc-schedule-details"><div><span>EVENT WINDOW</span><strong>{dateRange(nextEdition ?? { start_date: "2027-07-03", end_date: "2027-07-07" } as PublicEdition)}</strong></div><div><span>VENUE</span><strong>{nextEdition?.primary_venue || "To be confirmed"}</strong></div><div><span>DAILY FIXTURES</span><strong>Published when confirmed</strong></div></div></section>

      <section className="section editions-event-section" id="official-events"><div className="section-heading"><div><p className="eyebrow dark-eyebrow">THE TOURNAMENT</p><h2>One cup. Many journeys.</h2></div><p>A clear, considered football experience for every academy that steps onto the pitch.</p></div><div className="edition-feature-grid"><EditionStateCard state={editionState} /></div></section>

      <section className="experience-section"><div className="experience-image scroll-zoom-frame"><img src="/images/kilele-pitch-aerial.jpg" alt="Aerial view of a football pitch" /><span>02 — THE EXPERIENCE</span></div><div className="experience-copy"><p className="eyebrow dark-eyebrow">MORE THAN A FIXTURE LIST</p><h2>Competition with a bigger purpose.</h2><p>From academy entry to the final whistle, Kilele is being built to make tournament information clear, matchdays organized and the young participant central to the experience.</p><div className="experience-points"><span><b>01</b>Clear competition pathways</span><span><b>02</b>Professional match organization</span><span><b>03</b>Real-time public updates</span></div><Link href="/about" className="button button-dark">About Kilele <ArrowRight size={16} /></Link></div></section>
    </main>
    <SiteFooter />
  </div>;
}
