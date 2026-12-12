export type CodeResourceCategory = "Tournament Documents" | "Match Documents" | "Team Documents" | "Travel Documents";

export type CodeResource = {
  id: string;
  title: string;
  description: string;
  category: CodeResourceCategory;
  publishedAt: string;
  filePath?: string;
};

/**
 * Code-managed public resources.
 *
 * To publish a document:
 * 1. Add the PDF under client/public/resources/.
 * 2. Set filePath to its browser path, for example
 *    "/resources/tournament/kilele-football-rules-2027.pdf".
 * 3. Commit and push the PDF and this manifest together.
 */
export const codeResources: CodeResource[] = [
  {
    id: "kpc-code-of-conduct-2027",
    title: "KPC Master Code of Conduct & Governance Framework — 2027",
    description: "Official conduct, governance and shared responsibility framework for KPC 2027 players, coaches, team officials, parents and guardians.",
    category: "Tournament Documents",
    publishedAt: "2026-12-11",
    filePath: "/resources/tournament/kpc-code-of-conduct-2027.pdf",
  },
  {
    id: "kpc-football-rules-2027",
    title: "KPC Official Football Rules & Governance Document — 2027",
    description: "Official tournament rules, player vetting, match operations, discipline and governance guidance for KPC 2027.",
    category: "Tournament Documents",
    publishedAt: "2026-12-11",
    filePath: "/resources/tournament/kpc-football-rules-2027.pdf",
  },
  {
    id: "kpc-tournament-handbook-2027",
    title: "Tournament Handbook — KPC 2027",
    description: "Practical guide to team preparation, accreditation, matchday operations, discipline, welfare, travel and communications.",
    category: "Tournament Documents",
    publishedAt: "2026-12-11",
    filePath: "/resources/tournament/kpc-tournament-handbook-2027.pdf",
  },
  {
    id: "kpc-safeguarding-policy-2027",
    title: "Safeguarding Policy — KPC 2027",
    description: "Child protection, welfare responsibilities, safe adult conduct and reporting guidance for everyone involved in KPC.",
    category: "Tournament Documents",
    publishedAt: "2026-12-11",
    filePath: "/resources/tournament/kpc-safeguarding-policy-2027.pdf",
  },
  {
    id: "kilele-team-participation-agreement-2027",
    title: "Team Participation Agreement — KPC 2027",
    description: "Official participation agreement for teams entering the Kilele Challenge Cup 2027.",
    category: "Tournament Documents",
    publishedAt: "2026-12-10",
    filePath: "/resources/tournament/kilele-team-participation-agreement-2027.pdf",
  },
  {
    id: "kcp-team-participation-agreement-2027",
    title: "Team Participation Agreement — KCP 2027",
    description: "Separate official KCP participation agreement for teams entering the Kilele Challenge Cup 2027.",
    category: "Tournament Documents",
    publishedAt: "2026-12-10",
    filePath: "/resources/tournament/kpc-team-participation-agreement-2027.pdf",
  },
  {
    id: "kpc-participation-contact-acknowledgement-2027",
    title: "Participation Contract Acknowledgement Form",
    description: "One-page KPC acknowledgement and understanding form for team participation documentation.",
    category: "Team Documents",
    publishedAt: "2026-12-10",
    filePath: "/resources/team/kpc-participation-contact-acknowledgement-2027.pdf",
  },
  {
    id: "kpc-team-player-forms-2027",
    title: "Team & Player Forms — KPC 2027",
    description: "Printable team registration, player consent, welfare, media preference and matchday incident forms for KPC 2027.",
    category: "Team Documents",
    publishedAt: "2026-12-11",
    filePath: "/resources/team/kpc-team-player-forms-2027.pdf",
  },
  {
    id: "kpc-accommodation-policy-2027",
    title: "Accommodation Policy 2027",
    description: "KPC guidance for team accommodation choices, official packages, booking channels and responsibilities.",
    category: "Travel Documents",
    publishedAt: "2026-12-11",
    filePath: "/resources/travel/kpc-accommodation-policy-2027.pdf",
  },
];

export const codeResourceComingSoon: Record<CodeResourceCategory, Array<{ title: string; description: string }>> = {
  "Tournament Documents": [],
  "Match Documents": [
    { title: "Fixtures & Event Schedule", description: "Official fixtures, venues, start times and match allocations." },
    { title: "Match-Day Sheets & Reports", description: "Match-day sheets and reporting templates for tournament operations." },
    { title: "Results & Standings", description: "Published results, standings and qualification status." },
  ],
  "Team Documents": [],
  "Travel Documents": [],
};
