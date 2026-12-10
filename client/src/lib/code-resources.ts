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
  // Add approved Kilele documents here. Keep unpublished planning documents out
  // of the public folder until the organizers approve them.
];

export const codeResourceComingSoon: Record<CodeResourceCategory, Array<{ title: string; description: string }>> = {
  "Tournament Documents": [
    { title: "Tournament Handbook", description: "Arrival, accreditation, venues, schedules and event services." },
    { title: "Safeguarding Policy", description: "Child-protection procedures, reporting routes and welfare responsibilities." },
  ],
  "Match Documents": [
    { title: "Fixtures & Event Schedule", description: "Official fixtures, venues, start times and match allocations." },
    { title: "Match-Day Sheets & Reports", description: "Match-day sheets and reporting templates for tournament operations." },
    { title: "Results & Standings", description: "Published results, standings and qualification status." },
  ],
  "Team Documents": [
    { title: "Team & Player Forms", description: "Team registration, player declaration, medical information and consent templates." },
  ],
  "Travel Documents": [
    { title: "Accommodation & Travel Policy", description: "Official travel guidance, accommodation expectations and team responsibilities." },
  ],
};
