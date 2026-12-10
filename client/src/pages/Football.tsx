import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, FileText, MapPin, Menu, ShieldCheck, Trophy, UsersRound, X } from "lucide-react";
import { Link, useLocation } from "wouter";

const sections = [
  ["overview", "Overview"],
  ["categories", "Categories"],
  ["format", "Format"],
  ["requirements", "Requirements"],
  ["awards", "Awards"],
  ["documents", "Documents"],
  ["faqs", "FAQs"],
] as const;

const entrySteps = [
  { number: "01", title: "Academy account", text: "An academy representative will create and manage the team account when account access opens." },
  { number: "02", title: "Choose categories", text: "The academy will select one or more published football categories, each subject to its own team cap." },
  { number: "03", title: "Player eligibility", text: "The planned system will extract player details and date of birth from an original birth certificate, calculate age and determine the eligible category. This document workflow is not active." },
  { number: "04", title: "Pay per category", text: "Each category entry costs KES 15,000. Registration is planned to complete after payment is confirmed." },
  { number: "05", title: "Matchday ready", text: "Approved team lists will support pitch-coordinator checks before each match." },
];

const competitionSteps = [
  { title: "Group stage", text: "Teams begin in the published group format. Group sizes, points and match rules will be set in the official regulations." },
  { title: "Qualification", text: "Published standings and tie-break rules determine each team's next stage. No qualification rules are assumed here." },
  { title: "Cup pathways", text: "The planned progression includes Main, Plate, Bowl and Drop Out pathways." },
  { title: "Finals and awards", text: "Final placements, confirmed results and individual awards will be published when approved by organizers." },
];

const questions = [
  { question: "How much does it cost to enter a category?", answer: "KES 15,000 per category. If an academy enters more than one category, the fee applies separately to each category." },
  { question: "How is the total category fee calculated?", answer: "Multiply the number of categories entered by KES 15,000. For example, three categories total KES 45,000 before any late-entry charge." },
  { question: "Is registration open now?", answer: "No. This site is informational only. It does not create accounts, collect applications, or accept payments." },
  { question: "What is the late-entry fee?", answer: "Late entry is intended to cost more, but the surcharge has not been set or published. The organizer must confirm it before registration opens." },
  { question: "Which age categories can an academy enter?", answer: "Kilele's official age bands, birth-date cutoffs, squad sizes and team caps have not been published. The Diani Junior Cup categories are not being copied as Kilele rules." },
  { question: "Can I upload a birth certificate or player photo here?", answer: "No. Player verification is part of the planned system, but this site does not accept child data, birth certificates, photos or other uploads, and it does not run OCR." },
  { question: "How will a team slot be confirmed?", answer: "The planned policy is first-come allocation within each published category cap, with entry complete after required registration and payment. The live workflow is not active." },
  { question: "What happens if a match result is disputed?", answer: "The planned match record will remain marked disputed until an authorized decision is recorded. A team facing an unresolved eligibility or malpractice decision will not progress until the matter is resolved." },
  { question: "Which payment provider will Kilele use?", answer: "Paystack is the intended provider. Its available Kenyan payment methods and integration are not yet verified or active. Do not send money." },
];

function BrandMark() {
  return <span className="brand-lockup"><img className="brand-symbol" src="/kilele.jpeg" alt="Kilele Challenge Cup crest" /><span className="brand-wordmark"><strong>Kilele Challenge Cup</strong><small>KENYA · FOOTBALL</small></span></span>;
}

function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [location] = useLocation();
  const [hash, setHash] = useState(() => window.location.hash);
  const closeMenu = () => setMenuOpen(false);
  const isActive = (path: string) => location === path;
  const isCategoriesActive = location === "/categories" || (location === "/football" && hash === "#categories");
  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);

  return <header className={`site-header${menuOpen ? " menu-open" : ""}`}>
    <Link href="/" className="brand-link"><BrandMark /></Link>
    <button className="site-menu-toggle" type="button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} aria-controls="primary-site-nav" onClick={() => setMenuOpen(open => !open)}>
      {menuOpen ? <X size={20} /> : <Menu size={20} />}
    </button>
    <nav id="primary-site-nav" className={`site-nav${menuOpen ? " is-open" : ""}`} aria-label="Football navigation">
      <Link href="/football#overview" className={isActive("/football") && !isCategoriesActive ? "is-active" : undefined} aria-current={isActive("/football") && !isCategoriesActive ? "page" : undefined} onClick={closeMenu}>Football</Link><Link href="/football#categories" className={isCategoriesActive ? "is-active" : undefined} aria-current={isCategoriesActive ? "page" : undefined} onClick={closeMenu}>Categories</Link><Link href="/academies" className={isActive("/academies") ? "is-active" : undefined} aria-current={isActive("/academies") ? "page" : undefined} onClick={closeMenu}>Academies</Link><Link href="/fixtures" className={isActive("/fixtures") ? "is-active" : undefined} aria-current={isActive("/fixtures") ? "page" : undefined} onClick={closeMenu}>Fixtures</Link><Link href="/results" className={isActive("/results") ? "is-active" : undefined} aria-current={isActive("/results") ? "page" : undefined} onClick={closeMenu}>Results</Link><Link href="/about" className={isActive("/about") ? "is-active" : undefined} aria-current={isActive("/about") ? "page" : undefined} onClick={closeMenu}>About</Link><Link href="/portals" className={isActive("/portals") ? "is-active" : undefined} aria-current={isActive("/portals") ? "page" : undefined} onClick={closeMenu}>Portal access</Link>
    </nav>
    <div className="header-actions"><Link href="/portals" className="button button-dark button-small" onClick={closeMenu}>Portal access <ArrowRight size={15} /></Link></div>
  </header>;
}

function SiteFooter() {
  return <footer className="site-footer"><Link href="/" className="brand-link"><BrandMark /></Link><span>Football only · Kenya</span><nav aria-label="Footer navigation"><Link href="/portals">Portals</Link><Link href="/registration">Registration</Link><Link href="/resources">Resources</Link><Link href="/standings">Standings</Link><Link href="/match-centre">Match centre</Link><Link href="/announcements">Updates</Link><Link href="/contact">Contact</Link></nav></footer>;
}

export default function Football() {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onHashChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  return <div className="portal-shell">
      <SiteHeader />
      <main>
        <section className="football-hero" id="football-intro">
          <div className="football-hero-copy">
            <p className="hero-kicker">KILELE CHALLENGE CUP · FOOTBALL</p>
            <h1>One football tournament.<br />Every stage, clearly set out.</h1>
            <p className="football-hero-description">A tournament information hub for Kenyan academies, planned around category entry, age eligibility, matchday checks, competition pathways and awards.</p>
            <div className="football-hero-actions"><Link href="/registration?sport=football" className="button button-light">See the registration flow <ArrowRight size={16} /></Link><a href="#categories" className="football-anchor-link">Explore categories</a></div>
            <p className="football-safety-note"><ShieldCheck size={17} />Registration is not open. No accounts, player records, document uploads or payments are active.</p>
          </div>
          <div className="football-hero-media">
            <img src="/images/kilele-pitch-aerial.jpg" alt="Football match at a stadium in the evening" />
            <span className="football-hero-status"><span className="status-dot" />REGISTRATION NOT OPEN</span>
            <div className="football-hero-price"><span>ENTRY FEE</span><strong>KES 15,000</strong><small>per category entered</small></div>
          </div>
        </section>

      <nav className="football-section-nav" aria-label="Football page sections">{sections.map(([id, label]) => <a key={id} className={hash === `#${id}` ? "is-active" : undefined} aria-current={hash === `#${id}` ? "location" : undefined} href={`#${id}`}>{label}</a>)}</nav>

      <section className="football-section football-overview-section" id="overview">
        <div className="football-section-heading"><p className="eyebrow dark-eyebrow">OVERVIEW</p><h2>Football first. Fairness through every round.</h2><p>Kilele Challenge Cup is being planned as a football-only academy competition. This page describes the intended experience without showing invented tournament records.</p></div>
        <div className="football-facts">
          <article><CalendarDays size={18} /><span>Event dates</span><strong>Not published</strong></article>
          <article><CalendarDays size={18} /><span>Day-by-day schedule</span><strong>Not published</strong></article>
          <article><MapPin size={18} /><span>Venue</span><strong>Not published</strong></article>
          <article><UsersRound size={18} /><span>Team caps</span><strong>Not published</strong></article>
          <article><Trophy size={18} /><span>Fixtures & official rules</span><strong>Not published</strong></article>
        </div>
      </section>

      <section className="football-section football-categories-section" id="categories">
        <div className="football-section-heading"><p className="eyebrow dark-eyebrow">CATEGORIES & FEES</p><h2>Every category has its own entry fee.</h2><p>Each academy selects the categories it intends to enter. Kilele's official age groups, eligibility cutoffs, squad sizes and category limits will be confirmed before registration opens.</p></div>
        <div className="category-fee-card"><div><span className="mini-label">FEE PER CATEGORY</span><strong>KES 15,000</strong><p>The fee applies separately to every category entered. Category capacity is planned to be limited, with places allocated first-come after the official entry and payment conditions are published.</p></div><div className="category-fee-calculation"><span>1 category</span><strong>KES 15,000</strong><span>2 categories</span><strong>KES 30,000</strong><span>3 categories</span><strong>KES 45,000</strong></div></div>
        <p className="football-inline-note"><ShieldCheck size={16} />Late entry will cost more than standard entry. The surcharge and deadlines have not yet been published.</p>
      </section>

      <section className="football-section" id="format">
        <div className="football-section-heading"><p className="eyebrow dark-eyebrow">REGISTRATION FLOW & FORMAT</p><h2>From academy entry to the final whistle.</h2><p>This is the planned journey, not a live registration workflow.</p></div>
        <div className="entry-flow-grid">{entrySteps.map((step) => <article className="entry-flow-card" key={step.number}><span className="flow-number">{step.number}</span><h3>{step.title}</h3><p>{step.text}</p></article>)}</div>
        <div className="competition-paths"><div className="competition-paths-intro"><p className="mini-label">AFTER THE GROUP STAGE</p><h3>More than one route to the final.</h3><p>Exact qualification rules and pathway allocation will be published in the official tournament regulations.</p></div><div className="competition-path-grid">{competitionSteps.map((step, index) => <article className="competition-path-card" key={step.title}><span>0{index + 1}</span><h4>{step.title}</h4><p>{step.text}</p></article>)}</div></div>
        <div className="matchday-note"><CheckCircle2 size={20} /><div><h3>Matchday checks and results</h3><p>The planned system gives pitch coordinators an approved match list to check before kickoff. Results can be marked disputed until resolved, and teams with confirmed malpractice are barred from progressing under organizer decisions.</p></div></div>
      </section>

      <section className="football-section football-requirements-section" id="requirements">
        <div className="football-section-heading"><p className="eyebrow dark-eyebrow">REQUIREMENTS & VERIFICATION</p><h2>Clear rules before anyone registers.</h2><p>The organizer will publish the final eligibility, participation and matchday rules before the registration workflow opens.</p></div>
        <div className="requirements-grid"><article><span>01</span><h3>Academy and team</h3><p>An authorized academy representative, coach, team details and a responsible contact will be part of the planned team-entry process.</p></article><article><span>02</span><h3>Age eligibility</h3><p>Player ages will be checked against the official birth-date cutoff for the selected category. Those cutoffs have not yet been confirmed.</p></article><article><span>03</span><h3>Matchday verification</h3><p>Pitch coordinators are planned to verify approved players against match team lists before each fixture.</p></article></div>
        <div className="sensitive-data-notice"><ShieldCheck size={19} /><p><strong>Nothing is being collected here.</strong> Birth-certificate review and player photographs are planned requirements, but uploads, OCR, account creation and child-data intake remain disabled until the complete system and safeguards are ready.</p></div>
      </section>

      <section className="football-section" id="awards">
        <div className="football-section-heading"><p className="eyebrow dark-eyebrow">AWARDS</p><h2>Recognize the work on the pitch.</h2><p>These are the individual award categories requested for Kilele. No nominations, statistics or winners are being shown until the competition is active.</p></div>
        <div className="awards-grid"><article><span>01</span><Trophy size={20} /><h3>Player of the Match</h3><p>Recorded for a specific match after organizer approval.</p></article><article><span>02</span><Trophy size={20} /><h3>Top Scorer</h3><p>Based on approved match statistics and the published award rules.</p></article><article><span>03</span><Trophy size={20} /><h3>Best Goalkeeper</h3><p>Determined using criteria that organizers will publish before the tournament.</p></article></div>
      </section>

      <section className="football-section football-documents-section" id="documents">
        <div className="football-section-heading"><p className="eyebrow dark-eyebrow">DOCUMENTS & RULES</p><h2>Read the rules before entry opens.</h2><p>Approved files are linked here from the code-managed Resource Centre. There are no downloadable Kilele rule documents published yet.</p></div>
        <div className="documents-panel"><FileText size={22} /><div><h3>Official football documents will be added here</h3><p>The approved document set covers age categories and cutoffs, category entry and fees, competition format, conduct, matchday verification, disputes, player welfare and awards. PDFs are added to the project repository and published through the Resource Centre.</p><Link href="/resources" className="card-link">Open the football resource library <ArrowRight size={15} /></Link></div></div>
      </section>

      <section className="football-section football-faq-section" id="faqs">
        <div className="football-section-heading"><p className="eyebrow dark-eyebrow">FAQS</p><h2>Questions teams will ask.</h2><p>Answers here reflect the current Kilele brief. Unconfirmed tournament details are clearly marked.</p></div>
        <div className="football-faq-list">{questions.map((item) => <details key={item.question}><summary>{item.question}<span aria-hidden="true">+</span></summary><p>{item.answer}</p></details>)}</div>
      </section>

      <section className="football-bottom-cta"><div><p className="eyebrow dark-eyebrow">REGISTRATION STATUS</p><h2>Team registration is not open yet.</h2><p>The KES 15,000-per-category fee is recorded. Category bands, team caps, dates, late-entry surcharge, rules and payment instructions still need official confirmation.</p></div><Link href="/registration?sport=football" className="button button-dark">Read registration information <ArrowRight size={16} /></Link></section>
    </main>
    <SiteFooter />
  </div>;
}
