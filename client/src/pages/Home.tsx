import { useEffect, useState } from "react";
import { Link } from "wouter";
import {
  ArrowDownRight,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  FileCheck2,
  LockKeyhole,
  MapPin,
  ShieldCheck,
  Trophy,
  UsersRound,
} from "lucide-react";
import { getPublishedEditions, type PublicEdition } from "@/lib/public-data";

type EditionState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "success"; editions: PublicEdition[] };

function BrandMark() {
  return (
    <div className="brand-lockup">
      <span className="brand-symbol" aria-hidden="true"><span /></span>
      <span className="brand-wordmark"><strong>KILELE</strong><small>CHALLENGE CUP · KENYA</small></span>
    </div>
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
      .then((editions) => {
        if (active) setEditionState({ status: "success", editions });
      })
      .catch(() => {
        if (active) setEditionState({ status: "error" });
      });
    return () => { active = false; };
  }, []);

  return (
    <div className="portal-shell">
      <header className="site-header">
        <Link href="/" className="brand-link"><BrandMark /></Link>
        <nav className="site-nav" aria-label="Main navigation">
          <Link href="/about">About</Link>
          <Link href="/categories">Categories</Link>
          <Link href="/academies">Academies</Link>
          <Link href="/fixtures">Fixtures</Link>
        </nav>
        <div className="header-actions">
          <span className="preview-chip"><span className="status-dot" /> PLATFORM PREVIEW</span>
          <Link href="/login" className="text-link header-login">Login</Link>
          <Link href="/register-academy" className="button button-dark button-small">Register academy <ArrowRight size={15} /></Link>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> BUILT FOR KENYA'S FOOTBALL ACADEMIES</div>
            <h1>Fair age groups<br /><em>start with clear records.</em></h1>
            <p className="hero-description">A football tournament platform for academies, organizers and young players. Manage events and rosters in one place, with a careful age-review process before match day.</p>
            <div className="hero-actions">
              <a href="#tournaments" className="button button-lime">Explore tournaments <ArrowRight size={17} /></a>
              <Link href="/organizer" className="text-link">Organizer workspace <ArrowDownRight size={16} /></Link>
            </div>
            <div className="hero-note"><ShieldCheck size={17} /><span>Document data is handled as private child information—not a public profile.</span></div>
          </div>

          <div className="hero-art" aria-label="Illustration of the age review process">
            <div className="art-orbit orbit-one" /><div className="art-orbit orbit-two" />
            <div className="pitch-mark pitch-center" /><div className="pitch-mark pitch-box" />
            <div className="hero-stamp"><span>01</span><strong>ONE GAME.<br />FAIR RULES.</strong></div>
            <div className="verification-card">
              <div className="verification-card-top"><span className="icon-square"><FileCheck2 size={18} /></span><span className="mini-label">AGE REVIEW · PREVIEW</span><span className="sample-pill">SAMPLE</span></div>
              <div className="verification-rule" />
              <div className="verification-label">Tournament cutoff date</div>
              <div className="verification-value">Set by the organizer</div>
              <div className="verification-result"><span className="result-icon"><BadgeCheck size={17} /></span><span><b>Human review stays in control</b><small>Extracted details are suggestions, not proof.</small></span><ChevronRight size={15} className="result-arrow" /></div>
            </div>
            <div className="hero-side-note"><span className="side-note-line" /> RECORDS IN. FAIR PLAY OUT.</div>
          </div>
          <div className="hero-bottomline"><span>01 / ACADEMY TOURNAMENTS</span><span>02 / PLAYER ROSTERS</span><span>03 / AGE ELIGIBILITY REVIEW</span></div>
        </section>

        <section className="trust-strip" aria-label="Platform features">
          <div><ShieldCheck size={19} /><span>Private player records</span></div>
          <div><CalendarDays size={19} /><span>Clear tournament rules</span></div>
          <div><ClipboardCheck size={19} /><span>People decide edge cases</span></div>
          <div><MapPin size={19} /><span>Built for academies across Kenya</span></div>
        </section>

        <section className="section tournaments-section" id="tournaments">
          <div className="section-heading">
            <div><div className="eyebrow dark-eyebrow"><span className="eyebrow-line" /> FIND YOUR NEXT FIXTURE</div><h2>One place for the<br /><em>football calendar.</em></h2></div>
            <p>Discover officially published events, check age categories and requirements, then follow fixtures and results from a single tournament page.</p>
          </div>
          <div className="tournament-grid" aria-live="polite">
            {editionState.status === "success" && editionState.editions.length > 0 ? (
              editionState.editions.map((edition, index) => (
                <article className="tournament-card" key={edition.id}>
                  <div className={`tournament-card-top tone-${index % 2}`}><span className="event-category">FOOTBALL · PUBLISHED EDITION</span><span className="event-mark">{String(index + 1).padStart(2, "0")}</span></div>
                  <div className="tournament-card-content">
                    <div className="event-title-row"><h3>{edition.name}</h3>{edition.season_label && <span className="demo-badge">{edition.season_label}</span>}</div>
                    <div className="event-meta">
                      {dateRange(edition) && <span><CalendarDays size={14} />{dateRange(edition)}</span>}
                      {edition.primary_venue && <span><MapPin size={14} />{edition.primary_venue}</span>}
                      {!dateRange(edition) && !edition.primary_venue && <span>Dates and venue not published</span>}
                    </div>
                    {edition.summary && <p className="edition-summary">{edition.summary}</p>}
                    <Link href="/categories" className="card-link">View published categories <ArrowRight size={16} /></Link>
                  </div>
                </article>
              ))
            ) : (
              <article className="public-event-state" role={editionState.status === "error" ? "alert" : "status"}>
                <span className="mini-label">SUPABASE · PUBLISHED PUBLIC CONTENT</span>
                <h3>{editionState.status === "loading" ? "Checking published editions" : editionState.status === "error" ? "Published editions are unavailable" : "No tournament editions published yet"}</h3>
                <p>{editionState.status === "loading" ? "Loading approved public tournament details." : editionState.status === "error" ? "Public records could not be loaded. No sample events are shown as a fallback." : "Official tournament editions will appear here after an organizer publishes them."}</p>
              </article>
            )}
            <article className="create-event-card"><div className="create-event-icon"><Trophy size={22} /></div><span className="mini-label">FOR TOURNAMENT ORGANIZERS</span><h3>Run your next event with a clearer process.</h3><p>Set age rules, publish fixtures, and review player eligibility with one connected workflow.</p><Link href="/organizer" className="button button-outline">Explore organizer tools <ArrowRight size={16} /></Link></article>
          </div>
          <div className="sample-disclaimer"><span className="sample-dot" /> Only published public records appear here; no synthetic event listings are substituted.</div>
        </section>

        <section className="age-section" id="age-checks">
          <div className="age-copy"><div className="eyebrow"><span className="eyebrow-line" /> AGE ASSURANCE, WITH HUMAN OVERSIGHT</div><h2>Catch mismatches.<br /><em>Don't outsource judgment.</em></h2><p>When an academy submits a player's record, the system can read candidate details from the certificate and calculate age against the tournament's cutoff date. Anything unclear or outside the rules is sent to an authorized organizer for review.</p><Link href="/organizer/review" className="button button-lime">See the review workspace <ArrowRight size={17} /></Link></div>
          <div className="age-steps" id="how-it-works">
            <div className="age-step"><span className="step-number">01</span><span className="step-icon"><UsersRound size={19} /></span><div><h3>Academy submits a roster</h3><p>Player and guardian details are collected only for an event-related purpose.</p></div></div>
            <div className="age-step"><span className="step-number">02</span><span className="step-icon"><FileCheck2 size={19} /></span><div><h3>System suggests the DOB</h3><p>Text extraction can assist data entry. The calculated age uses the event's published cutoff date.</p></div></div>
            <div className="age-step"><span className="step-number">03</span><span className="step-icon"><ShieldCheck size={19} /></span><div><h3>Organizer resolves exceptions</h3><p>A person checks the source record and records the decision. OCR alone never proves authenticity.</p></div></div>
          </div>
        </section>

        <section className="privacy-band">
          <div className="privacy-icon"><LockKeyhole size={22} /></div><div><span className="mini-label">CHILD-DATA SAFEGUARD</span><h2>Birth certificates aren't public profiles.</h2><p>Real document uploads are disabled in this preview. The production workflow needs private storage, role checks, clear guardian-consent and retention rules, and a human review path.</p></div><Link href="/resources" className="text-link">Read the approach <ArrowRight size={16} /></Link>
        </section>
      </main>

      <footer className="site-footer"><BrandMark /><span>Football only · Kenya-wide academy focus</span><span>Kilele Challenge Cup · system preview</span><Link href="/results">Results</Link><Link href="/standings">Standings</Link><Link href="/match-centre">Match centre</Link><Link href="/announcements">Announcements</Link><Link href="/contact">Contact</Link></footer>
    </div>
  );
}
