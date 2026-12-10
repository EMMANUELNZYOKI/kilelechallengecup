import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  Trophy,
  UserRound,
  WalletCards,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import PasswordInput from "@/components/PasswordInput";

export type ReviewStatus =
  | "under_review"
  | "approved"
  | "rejected"
  | "more_information_required";
export type AdminSection =
  | "dashboard"
  | "tournament-management"
  | "academy-management"
  | "team-management"
  | "player-management"
  | "player-verification"
  | "payments-finance"
  | "competition-management"
  | "fixtures-scheduling"
  | "match-officials"
  | "match-management"
  | "standings-statistics"
  | "user-role-management"
  | "notifications-communication"
  | "news-announcements"
  | "reports-exports"
  | "audit-logs"
  | "system-settings";

export type AdminStats = {
  applications: number;
  approvedAcademies: number;
  pendingApplications: number;
  rejectedApplications: number;
  academies: number;
  registeredCategories: number;
  fixtures: number;
  teamSubmissions: number;
  players: number;
  pendingPlayerVerification: number;
  competitions: number;
  officials: number;
  approvedResults: number;
  announcements: number;
  roles: number;
  notifications: number;
  financeRecords: number;
  editions: number;
};

export type AdminApplication = {
  id: string;
  application_reference: string;
  organization_name: string;
  county: string | null;
  town: string | null;
  primary_contact_name: string;
  primary_contact_email: string;
  primary_contact_phone: string;
  status: string;
  review_notes: string | null;
  created_at: string;
  academy_id?: string | null;
  academy_is_active?: boolean | null;
};

export type AdminActivity = {
  id: string;
  title: string;
  body: string;
  created_at: string;
  kind: "notification" | "audit";
};

export type AdminFixture = {
  id: string;
  kickoff_at: string | null;
  venue: string | null;
  match_status: string;
  home_name?: string | null;
  away_name?: string | null;
};

export type AdminOfficial = {
  official_user_id: string;
  email: string;
  display_name: string | null;
  assignment_count: number;
  last_assigned_at: string | null;
  is_active: boolean;
  full_name: string;
  phone: string | null;
  official_role: string;
  license_number: string | null;
};

export type AdminResult = {
  fixture_id: string;
  home_score: number;
  away_score: number;
  result_status: string;
  submitted_at: string | null;
  match_statistics?: Record<string, unknown> | null;
  home_name?: string | null;
  away_name?: string | null;
  category_name?: string | null;
  edition_name?: string | null;
  season_label?: string | null;
};

export type AdminCompetition = {
  id: string;
  name: string;
  season_label: string | null;
  status: string;
  category_count: number;
  edition_id?: string;
  age_band?: string | null;
  gender_division?: string | null;
  competition_format?: string | null;
  team_capacity?: number | null;
  group_count?: number;
};

const spelledAgeValues: Record<string, number> = {
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
  thirteen: 13,
  fourteen: 14,
  fifteen: 15,
  sixteen: 16,
  seventeen: 17,
};

function competitionAgeValue(competition: AdminCompetition) {
  const label = `${competition.age_band ?? ""} ${competition.name}`;
  const match = label.match(/\b(?:under|u)[\s_-]*(\d{1,2}|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen)\b/i);
  if (!match) return Number.POSITIVE_INFINITY;
  const value = match[1].toLowerCase();
  const numericAge = Number(value);
  return Number.isFinite(numericAge) ? numericAge : spelledAgeValues[value] ?? Number.POSITIVE_INFINITY;
}

export type AdminEdition = { id: string; slug?: string; name: string; season_label: string | null; status?: string; start_date?: string | null; end_date?: string | null; primary_venue?: string | null };
export type AdminTeam = { id: string; academy_id: string; academy_name?: string | null; name: string; manager_name: string | null; is_active: boolean; created_at: string };
export type AdminTeamEntry = { id: string; team_id: string; edition_id: string; category_id: string; status: string; submitted_at: string | null; review_notes: string | null };
export type AdminPlayerCategoryRegistration = { category_id: string; edition_id: string; category_name: string; edition_name?: string | null; registration_status?: string | null };
export type AdminPlayer = { id: string; team_id: string; given_name: string; family_name: string; field_name?: string | null; jersey_number?: number | null; date_of_birth?: string; verification_status: string; created_at?: string; team_name?: string; academy_id?: string; academy_name?: string; category_name?: string; category_registrations?: AdminPlayerCategoryRegistration[]; document_id?: string | null; document_path?: string | null; document_status?: string | null; document_notes?: string | null; document_created_at?: string | null; extracted_given_name?: string | null; extracted_family_name?: string | null; extracted_date_of_birth?: string | null; extraction_confidence?: number | null; authenticity_status?: string | null; passport_photo_path?: string | null };
export type AdminPayment = { id: string; academy_id: string; academy_name?: string | null; status: string; amount_due: number; amount_paid: number; currency: string; receipt_reference: string | null; updated_at: string };
export type AdminRole = { id: string; user_id: string; role: string; edition_id: string | null; academy_id: string | null; team_id: string | null; created_at: string };
export type AdminAnnouncement = { id: string; edition_id: string | null; slug: string; title: string; body: string; status: string; published_at: string | null; created_at: string };

export const STANDARD_COMPETITION_CATEGORIES = [
  { slug: "u5", name: "U5 — Under 5", ageBand: "Under 5", genderDivision: "", minAge: "0", maxAge: "4" },
  { slug: "u7", name: "U7 — Under 7", ageBand: "Under 7", genderDivision: "", minAge: "0", maxAge: "6" },
  { slug: "u9", name: "U9 — Under 9", ageBand: "Under 9", genderDivision: "", minAge: "0", maxAge: "8" },
  { slug: "u11", name: "U11 — Under 11", ageBand: "Under 11", genderDivision: "", minAge: "0", maxAge: "10" },
  { slug: "u13-boys", name: "U13 Boys", ageBand: "Under 13", genderDivision: "Boys", minAge: "0", maxAge: "12" },
  { slug: "u13-girls", name: "U13 Girls", ageBand: "Under 13", genderDivision: "Girls", minAge: "0", maxAge: "12" },
  { slug: "u15-boys", name: "U15 Boys", ageBand: "Under 15", genderDivision: "Boys", minAge: "0", maxAge: "14" },
  { slug: "u15-girls", name: "U15 Girls", ageBand: "Under 15", genderDivision: "Girls", minAge: "0", maxAge: "14" },
  { slug: "u18-boys", name: "U18 Boys", ageBand: "Under 18", genderDivision: "Boys", minAge: "0", maxAge: "17" },
  { slug: "u18-girls", name: "U18 Girls", ageBand: "Under 18", genderDivision: "Girls", minAge: "0", maxAge: "17" },
] as const;

export type SuperAdminDashboardProps = {
  email: string;
  roleLabel?: string;
  stats: AdminStats;
  applications: AdminApplication[];
  activities: AdminActivity[];
  fixtures: AdminFixture[];
  officials: AdminOfficial[];
  results: AdminResult[];
  competitions: AdminCompetition[];
  editions: AdminEdition[];
  teams: AdminTeam[];
  teamEntries: AdminTeamEntry[];
  players: AdminPlayer[];
  payments: AdminPayment[];
  roles: AdminRole[];
  announcements: AdminAnnouncement[];
  onOpenPlayerDocument: (player: AdminPlayer) => Promise<void>;
  onOpenPlayerPassportPhoto: (player: AdminPlayer) => Promise<void>;
  onReviewPlayerDocument: (player: AdminPlayer, status: "verified" | "rejected" | "requires_correction") => Promise<void>;
  notice?: string;
  error?: string;
  busy: boolean;
  onReview: (application: AdminApplication, status: ReviewStatus) => void;
  onAcademyLifecycle: (application: AdminApplication, action: "activate" | "deactivate" | "delete") => void;
  onProvisionOfficial: (email: string, temporaryPassword: string) => Promise<void>;
  onOfficialLifecycle: (official: AdminOfficial, action: "activate" | "deactivate" | "delete") => Promise<void>;
  onReviewResult: (fixtureId: string, status: "approved" | "rejected") => Promise<void>;
  onCreateAnnouncement: (input: { editionId: string; slug: string; title: string; body: string }) => Promise<void>;
  onSetAnnouncementPublication: (announcementId: string, action: "publish" | "unpublish" | "archive") => Promise<void>;
  onCreateEdition: (input: { slug: string; name: string; seasonLabel: string; summary: string; startDate: string; endDate: string; venue: string }) => Promise<void>;
  onSetEditionPublication: (editionId: string, action: "publish" | "unpublish" | "archive") => Promise<void>;
  onCreateCompetition: (input: { editionId: string; categorySlug: string; teamCapacity: string }) => Promise<void>;
  onSetCompetitionPublication: (categoryId: string, action: "publish" | "unpublish" | "archive" | "activate" | "suspend") => Promise<void>;
  onGenerateFixtures: (input: { categoryId: string; startAt: string; durationMinutes: string; venue: string }) => Promise<void>;
  onSignOut: () => void;
  onRefresh: () => void | Promise<void>;
};

type NavItem = {
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
  count?: keyof AdminStats;
};

type ModuleDefinition = {
  eyebrow: string;
  title: string;
  description: string;
  icon: typeof LayoutDashboard;
  metricLabel: string;
  metric: (stats: AdminStats) => number;
  emptyTitle: string;
  emptyBody: string;
};

const navItems: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "tournament-management", label: "Tournament Management", icon: Trophy },
  {
    id: "academy-management",
    label: "Academy Management",
    icon: Building2,
    count: "pendingApplications",
  },
  {
    id: "team-management",
    label: "Category Management",
    icon: ClipboardCheck,
  },
  { id: "player-management", label: "Player Management", icon: UserRound },
  {
    id: "player-verification",
    label: "Player Verification",
    icon: ShieldCheck,
  },
  { id: "payments-finance", label: "Payments & Finance", icon: WalletCards },
  {
    id: "competition-management",
    label: "Competition Management",
    icon: ClipboardCheck,
  },
  {
    id: "fixtures-scheduling",
    label: "Fixtures & Scheduling",
    icon: CalendarDays,
  },
  { id: "match-officials", label: "Match Officials", icon: ShieldCheck },
  { id: "match-management", label: "Match Management", icon: Activity },
  {
    id: "standings-statistics",
    label: "Standings & Statistics",
    icon: FileText,
  },
];

const platformItems: NavItem[] = [
  { id: "user-role-management", label: "User & Role Management", icon: Users },
  {
    id: "notifications-communication",
    label: "Notifications & Communication",
    icon: Bell,
  },
  { id: "news-announcements", label: "News & Announcements", icon: FileText },
  { id: "reports-exports", label: "Reports & Exports", icon: ClipboardCheck },
  { id: "audit-logs", label: "Audit Logs", icon: Activity },
  { id: "system-settings", label: "System Settings", icon: Settings },
];

const adminSectionIds = new Set<AdminSection>([
  ...navItems.map(item => item.id),
  ...platformItems.map(item => item.id),
]);
const activeAdminSectionStorageKey = "kilele-admin-active-section";

function getInitialAdminSection(): AdminSection {
  if (typeof window === "undefined") return "dashboard";
  const stored = window.sessionStorage.getItem(activeAdminSectionStorageKey);
  return stored && adminSectionIds.has(stored as AdminSection)
    ? (stored as AdminSection)
    : "dashboard";
}

const moduleDefinitions: Record<
  Exclude<AdminSection, "dashboard">,
  ModuleDefinition
> = {
  "tournament-management": {
    eyebrow: "TOURNAMENT CONTROL",
    title: "Tournament Management",
    description:
      "Configure editions, categories, deadlines, venues and tournament rules from one workspace.",
    icon: Trophy,
    metricLabel: "Configured records",
    metric: stats => stats.editions,
    emptyTitle: "No tournament configuration records yet",
    emptyBody:
      "Create or connect an edition before publishing tournament settings. This view will use configured data only.",
  },
  "academy-management": {
    eyebrow: "ORGANIZATION WORKFLOW",
    title: "Academy Management",
    description:
      "Review organization applications and keep approved academy records in one operational queue.",
    icon: Building2,
    metricLabel: "Applications",
    metric: stats => stats.applications,
    emptyTitle: "No academy applications",
    emptyBody:
      "New applications will appear here when an academy submits the onboarding form.",
  },
  "team-management": {
    eyebrow: "CATEGORY REGISTRATION",
    title: "Category Management",
    description:
      "View competition categories registered by each academy. Category entries are grouped directly under each academy.",
    icon: ClipboardCheck,
    metricLabel: "Registered categories",
    metric: stats => stats.registeredCategories,
    emptyTitle: "No registered categories",
    emptyBody:
      "Academies and their registered competition categories will appear here after category registration.",
  },
  "player-management": {
    eyebrow: "PLAYER OPERATIONS",
    title: "Player Management",
    description:
      "Prepare the player registration workspace for authorized roster and player record management.",
    icon: UserRound,
    metricLabel: "Registered players",
    metric: stats => stats.players,
    emptyTitle: "No player records",
    emptyBody:
      "Player records are not available yet. Once player registration is enabled, this module will show scoped rosters here.",
  },
  "player-verification": {
    eyebrow: "SAFEGUARDING QUEUE",
    title: "Player Verification",
    description:
      "Review verification work and keep eligibility decisions separate from general player administration.",
    icon: ShieldCheck,
    metricLabel: "Awaiting verification",
    metric: stats => stats.pendingPlayerVerification,
    emptyTitle: "Verification queue is clear",
    emptyBody:
      "No player verification records are available. Child records and documents remain private and are never fabricated.",
  },
  "payments-finance": {
    eyebrow: "FINANCE CONTROL",
    title: "Payments & Finance",
    description:
      "Monitor configured fees, payment status and finance records with role-appropriate visibility.",
    icon: WalletCards,
    metricLabel: "Finance records",
    metric: stats => stats.financeRecords,
    emptyTitle: "No finance records",
    emptyBody:
      "Payment records will appear after finance workflows are configured. Uploaded screenshots are never treated as proof of payment.",
  },
  "competition-management": {
    eyebrow: "COMPETITION SETUP",
    title: "Competition Management",
    description:
      "Manage competition formats, groups, qualification paths and category participation rules.",
    icon: ClipboardCheck,
    metricLabel: "Competitions",
    metric: stats => stats.competitions,
    emptyTitle: "No competitions configured",
    emptyBody:
      "Competition records will appear after an edition and its format are configured.",
  },
  "fixtures-scheduling": {
    eyebrow: "MATCH CALENDAR",
    title: "Fixtures & Scheduling",
    description:
      "Review scheduled matches and keep venue, kickoff and match status information in sync.",
    icon: CalendarDays,
    metricLabel: "Fixtures",
    metric: stats => stats.officials,
    emptyTitle: "No fixtures scheduled",
    emptyBody:
      "Fixtures will appear here when competition scheduling creates real match records.",
  },
  "match-officials": {
    eyebrow: "OFFICIALS DESK",
    title: "Match Officials",
    description:
      "Create authorized Match Official accounts. Active officials can report any published played fixture without an appointment.",
    icon: ShieldCheck,
    metricLabel: "Active officials",
    metric: stats => stats.officials,
    emptyTitle: "No Match Official accounts",
    emptyBody:
      "Create an active official account to open global match-reporting access.",
  },
  "match-management": {
    eyebrow: "MATCH CENTRE",
    title: "Match Management",
    description:
      "Monitor match lifecycle, approved results, incidents and controlled correction workflows.",
    icon: Activity,
    metricLabel: "Scheduled matches",
    metric: stats => stats.fixtures,
    emptyTitle: "No match operations yet",
    emptyBody:
      "Match operations will appear when real fixtures and authorized officials are assigned.",
  },
  "standings-statistics": {
    eyebrow: "PERFORMANCE DATA",
    title: "Standings & Statistics",
    description:
      "Review standings and statistics derived from approved match results only.",
    icon: FileText,
    metricLabel: "Approved results",
    metric: stats => stats.approvedResults,
    emptyTitle: "No approved results",
    emptyBody:
      "Standings and statistics will populate from approved results. No scores or rankings are invented here.",
  },
  "user-role-management": {
    eyebrow: "ACCESS CONTROL",
    title: "User & Role Management",
    description:
      "Keep administrator, academy, coach and official access assignments scoped to the right records.",
    icon: Users,
    metricLabel: "Role records",
    metric: stats => stats.roles,
    emptyTitle: "No role changes to review",
    emptyBody:
      "Role assignments are managed through the secured authorization layer and will appear here when records exist.",
  },
  "notifications-communication": {
    eyebrow: "COMMUNICATIONS",
    title: "Notifications & Communication",
    description:
      "Review system notices and communication events sent to authorized tournament participants.",
    icon: Bell,
    metricLabel: "Recent events",
    metric: stats => stats.notifications,
    emptyTitle: "No notification events",
    emptyBody:
      "Notifications will appear as real application and tournament events are recorded.",
  },
  "news-announcements": {
    eyebrow: "PUBLISHED CONTENT",
    title: "News & Announcements",
    description:
      "Prepare organizer announcements and publish only approved tournament information.",
    icon: FileText,
    metricLabel: "Published items",
    metric: stats => stats.announcements,
    emptyTitle: "No announcements",
    emptyBody:
      "No news or announcements have been configured. Public content remains empty until an organizer publishes it.",
  },
  "reports-exports": {
    eyebrow: "REPORTING",
    title: "Reports & Exports",
    description:
      "Open authorized reporting tools for registration, fixtures, results, performance and finance data.",
    icon: ClipboardCheck,
    metricLabel: "Available reports",
    metric: () => 0,
    emptyTitle: "No reports generated",
    emptyBody:
      "Reports and exports will be available once the corresponding database-backed records exist.",
  },
  "audit-logs": {
    eyebrow: "ACCOUNTABILITY",
    title: "Audit Logs",
    description:
      "Inspect privileged actions and keep a reliable history of operational changes.",
    icon: Activity,
    metricLabel: "Recent audit events",
    metric: stats => stats.applications,
    emptyTitle: "No audit events",
    emptyBody:
      "Audit events will appear as administrators perform tracked actions.",
  },
  "system-settings": {
    eyebrow: "PLATFORM CONFIGURATION",
    title: "System Settings",
    description:
      "Review platform health and configuration entry points without exposing protected credentials.",
    icon: Settings,
    metricLabel: "Configuration areas",
    metric: () => 0,
    emptyTitle: "No settings changes pending",
    emptyBody:
      "System settings are ready for configured tournament values. Secrets and privileged configuration stay server-side.",
  },
};

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-KE", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function relativeTime(value: string) {
  const seconds = Math.max(
    0,
    Math.round((Date.now() - new Date(value).getTime()) / 1000)
  );
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return `${Math.round(seconds / 86400)}d ago`;
}

function statusLabel(status: string) {
  return status
    .replaceAll("_", " ")
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function StatCard({
  label,
  value,
  detail,
  icon,
  tone,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: ReactNode;
  tone: string;
}) {
  return (
    <article className={`admin-stat-card ${tone}`}>
      <span className="admin-stat-icon">{icon}</span>
      <div>
        <strong>{value}</strong>
        <b>{label}</b>
        <small>{detail}</small>
      </div>
    </article>
  );
}

function SectionHeading({
  eyebrow,
  title,
  action,
}: {
  eyebrow: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="admin-section-title">
      <div>
        <span>{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {action}
    </div>
  );
}

function EmptyState({
  title,
  body,
  icon: Icon = Activity,
}: {
  title: string;
  body: string;
  icon?: typeof Activity;
}) {
  return (
    <div className="admin-empty">
      <Icon size={24} />
      <strong>{title}</strong>
      <p>{body}</p>
    </div>
  );
}

function AdminWorkspace({
  section,
  stats,
  applications,
  activities,
  fixtures,
  officials,
  results,
  competitions,
  editions,
  teams,
  teamEntries,
  players,
  payments,
  roles,
  announcements,
  onOpenPlayerDocument,
  onOpenPlayerPassportPhoto,
  onReviewPlayerDocument,
  busy,
  onReview,
  onAcademyLifecycle,
  onProvisionOfficial,
  onOfficialLifecycle,
  onReviewResult,
  onCreateAnnouncement,
  onSetAnnouncementPublication,
  onCreateEdition,
  onSetEditionPublication,
  onCreateCompetition,
  onSetCompetitionPublication,
  onGenerateFixtures,
  onRefresh,
  onSectionChange,
}: Omit<SuperAdminDashboardProps, "email" | "roleLabel" | "onSignOut"> & {
  section: AdminSection;
  onSectionChange: (section: AdminSection) => void;
}) {
  const [refreshing, setRefreshing] = useState(false);
  async function refreshAdminData() {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await onRefresh();
    } finally {
      setRefreshing(false);
    }
  }
  const pendingApplications = applications.filter(
    application => !["approved", "rejected"].includes(application.status)
  );
  const isAcademy = section === "academy-management";
  const isCategoryManagement = section === "team-management";
  const isPlayers = section === "player-management" || section === "player-verification";
  const isPayments = section === "payments-finance";
  const isRoles = section === "user-role-management";
  const isNews = section === "news-announcements";
  const isReports = section === "reports-exports";
  const isSettings = section === "system-settings";
  const isFixtures = section === "fixtures-scheduling";
  const isOfficials = section === "match-officials";
  const isMatchManagement = section === "match-management";
  const isStandings = section === "standings-statistics";
  const isTournament = section === "tournament-management";
  const isCompetition = section === "competition-management";
  const isActivity =
    section === "notifications-communication" || section === "audit-logs";
  const visibleActivities = activities.filter(activity =>
    section === "audit-logs"
      ? activity.kind === "audit"
      : activity.kind === "notification",
  );
  const [officialEmail, setOfficialEmail] = useState("");
  const [temporaryPassword, setTemporaryPassword] = useState("");
  const [editionForm, setEditionForm] = useState({ slug: "", name: "", seasonLabel: "", summary: "", startDate: "", endDate: "", venue: "" });
  const [competitionForm, setCompetitionForm] = useState({ editionId: "", categorySlug: "", teamCapacity: "" });
  const [competitionView, setCompetitionView] = useState<"all" | "active">("all");
  const [scheduleForm, setScheduleForm] = useState({ categoryId: "", startDate: "", startTime: "", durationMinutes: "90", venue: "" });
  const [announcementForm, setAnnouncementForm] = useState({ editionId: "", slug: "", title: "", body: "" });
  const [selectedVerificationTeamId, setSelectedVerificationTeamId] = useState<string | null>(null);
  const [expandedPlayerAcademyIds, setExpandedPlayerAcademyIds] = useState<Set<string>>(() => new Set());
  const [expandedAcademyIds, setExpandedAcademyIds] = useState<Set<string>>(() => new Set());
  const [previewAcademyId, setPreviewAcademyId] = useState<string | null>(null);
  const [pdfGeneratingAcademyId, setPdfGeneratingAcademyId] = useState<string | null>(null);
  const [pdfExportNotice, setPdfExportNotice] = useState<{ academyId: string; kind: "success" | "error"; message: string } | null>(null);
  const registeredPlayerCount = stats.players || players.length;
  const registeredCategoryCount = stats.registeredCategories ?? teamEntries.length;
  const verificationTeams = useMemo(() => [...new Map(players.map(player => [player.team_id, { id: player.team_id, name: player.team_name || `Team ${player.team_id.slice(0, 8)}`, academy: player.academy_name || "Academy pending" }])).values()].sort((left, right) => left.name.localeCompare(right.name)), [players]);
  const playerAcademies = useMemo(() => {
    const groups = new Map<string, { id: string; name: string; players: Map<string, AdminPlayer>; categories: Map<string, { id: string; name: string; editionName: string | null; players: Array<{ player: AdminPlayer; registrationStatus: string | null }> }> }>();
    players.forEach(player => {
      const academyId = player.academy_id || `unassigned:${player.team_id}`;
      let academy = groups.get(academyId);
      if (!academy) {
        academy = { id: academyId, name: player.academy_name || "Academy pending", players: new Map(), categories: new Map() };
        groups.set(academyId, academy);
      }
      academy.players.set(player.id, player);
      const registrations = player.category_registrations?.length ? player.category_registrations : [{ category_id: "unassigned", edition_id: "", category_name: player.category_name || "Category pending", edition_name: null, registration_status: null }];
      registrations.forEach(registration => {
        const categoryKey = registration.edition_id ? `${registration.edition_id}:${registration.category_id}` : registration.category_id;
        let category = academy.categories.get(categoryKey);
        if (!category) {
          category = { id: categoryKey, name: registration.category_name, editionName: registration.edition_name || null, players: [] };
          academy.categories.set(categoryKey, category);
        }
        category.players.push({ player, registrationStatus: registration.registration_status || null });
      });
    });
    return [...groups.values()].map(academy => ({
      id: academy.id,
      name: academy.name,
      players: [...academy.players.values()].sort((left, right) => `${left.family_name} ${left.given_name}`.localeCompare(`${right.family_name} ${right.given_name}`)),
      verifiedCount: [...academy.players.values()].filter(player => player.verification_status === "verified").length,
      categories: [...academy.categories.values()].map(category => ({
        ...category,
        players: category.players.sort((left, right) => `${left.player.family_name} ${left.player.given_name}`.localeCompare(`${right.player.family_name} ${right.player.given_name}`)),
      })).sort((left, right) => left.name.localeCompare(right.name) || (left.editionName || "").localeCompare(right.editionName || "")),
    })).sort((left, right) => left.name.localeCompare(right.name));
  }, [players]);
  const competitionById = useMemo(() => new Map(competitions.map(competition => [competition.id, competition])), [competitions]);
  const editionById = useMemo(() => new Map(editions.map(edition => [edition.id, edition])), [editions]);
  const categoriesByAcademy = useMemo(() => {
    const teamById = new Map(teams.map(team => [team.id, team]));
    const groups = new Map<string, { id: string; name: string; categories: Map<string, AdminTeamEntry> }>();
    teamEntries.forEach(entry => {
      const team = teamById.get(entry.team_id);
      if (!team) return;
      let academy = groups.get(team.academy_id);
      if (!academy) {
        academy = { id: team.academy_id, name: team.academy_name?.trim() || `Academy ${team.academy_id.slice(0, 8)}`, categories: new Map() };
        groups.set(team.academy_id, academy);
      }
      const categoryKey = `${entry.edition_id}:${entry.category_id}`;
      if (!academy.categories.has(categoryKey)) academy.categories.set(categoryKey, entry);
    });
    return [...groups.values()].map(academy => ({
      id: academy.id,
      name: academy.name,
      categories: [...academy.categories.values()].sort((left, right) => {
        const leftName = competitionById.get(left.category_id)?.name || "";
        const rightName = competitionById.get(right.category_id)?.name || "";
        const leftEdition = editionById.get(left.edition_id)?.name || "";
        const rightEdition = editionById.get(right.edition_id)?.name || "";
        return leftName.localeCompare(rightName) || leftEdition.localeCompare(rightEdition);
      }),
    })).sort((left, right) => left.name.localeCompare(right.name));
  }, [teams, teamEntries, competitionById, editionById]);
  const previewAcademy = previewAcademyId ? categoriesByAcademy.find(academy => academy.id === previewAcademyId) ?? null : null;
  useEffect(() => {
    if (!previewAcademyId) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewAcademyId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [previewAcademyId]);
  const selectedVerificationPlayers = selectedVerificationTeamId ? players.filter(player => player.team_id === selectedVerificationTeamId) : [];
  const selectedScheduleCompetition = competitions.find(competition => competition.id === scheduleForm.categoryId);
  const selectedScheduleEdition = editions.find(edition => edition.id === selectedScheduleCompetition?.edition_id);
  const scheduleIntervalMinutes = scheduleForm.durationMinutes ? String(Number(scheduleForm.durationMinutes) + 10) : "";
  const schedulingCompetitions = useMemo(() => [...competitions].sort((left, right) =>
    competitionAgeValue(left) - competitionAgeValue(right)
      || left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: "base" })
      || left.id.localeCompare(right.id),
  ), [competitions]);
  const activeCompetitions = competitions.filter(competition => competition.status === "active");
  const displayedCompetitions = competitionView === "active" ? activeCompetitions : competitions;
  const paidPayments = payments.filter(payment => payment.status === "paid");
  const outstandingPayments = payments.filter(payment => payment.status !== "paid");
  const standings = useMemo(() => {
    const table = new Map<string, { name: string; competition: string; played: number; wins: number; draws: number; losses: number; goals_for: number; goals_against: number; points: number }>();
    results.filter(result => result.result_status === "approved").forEach(result => {
      const home = result.home_name || "Home team";
      const away = result.away_name || "Away team";
      const competition = [result.edition_name || result.season_label, result.category_name].filter(Boolean).join(" · ") || "Competition pending";
      const homeKey = `${competition}|${home}`;
      const awayKey = `${competition}|${away}`;
      if (!table.has(homeKey)) table.set(homeKey, { name: home, competition, played: 0, wins: 0, draws: 0, losses: 0, goals_for: 0, goals_against: 0, points: 0 });
      if (!table.has(awayKey)) table.set(awayKey, { name: away, competition, played: 0, wins: 0, draws: 0, losses: 0, goals_for: 0, goals_against: 0, points: 0 });
      const homeRow = table.get(homeKey)!; const awayRow = table.get(awayKey)!;
      homeRow.played += 1; awayRow.played += 1;
      homeRow.goals_for += result.home_score; homeRow.goals_against += result.away_score;
      awayRow.goals_for += result.away_score; awayRow.goals_against += result.home_score;
      if (result.home_score > result.away_score) { homeRow.wins += 1; homeRow.points += 3; awayRow.losses += 1; }
      else if (result.home_score < result.away_score) { awayRow.wins += 1; awayRow.points += 3; homeRow.losses += 1; }
      else { homeRow.draws += 1; awayRow.draws += 1; homeRow.points += 1; awayRow.points += 1; }
    });
    return [...table.values()].sort((left, right) => right.points - left.points || (right.goals_for - right.goals_against) - (left.goals_for - left.goals_against) || right.goals_for - left.goals_for);
  }, [results]);
  function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
    const escape = (value: string | number) => {
      const rawValue = String(value);
      const safeValue = typeof value === "string" && /^[\t\r ]*[=+@-]/.test(rawValue) ? `'${rawValue}` : rawValue;
      return `"${safeValue.replaceAll('"', '""')}"`;
    };
    const csv = `\uFEFF${[headers, ...rows].map(row => row.map(escape).join(",")).join("\r\n")}`;
    let url: string | null = null;
    try {
      url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => { if (url) URL.revokeObjectURL(url); }, 10_000);
    } catch (error) {
      if (url) URL.revokeObjectURL(url);
      console.error("Category CSV export failed", error);
      window.alert("The category CSV could not be downloaded. Please try again or allow downloads for this site.");
    }
  }
  function academyCategoryExportRows(academy: (typeof categoriesByAcademy)[number]): Array<Array<string | number>> {
    return academy.categories.map(entry => {
      const competition = competitionById.get(entry.category_id);
      const edition = editionById.get(entry.edition_id);
      return [academy.name, academy.id, academy.categories.length, competition?.name || `Category ${entry.category_id.slice(0, 8)}`, edition?.name || competition?.season_label || "", statusLabel(entry.status)];
    });
  }
  function academyExportSlug(name: string) {
    return name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "academy";
  }
  function exportAcademyCategoriesCsv(academy: (typeof categoriesByAcademy)[number]) {
    const rows = academyCategoryExportRows(academy);
    if (rows.length === 0) {
      window.alert(`${academy.name} has no registered category details to export.`);
      return;
    }
    downloadCsv(`kilele-${academyExportSlug(academy.name)}-category-registrations-${new Date().toISOString().slice(0, 10)}.csv`, ["Academy", "Academy ID", "Registered category count", "Category", "Tournament edition", "Registration status"], rows);
  }
  function openAcademyCategoryPreview(academy: (typeof categoriesByAcademy)[number]) {
    setPdfExportNotice(null);
    setPreviewAcademyId(academy.id);
    // Warm the lazily-loaded PDF modules while the preview is being read.
    void Promise.all([import("jspdf"), import("jspdf-autotable")]).catch(error => console.error("PDF modules could not be preloaded", error));
  }
  async function downloadAcademyCategoriesPdf(academy: (typeof categoriesByAcademy)[number]) {
    if (academy.categories.length === 0 || pdfGeneratingAcademyId) return;
    setPdfGeneratingAcademyId(academy.id);
    setPdfExportNotice(null);
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const academyNameLines = pdf.splitTextToSize(academy.name, pageWidth - 28) as string[];
      const nameY = 22;
      const academyMetaY = nameY + academyNameLines.length * 7 + 2;
      const headerHeight = Math.max(43, academyMetaY + 8);
      pdf.setProperties({ title: `${academy.name} - Registered Categories`, subject: "Academy category registrations", author: "Kilele Challenge Cup" });
      pdf.setFillColor(13, 39, 68);
      pdf.rect(0, 0, pageWidth, headerHeight, "F");
      pdf.setFillColor(242, 140, 40);
      pdf.rect(0, headerHeight - 1.4, pageWidth, 1.4, "F");
      pdf.setTextColor(255, 190, 54);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(8);
      pdf.text("KILELE CHALLENGE CUP", 14, 11);
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(17);
      pdf.text(academyNameLines, 14, nameY, { lineHeightFactor: 1.1 });
      pdf.setTextColor(225, 235, 244);
      pdf.setFontSize(8.5);
      pdf.setFont("helvetica", "normal");
      pdf.text(`ACADEMY CATEGORY REPORT  |  Academy ID: ${academy.id}`, 14, academyMetaY);

      const summaryY = headerHeight + 8;
      pdf.setFillColor(244, 248, 252);
      pdf.setDrawColor(218, 228, 238);
      pdf.roundedRect(14, summaryY, pageWidth - 28, 18, 2, 2, "FD");
      pdf.setTextColor(95, 114, 135);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(7.5);
      pdf.text("REGISTERED CATEGORIES", 19, summaryY + 6);
      pdf.setTextColor(25, 52, 81);
      pdf.setFontSize(15);
      pdf.text(String(academy.categories.length), 19, summaryY + 14);
      pdf.setTextColor(95, 114, 135);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(8);
      const generatedAt = new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
      pdf.text(`Generated ${generatedAt}`, pageWidth - 19, summaryY + 10, { align: "right" });

      const body = academy.categories.map(entry => {
        const competition = competitionById.get(entry.category_id);
        const edition = editionById.get(entry.edition_id);
        return [competition?.name || `Category ${entry.category_id.slice(0, 8)}`, edition?.name || competition?.season_label || "—", statusLabel(entry.status)];
      });
      autoTable(pdf, {
        startY: summaryY + 25,
        head: [["Category", "Tournament edition", "Registration status"]],
        body,
        theme: "grid",
        margin: { left: 14, right: 14, top: 18, bottom: 18 },
        styles: { font: "helvetica", fontSize: 9, cellPadding: 3.2, lineColor: [218, 228, 238], lineWidth: 0.2, textColor: [41, 62, 84], overflow: "linebreak", valign: "middle" },
        headStyles: { fillColor: [13, 39, 68], textColor: [255, 255, 255], fontStyle: "bold", fontSize: 8.5 },
        alternateRowStyles: { fillColor: [246, 249, 252] },
        columnStyles: { 0: { cellWidth: 68 }, 1: { cellWidth: 72 }, 2: { cellWidth: "auto" } },
        showHead: "everyPage",
        rowPageBreak: "avoid",
        didDrawPage: data => {
          const pageNumber = data.pageNumber;
          if (pageNumber > 1) {
            pdf.setFillColor(13, 39, 68);
            pdf.rect(0, 0, pageWidth, 13, "F");
            pdf.setTextColor(255, 255, 255);
            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(7.5);
            pdf.text(`KILELE CHALLENGE CUP  |  ${academy.name} - CATEGORY REPORT`, 14, 8.5);
          }
          pdf.setDrawColor(218, 228, 238);
          pdf.line(14, pageHeight - 13, pageWidth - 14, pageHeight - 13);
          pdf.setTextColor(105, 123, 142);
          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(7.5);
          pdf.text("Kilele Challenge Cup | Academy category registration report", 14, pageHeight - 7);
          pdf.text(`Page ${pageNumber}`, pageWidth - 14, pageHeight - 7, { align: "right" });
        },
      });
      pdf.save(`kilele-${academyExportSlug(academy.name)}-category-report-${new Date().toISOString().slice(0, 10)}.pdf`);
      setPdfExportNotice({ academyId: academy.id, kind: "success", message: "The PDF download was requested. Check your device’s Downloads or Files." });
    } catch (error) {
      console.error("Academy category PDF generation failed", error);
      setPdfExportNotice({ academyId: academy.id, kind: "error", message: "The PDF could not be generated. Please try again; if it continues, refresh the portal and retry." });
    } finally {
      setPdfGeneratingAcademyId(null);
    }
  }
  function exportAcademyPlayersPdf(academy: (typeof playerAcademies)[number]) {
    const reportWindow = window.open("", "_blank");
    if (!reportWindow) {
      window.alert("Allow pop-ups for this site to print or save the academy player roster as a PDF.");
      return;
    }
    const escapeHtml = (value: string | number) => String(value).replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] || character);
    const verifiedCount = academy.players.filter(player => player.verification_status === "verified").length;
    const categorySections = academy.categories.map(category => {
      const verifiedCategoryCount = category.players.filter(row => row.player.verification_status === "verified").length;
      const rows = category.players.map(({ player, registrationStatus }) => `<tr><td>${escapeHtml(`${player.given_name} ${player.family_name}`)}</td><td>${escapeHtml(player.team_name || "Team pending")}</td><td>${escapeHtml(statusLabel(player.verification_status))}</td><td>${escapeHtml(registrationStatus ? statusLabel(registrationStatus) : "—")}</td></tr>`).join("");
      return `<section class="category"><h2>${escapeHtml(category.name)}${category.editionName ? ` · ${escapeHtml(category.editionName)}` : ""}<small>${category.players.length} players · ${verifiedCategoryCount} verified</small></h2><table><thead><tr><th>Player</th><th>Team</th><th>Player verification</th><th>Category registration</th></tr></thead><tbody>${rows}</tbody></table></section>`;
    }).join("");
    const generatedAt = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
    reportWindow.document.open();
    reportWindow.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Kilele Challenge Cup — ${escapeHtml(academy.name)} Player Roster</title><style>
      @page{size:auto;margin:16mm}*{box-sizing:border-box}body{margin:0;color:#172b42;font-family:Arial,Helvetica,sans-serif;font-size:10px}header{padding:0 0 12px;border-bottom:2px solid #176ab7}h1{margin:0 0 5px;font-size:22px}header p{margin:3px 0;color:#62758a;font-size:9px}.summary{display:flex;flex-wrap:wrap;gap:8px;margin:13px 0 18px}.summary span{padding:7px 9px;border:1px solid #dce5ef;border-radius:5px;background:#f7fafd}.summary strong{color:#193451;font-size:12px}.category{margin:0 0 16px;break-inside:avoid}.category h2{display:flex;justify-content:space-between;gap:12px;margin:0;padding:8px 9px;border:1px solid #dce5ef;border-bottom:0;background:#f3f7fb;font-size:13px}.category h2 small{flex:0 0 auto;color:#63778d;font-size:9px;font-weight:500}table{width:100%;border-collapse:collapse}th,td{padding:6px 7px;border:1px solid #e1e7ed;text-align:left;vertical-align:top}th{background:#eaf1f7;color:#314c67;font-size:8px;text-transform:uppercase;letter-spacing:.04em}td{font-size:9px}footer{margin-top:18px;padding-top:8px;border-top:1px solid #dce5ef;color:#718196;font-size:8px}@media print{tr{break-inside:avoid}thead{display:table-header-group}}
      </style></head><body><header><h1>${escapeHtml(academy.name)} — Player Roster</h1><p>Kilele Challenge Cup · Academy ID: ${escapeHtml(academy.id)}</p><p>Generated ${escapeHtml(generatedAt)}</p></header><div class="summary"><span><strong>${academy.players.length}</strong> registered players</span><span><strong>${academy.categories.length}</strong> categories</span><span><strong>${verifiedCount}</strong> verified players</span></div>${categorySections}<footer>This report lists each registered player by academy and category, with player verification and category registration status as recorded when generated. Date of birth and private documents are intentionally excluded.</footer></body></html>`);
    reportWindow.document.close();
    reportWindow.opener = null;
    reportWindow.focus();
    reportWindow.setTimeout(() => reportWindow.print(), 350);
  }
  if (section === "dashboard") return null;
  const definition = moduleDefinitions[section];
  const Icon = definition.icon;

  return (
    <section
      className="admin-module-workspace"
      aria-labelledby="admin-module-title"
    >
      <div className="admin-module-header">
        <div>
          <span className="super-admin-kicker admin-module-kicker">
            {definition.eyebrow}
          </span>
          <h1 id="admin-module-title">{definition.title}</h1>
          <p>{definition.description}</p>
        </div>
        <div className="admin-module-header-actions">
          <button
            type="button"
            className="admin-module-button secondary"
            onClick={() => void refreshAdminData()}
            disabled={busy || refreshing}
            aria-live="polite"
          >
            <RefreshCw size={14} /> {refreshing ? "Refreshing…" : "Refresh data"}
          </button>
          <button
            type="button"
            className="admin-module-button"
            onClick={() => onSectionChange("dashboard")}
          >
            <LayoutDashboard size={14} /> Dashboard
          </button>
        </div>
      </div>
      <div className="admin-module-metric-row">
        {isCompetition ? (
          <button
            type="button"
            className="admin-module-metric admin-module-metric-button"
            onClick={() => setCompetitionView("active")}
            title="Show active competitions"
          >
            <span className="admin-module-icon">
              <Icon size={20} />
            </span>
            <div>
              <strong>{definition.metric(stats)}</strong>
              <small>{competitionView === "active" ? "Active competitions" : definition.metricLabel}</small>
            </div>
            <ChevronRight size={16} />
          </button>
        ) : (
          <article className="admin-module-metric">
            <span className="admin-module-icon">
              <Icon size={20} />
            </span>
            <div>
              <strong>{isPlayers && section === "player-management" ? registeredPlayerCount : isCategoryManagement ? registeredCategoryCount : definition.metric(stats)}</strong>
              <small>{definition.metricLabel}</small>
            </div>
          </article>
        )}
        <article className="admin-module-status">
          <span className="health-dot" /> Live database view
          <div>
            <small>Values update from Supabase records</small>
          </div>
        </article>
      </div>
      {isAcademy ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading
            eyebrow="REVIEW QUEUE"
            title="Academy applications"
            action={
              <span className="admin-count-pill">
                {applications.length} records
              </span>
            }
          />
          {applications.length === 0 ? (
            <EmptyState
              title={definition.emptyTitle}
              body={definition.emptyBody}
              icon={CheckCircle2}
            />
          ) : (
            <div className="admin-application-table admin-large-table">
              <div className="admin-table-header">
                <span>Academy name</span>
                <span>Location</span>
                <span>Submitted</span>
                <span>Status</span>
                <span>Action</span>
              </div>
              {applications.map(application => (
                <div className="admin-table-row" key={application.id}>
                  <div>
                    <strong>{application.organization_name}</strong>
                    <small>
                      {application.application_reference} ·{" "}
                      {application.primary_contact_name}
                    </small>
                  </div>
                  <span>
                    {[application.town, application.county]
                      .filter(Boolean)
                      .join(", ") || "Location pending"}
                  </span>
                  <span>{formatDate(application.created_at)}</span>
                  <span className={`status-chip status-${application.status}`}>
                    {statusLabel(application.status)}
                  </span>
                  {["approved", "rejected"].includes(application.status) ? (
                    <div className="admin-row-actions">
                      {application.academy_is_active === false ? <button type="button" disabled={busy} onClick={() => onAcademyLifecycle(application, "activate")}>Activate</button> : <button type="button" disabled={busy} onClick={() => onAcademyLifecycle(application, "deactivate")}>Deactivate</button>}
                      <button type="button" className="danger-action" disabled={busy} onClick={() => onAcademyLifecycle(application, "delete")}>Delete</button>
                    </div>
                  ) : (
                    <div className="admin-row-actions">
                      <button type="button" disabled={busy} onClick={() => onReview(application, "approved")}>Approve</button>
                      <button type="button" disabled={busy} onClick={() => onReview(application, "more_information_required")}>Request info</button>
                      <button type="button" disabled={busy} className="danger-action" onClick={() => onReview(application, "rejected")}>Reject</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </article>
      ) : isCategoryManagement ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading eyebrow="CATEGORY OPERATIONS" title="Registered categories by academy" action={<span className="admin-count-pill">{registeredCategoryCount} registered categories</span>} />
          <p className="admin-module-description">Academies are sorted by name. Each row shows its registered-category count; select an academy to open its category entries.</p>
          <div className="admin-category-summary" aria-label="Category registration totals"><span><strong>{categoriesByAcademy.length}</strong> academies</span><span><strong>{registeredCategoryCount}</strong> registered categories</span></div>
          {categoriesByAcademy.length === 0 ? <EmptyState title={registeredCategoryCount > 0 ? "Category details unavailable" : "No registered categories"} body={registeredCategoryCount > 0 ? "Registered categories are counted, but their academy details did not load. Refresh this page; if the problem persists, check the administration data connection." : "Academies will appear here when they register competition categories."} icon={ClipboardCheck} /> : <div className="admin-academy-groups">
            {categoriesByAcademy.map(academy => {
              const expanded = expandedAcademyIds.has(academy.id);
              const detailsId = `academy-registration-${academy.id}`;
              return <section className="admin-academy-group" key={academy.id} aria-label={`${academy.name} category registrations`}>
                <div className="admin-academy-group-header">
                  <button type="button" className="admin-academy-heading" aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpandedAcademyIds(current => { const next = new Set(current); if (next.has(academy.id)) next.delete(academy.id); else next.add(academy.id); return next; })}>
                    <span className="admin-academy-icon"><Building2 size={18} /></span><span className="admin-academy-title"><strong>{academy.name}</strong><small>Academy ID {academy.id}</small></span><span className="admin-academy-counts"><span>{academy.categories.length} {academy.categories.length === 1 ? "registered category" : "registered categories"}</span></span><ChevronRight className={`admin-academy-toggle-icon${expanded ? " expanded" : ""}`} size={17} />
                  </button>
                  <div className="admin-academy-actions" aria-label={`${academy.name} export actions`}>
                    <button type="button" className="admin-export-button" onClick={() => exportAcademyCategoriesCsv(academy)}><Download size={14} /> Export CSV</button>
                    <button type="button" className="admin-export-button" onClick={() => openAcademyCategoryPreview(academy)}><FileText size={14} /> Preview PDF</button>
                  </div>
                </div>
                {expanded && <div className="admin-academy-category-list" id={detailsId}>{academy.categories.length > 0 ? <div className="admin-entry-tags">{academy.categories.map(entry => {
                  const competition = competitions.find(item => item.id === entry.category_id);
                  const edition = editions.find(item => item.id === entry.edition_id);
                  const categoryName = competition?.name || `Category ${entry.category_id.slice(0, 8)}`;
                  const editionName = edition?.name || competition?.season_label;
                  return <span className="status-chip" key={`${entry.edition_id}:${entry.category_id}`}>{categoryName}{editionName ? ` · ${editionName}` : ""} · {statusLabel(entry.status)}</span>;
                })}</div> : <small className="admin-no-entries">No category entries registered yet</small>}</div>}
              </section>;
            })}
          </div>}
          {previewAcademy && <div className="admin-academy-report-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setPreviewAcademyId(null); }}>
            <section className="admin-academy-report-dialog" role="dialog" aria-modal="true" aria-labelledby="admin-academy-report-title">
              <header className="admin-academy-report-dialog-header">
                <div><span className="admin-academy-report-kicker">KILELE CHALLENGE CUP · CATEGORY MANAGEMENT</span><h2 id="admin-academy-report-title">{previewAcademy.name} — Registered Categories</h2><p>Academy ID {previewAcademy.id}</p></div>
                <button type="button" className="admin-academy-report-close" aria-label="Close report preview" onClick={() => setPreviewAcademyId(null)}><X size={18} /></button>
              </header>
              <div className="admin-academy-report-content">
                <div className="admin-academy-report-preview">
                  <div className="admin-academy-report-brand"><span className="admin-academy-report-brand-mark">K</span><div><strong>KILELE CHALLENGE CUP</strong><small>ACADEMY CATEGORY REGISTRATION REPORT</small></div></div>
                  <div className="admin-academy-report-preview-title"><div><span>ACADEMY REPORT</span><h3>{previewAcademy.name}</h3><small>Academy ID: {previewAcademy.id}</small></div><div className="admin-academy-report-count"><strong>{previewAcademy.categories.length}</strong><span>registered {previewAcademy.categories.length === 1 ? "category" : "categories"}</span></div></div>
                  <p className="admin-academy-report-generated">Generated {new Intl.DateTimeFormat("en-KE", { dateStyle: "medium", timeStyle: "short" }).format(new Date())}</p>
                  <div className="admin-academy-report-table-wrap"><table className="admin-academy-report-table"><thead><tr><th>Category</th><th>Tournament edition</th><th>Registration status</th></tr></thead><tbody>{previewAcademy.categories.map(entry => {
                    const competition = competitionById.get(entry.category_id);
                    const edition = editionById.get(entry.edition_id);
                    return <tr key={`${entry.edition_id}:${entry.category_id}`}><td>{competition?.name || `Category ${entry.category_id.slice(0, 8)}`}</td><td>{edition?.name || competition?.season_label || "—"}</td><td>{statusLabel(entry.status)}</td></tr>;
                  })}</tbody></table></div>
                  <p className="admin-academy-report-footer">This report contains only the registered categories for {previewAcademy.name}.</p>
                </div>
              </div>
              <footer className="admin-academy-report-actions">
                <span>{pdfExportNotice?.academyId === previewAcademy.id ? <span className={`admin-academy-report-notice ${pdfExportNotice.kind}`} role={pdfExportNotice.kind === "error" ? "alert" : "status"}>{pdfExportNotice.message}</span> : "Review the report, then download a PDF or print it."}</span>
                <div><button type="button" className="admin-module-button secondary" onClick={() => setPreviewAcademyId(null)}>Close</button><button type="button" className="admin-module-button secondary" onClick={() => window.print()}><Printer size={14} /> Print</button><button type="button" className="admin-module-button" disabled={pdfGeneratingAcademyId !== null} onClick={() => void downloadAcademyCategoriesPdf(previewAcademy)}><Download size={14} /> {pdfGeneratingAcademyId === previewAcademy.id ? "Preparing PDF…" : "Download PDF"}</button></div>
              </footer>
            </section>
          </div>}
        </article>
      ) : isPlayers ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading
            eyebrow="PLAYER SAFEGUARDING"
            title={section === "player-verification" ? "Birth-certificate verification" : "Registered players"}
            action={<span className="admin-count-pill">{section === "player-management" ? registeredPlayerCount : players.length} {section === "player-management" ? "players" : "records"}</span>}
          />
          {section === "player-verification" ? (
            players.length === 0 ? <EmptyState title={definition.emptyTitle} body={definition.emptyBody} icon={ShieldCheck} /> :
            <div className="admin-verification-layout">
              <div className="admin-verification-teams">
                <strong className="admin-subheading">Teams with uploaded players</strong>
                {verificationTeams.map(team => <button type="button" className={`admin-verification-team${selectedVerificationTeamId === team.id ? " selected" : ""}`} key={team.id} onClick={() => setSelectedVerificationTeamId(team.id)}><span><strong>{team.name}</strong><small>{team.academy} · {players.filter(player => player.team_id === team.id).length} player(s)</small></span><ChevronRight size={16} /></button>)}
              </div>
              <div className="admin-verification-players">
                {selectedVerificationTeamId ? selectedVerificationPlayers.map(player => <div className="admin-fixture-row" key={player.id}>
                  <span className="admin-fixture-icon"><UserRound size={17} /></span>
                  <div><strong>{player.given_name} {player.family_name}</strong><small>{player.academy_name || "Academy pending"} · {player.team_name || "Team pending"} · Auto category: {player.category_name || "Category pending"}</small>{player.extracted_date_of_birth && <small>Certificate read: {player.extracted_given_name} {player.extracted_family_name} · DOB {player.extracted_date_of_birth} · {player.authenticity_status?.replaceAll("_", " ") ?? "authenticity unverified"}{player.extraction_confidence != null ? ` · ${Math.round(player.extraction_confidence * 100)}% extraction confidence` : ""}</small>}</div>
                  <span className={`status-chip status-${player.document_status || player.verification_status}`}>{statusLabel(player.document_status || player.verification_status)}</span>
                  {player.document_path ? <button type="button" className="admin-row-action" onClick={() => void onOpenPlayerDocument(player)}>Open birth certificate</button> : <small>No birth certificate uploaded</small>}
                  {player.passport_photo_path && <button type="button" className="admin-row-action" onClick={() => void onOpenPlayerPassportPhoto(player)}>Open passport photo</button>}
                  <div className="admin-row-actions"><button type="button" disabled={busy || !player.document_id} onClick={() => void onReviewPlayerDocument(player, "verified")}>Verify</button><button type="button" disabled={busy || !player.document_id} onClick={() => void onReviewPlayerDocument(player, "requires_correction")}>Request correction</button><button type="button" className="danger-action" disabled={busy || !player.document_id} onClick={() => void onReviewPlayerDocument(player, "rejected")}>Reject</button></div>
                </div>) : <EmptyState title="Select a team" body="Choose a team to review its uploaded players and protected documents." icon={Users} />}
              </div>
            </div>
          ) : registeredPlayerCount === 0 ? (
            <EmptyState title={definition.emptyTitle} body={definition.emptyBody} icon={ShieldCheck} />
          ) : playerAcademies.length === 0 ? (
            <EmptyState title="Roster details unavailable" body="The system reports registered players, but their roster records could not be loaded. Refresh the page or check the database query permissions." icon={Users} />
          ) : (
            <div className="admin-player-academies">
              {playerAcademies.map(academy => {
                const expanded = expandedPlayerAcademyIds.has(academy.id);
                const detailsId = `player-academy-${academy.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
                return <section className="admin-player-academy" key={academy.id}>
                  <button type="button" className="admin-player-academy-heading" aria-expanded={expanded} aria-controls={detailsId} onClick={() => setExpandedPlayerAcademyIds(current => { const next = new Set(current); if (next.has(academy.id)) next.delete(academy.id); else next.add(academy.id); return next; })}>
                    <span className="admin-academy-icon"><Building2 size={17} /></span>
                    <span className="admin-academy-title"><strong>{academy.name}</strong><small>Academy ID: {academy.id}</small></span>
                    <span className="admin-academy-counts"><span>{academy.players.length} {academy.players.length === 1 ? "player" : "players"}</span><span>{academy.verifiedCount} verified</span><span>{academy.categories.length} {academy.categories.length === 1 ? "category" : "categories"}</span></span>
                    <ChevronRight className={`admin-academy-toggle-icon${expanded ? " expanded" : ""}`} size={17} />
                  </button>
                  {expanded && <div className="admin-player-academy-details" id={detailsId}>
                    <div className="admin-player-export-row"><span>{academy.players.length} unique players in this academy</span><button type="button" className="admin-export-button" onClick={() => exportAcademyPlayersPdf(academy)}><FileText size={14} /> Print / Save roster as PDF</button></div>
                    {academy.categories.length === 0 ? <small className="admin-no-entries">No category registrations are linked to these player records.</small> : academy.categories.map(category => <section className="admin-player-category" key={category.id}>
                      <div className="admin-player-category-heading"><div><strong>{category.name}</strong>{category.editionName && <small>{category.editionName}</small>}</div><span className="admin-academy-counts"><span>{category.players.length} {category.players.length === 1 ? "player" : "players"}</span><span>{category.players.filter(row => row.player.verification_status === "verified").length} verified</span></span></div>
                      <div className="admin-player-roster">{category.players.map(({ player, registrationStatus }) => <div className="admin-player-roster-row" key={`${category.id}:${player.id}`}><span className="admin-fixture-icon"><UserRound size={16} /></span><div><strong>{player.given_name} {player.family_name}</strong><small>{player.team_name || "Team details pending"}{player.field_name ? ` · ${player.field_name}` : ""}</small></div><span className={`status-chip status-${player.verification_status}`}>Player: {statusLabel(player.verification_status)}</span><span className={`status-chip status-${registrationStatus || "pending"}`}>Category: {registrationStatus ? statusLabel(registrationStatus) : "Status pending"}</span></div>)}</div>
                    </section>)}
                  </div>}
                </section>;
              })}
            </div>
          )}
        </article>
      ) : isPayments ? (
        <article className="super-admin-panel admin-module-panel"><SectionHeading eyebrow="FINANCE CONTROL" title="Academy payment status" action={<span className="admin-count-pill">{payments.length} academies</span>} /><div className="admin-finance-summary"><span><strong>{paidPayments.length}</strong> paid</span><span><strong>{outstandingPayments.length}</strong> outstanding</span><span><strong>{payments.reduce((sum, payment) => sum + Number(payment.amount_paid || 0), 0).toLocaleString()}</strong> collected</span></div>{payments.length === 0 ? <EmptyState title="No payment records" body="Payment summaries will appear when the secure finance workflow records them." icon={WalletCards} /> : <div className="admin-fixture-list">{payments.map(payment => <div className="admin-fixture-row" key={payment.id}><span className="admin-fixture-icon"><WalletCards size={17} /></span><div><strong>{payment.academy_name || `Academy ${payment.academy_id.slice(0, 8)}`}</strong><small>{payment.currency} {Number(payment.amount_paid).toLocaleString()} paid of {payment.currency} {Number(payment.amount_due).toLocaleString()} due{payment.receipt_reference ? ` · Receipt ${payment.receipt_reference}` : ""}</small></div><span className={`status-chip status-${payment.status}`}>{statusLabel(payment.status)}</span><small>Updated {formatDate(payment.updated_at)}</small></div>)}</div>}<p className="admin-privacy-note">Paystack confirmations must be written by a server-side webhook or verification workflow. This view displays only records confirmed in Supabase and never trusts browser-submitted payment claims.</p></article>
      ) : isFixtures ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading eyebrow="AUTOMATED SCHEDULING" title="Generate round-robin fixtures" />
          <form className="portal-form admin-official-form" onSubmit={event => { event.preventDefault(); void onGenerateFixtures({ categoryId: scheduleForm.categoryId, startAt: scheduleForm.startDate && scheduleForm.startTime ? `${scheduleForm.startDate}T${scheduleForm.startTime}` : "", durationMinutes: scheduleForm.durationMinutes, venue: scheduleForm.venue }); }}>
            <p>Only approved teams in the selected competition are paired. The competition edition supplies the fixture date automatically. Choose the first kickoff time and match duration; the next kickoff is automatically spaced by the match duration plus a 10-minute break. The database rejects overlapping team fixtures and venue double-booking before inserting anything.</p>
            <div className="portal-form-row"><label>Competition<select required value={scheduleForm.categoryId} onChange={event => { const categoryId = event.target.value; const competition = competitions.find(item => item.id === categoryId); const edition = editions.find(item => item.id === competition?.edition_id); setScheduleForm({ ...scheduleForm, categoryId, startDate: edition?.start_date || "" }); }}><option value="">Select a competition</option>{schedulingCompetitions.map(competition => <option key={competition.id} value={competition.id}>{competition.name}</option>)}</select></label><label>Edition start date<input type="date" required readOnly value={scheduleForm.startDate || selectedScheduleEdition?.start_date || ""} /><small>{selectedScheduleEdition ? `From ${selectedScheduleEdition.name}${selectedScheduleEdition.end_date ? ` · runs through ${selectedScheduleEdition.end_date}` : ""}` : "Select a competition to load the tournament dates."}</small></label></div>
            <label>First kickoff time<input type="time" required value={scheduleForm.startTime} onChange={event => setScheduleForm({ ...scheduleForm, startTime: event.target.value })} /></label>
            <div className="portal-form-row"><label>Match duration (minutes)<input type="number" min="1" required value={scheduleForm.durationMinutes} onChange={event => setScheduleForm({ ...scheduleForm, durationMinutes: event.target.value })} /></label><label>Kickoff interval (minutes)<input type="number" min="1" readOnly value={scheduleIntervalMinutes} /><small>Match duration plus a 10-minute break.</small></label></div>
            <label>Venue (optional)<input value={scheduleForm.venue} onChange={event => setScheduleForm({ ...scheduleForm, venue: event.target.value })} /></label>
            <button className="admin-module-button" disabled={busy}>Check conflicts and generate</button>
          </form>
          <SectionHeading
            eyebrow="SCHEDULED MATCHES"
            title="Fixture calendar"
            action={
              <span className="admin-count-pill">
                {fixtures.length} records
              </span>
            }
          />
          {fixtures.length === 0 ? (
            <EmptyState
              title={definition.emptyTitle}
              body={definition.emptyBody}
              icon={CalendarDays}
            />
          ) : (
            <div className="admin-fixture-list">
              {fixtures.map(fixture => (
                <div className="admin-fixture-row" key={fixture.id}>
                  <span className="admin-fixture-icon">
                    <CalendarDays size={17} />
                  </span>
                  <div>
                    <strong>
                      {fixture.kickoff_at
                        ? new Date(fixture.kickoff_at).toLocaleString("en-KE", {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })
                        : "Time not set"}
                    </strong>
                    <small>{fixture.venue || "Venue not set"}</small>
                  </div>
                  <span className="status-chip">
                    {statusLabel(fixture.match_status)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </article>
      ) : isTournament ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading eyebrow="TOURNAMENT CONTROL" title="Tournament editions" action={<span className="admin-count-pill">{editions.length} editions</span>} />
          <form className="portal-form admin-official-form" onSubmit={event => { event.preventDefault(); void onCreateEdition(editionForm); }}>
            <p>Create an edition such as Edition 1 · 2027, Edition 2 · 2028 or Edition 3 · 2029. New editions are published immediately so academies and the public website can see the configured tournament.</p>
            <div className="portal-form-row"><label>Edition name<input required value={editionForm.name} onChange={event => setEditionForm({ ...editionForm, name: event.target.value })} placeholder="Kilele Challenge Cup Edition 1" /></label><label>Season label<input value={editionForm.seasonLabel} onChange={event => setEditionForm({ ...editionForm, seasonLabel: event.target.value })} placeholder="2027" /></label></div>
            <div className="portal-form-row"><label>Slug<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={editionForm.slug} onChange={event => setEditionForm({ ...editionForm, slug: event.target.value })} placeholder="edition-1-2027" /></label><label>Primary venue<input value={editionForm.venue} onChange={event => setEditionForm({ ...editionForm, venue: event.target.value })} /></label></div>
            <div className="portal-form-row"><label>Start date<input type="date" value={editionForm.startDate} onChange={event => setEditionForm({ ...editionForm, startDate: event.target.value })} /></label><label>End date<input type="date" value={editionForm.endDate} onChange={event => setEditionForm({ ...editionForm, endDate: event.target.value })} /></label></div>
            <label>Summary<textarea value={editionForm.summary} onChange={event => setEditionForm({ ...editionForm, summary: event.target.value })} rows={3} /></label>
            <button className="admin-module-button" disabled={busy}>Create and publish edition</button>
          </form>
          {editions.length === 0 ? <EmptyState title="No tournament editions" body="Create the first edition above." icon={Trophy} /> : <div className="admin-fixture-list">{editions.map(edition => <div className="admin-fixture-row" key={edition.id}><span className="admin-fixture-icon"><Trophy size={17} /></span><div><strong>{edition.name}</strong><small>{edition.season_label || "Season label not set"} · {edition.start_date || "Start date not set"}{edition.end_date ? ` – ${edition.end_date}` : ""}{edition.primary_venue ? ` · ${edition.primary_venue}` : ""}</small></div><span className={`status-chip status-${edition.status || "draft"}`}>{statusLabel(edition.status || "draft")}</span><div className="admin-row-actions">{edition.status !== "published" && <button type="button" disabled={busy} onClick={() => void onSetEditionPublication(edition.id, "publish")}>Publish</button>}{edition.status === "published" && <button type="button" disabled={busy} onClick={() => void onSetEditionPublication(edition.id, "unpublish")}>Unpublish</button>}{edition.status !== "archived" && <button type="button" className="danger-action" disabled={busy} onClick={() => void onSetEditionPublication(edition.id, "archive")}>Archive</button>}</div></div>)}</div>}
        </article>
      ) : isCompetition ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading
            eyebrow="CONFIGURABLE COMPETITIONS"
            title="Competition management"
            action={
              <button
                type="button"
                className="admin-count-pill admin-count-button"
                onClick={() => setCompetitionView(competitionView === "active" ? "all" : "active")}
                title={competitionView === "active" ? "Show all competitions" : "Show active competitions"}
              >
                {competitionView === "active" ? `Show all · ${competitions.length}` : `${competitions.length} competitions`}
              </button>
            }
          />
          <form className="portal-form admin-official-form" onSubmit={event => { event.preventDefault(); void onCreateCompetition(competitionForm); }}>
            <p>Choose an edition and a standard Kilele category. The system creates it as a league competition and fills in the technical details automatically.</p>
            <div className="portal-form-row"><label>Tournament edition<select required value={competitionForm.editionId} onChange={event => setCompetitionForm({ ...competitionForm, editionId: event.target.value })}><option value="">Select an edition</option>{editions.map(edition => <option key={edition.id} value={edition.id}>{edition.name} {edition.season_label ? `· ${edition.season_label}` : ""}</option>)}</select></label><label>Competition category<select required value={competitionForm.categorySlug} onChange={event => setCompetitionForm({ ...competitionForm, categorySlug: event.target.value })}><option value="">Select a category</option>{STANDARD_COMPETITION_CATEGORIES.map(category => <option key={category.slug} value={category.slug}>{category.name}</option>)}</select></label></div>
            <label>Team capacity (optional)<input type="number" min="1" placeholder="No limit" value={competitionForm.teamCapacity} onChange={event => setCompetitionForm({ ...competitionForm, teamCapacity: event.target.value })} /></label>
            <p className="portal-form-hint">Format: League / round robin. There are no knockout rounds. The final standings determine the winner.</p>
            <button className="admin-module-button" disabled={busy}>Create league competition</button>
          </form>
          {displayedCompetitions.length === 0 ? <EmptyState title={competitionView === "active" ? "No active competitions" : "No competitions configured"} body={competitionView === "active" ? "No competitions currently have Active status. Use Show all to review drafts, suspended and archived records." : "Create a competition above, or wait for a real database record to be published."} icon={Trophy} /> : <div className="admin-fixture-list">{displayedCompetitions.map(competition => <div className="admin-fixture-row" key={competition.id}><span className="admin-fixture-icon"><Trophy size={17} /></span><div><strong>{competition.name}</strong><small>{competition.season_label || "Edition season not set"} · {[competition.age_band, competition.gender_division, competition.competition_format].filter(Boolean).join(" · ") || "Rules not configured"}</small></div><span className={`status-chip status-${competition.status}`}>{statusLabel(competition.status)}</span><div className="admin-row-actions">{competition.status === "draft" && <button type="button" disabled={busy} onClick={() => void onSetCompetitionPublication(competition.id, "activate")}>Activate</button>}{competition.status === "active" && <button type="button" disabled={busy} onClick={() => void onSetCompetitionPublication(competition.id, "publish")}>Publish</button>}{competition.status !== "archived" && <button type="button" className="danger-action" disabled={busy} onClick={() => void onSetCompetitionPublication(competition.id, "archive")}>Archive</button>}</div></div>)}</div>}
        </article>
      ) : isOfficials ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading eyebrow="OFFICIAL ACCOUNTS" title="Create Match Officials" action={<span className="admin-count-pill">{officials.length} officials</span>} />
          <form className="portal-form admin-official-form" onSubmit={event => { event.preventDefault(); void onProvisionOfficial(officialEmail.trim(), temporaryPassword); setOfficialEmail(""); setTemporaryPassword(""); }}>
            <p>Create an Auth account with a temporary password. Active officials can report any published fixture that has been played; fixture assignment is not required.</p>
            <div className="portal-form-row"><label>Email address<input type="email" required value={officialEmail} onChange={event => setOfficialEmail(event.target.value)} /></label><PasswordInput label="Temporary password" required minLength={12} value={temporaryPassword} onChange={event => setTemporaryPassword(event.target.value)} hint="Minimum 12 characters; share it securely with the official." /></div>
            <button className="admin-module-button" disabled={busy}>Create active official account</button>
          </form>
          {officials.length === 0 ? <EmptyState title="No Match Official accounts" body="Create the first active official above. Fixture appointments are optional and reporting access is global." icon={ShieldCheck} /> : <div className="admin-fixture-list">{officials.map(official => <div className="admin-fixture-row" key={official.official_user_id}><span className="admin-fixture-icon"><ShieldCheck size={17} /></span><div><strong>{official.full_name || official.display_name || official.email}</strong><small>{official.email} · {official.official_role.replaceAll("_", " ")} · {official.assignment_count} appointment(s)</small></div><span className={`status-chip status-${official.is_active ? "active" : "inactive"}`}>{official.is_active ? "Active" : "Inactive"}</span><div className="admin-row-actions"><button type="button" disabled={busy} onClick={() => void onOfficialLifecycle(official, official.is_active ? "deactivate" : "activate")}>{official.is_active ? "Deactivate" : "Activate"}</button><button type="button" className="danger-action" disabled={busy} onClick={() => void onOfficialLifecycle(official, "delete")}> <Trash2 size={13} /> Delete</button></div></div>)}</div>}
        </article>
      ) : isMatchManagement ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading eyebrow="RESULT REVIEW" title="Submitted match results" action={<span className="admin-count-pill">{results.filter(result => result.result_status === "submitted").length} awaiting review</span>} />
          {results.length === 0 ? <EmptyState title="No submitted results" body="Results entered by active officials will appear here for approval." icon={Activity} /> : <div className="admin-fixture-list">{results.map(result => <div className="admin-fixture-row" key={result.fixture_id}><span className="admin-fixture-icon"><Activity size={17} /></span><div><strong>{result.home_name || "Home"} {result.home_score} – {result.away_score} {result.away_name || "Away"}</strong><small>{result.submitted_at ? `Submitted ${formatDate(result.submitted_at)}` : "Submission time unavailable"}</small></div><span className={`status-chip status-${result.result_status}`}>{statusLabel(result.result_status)}</span>{result.result_status === "submitted" && <div className="admin-row-actions"><button type="button" disabled={busy} onClick={() => void onReviewResult(result.fixture_id, "approved")}>Approve</button><button type="button" className="danger-action" disabled={busy} onClick={() => void onReviewResult(result.fixture_id, "rejected")}>Reject</button></div>}</div>)}</div>}
        </article>
      ) : isStandings ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading eyebrow="APPROVED PERFORMANCE" title="Standings from approved results" action={<span className="admin-count-pill">{results.filter(result => result.result_status === "approved").length} approved results</span>} />
          {standings.length === 0 ? <EmptyState title="No approved results" body={definition.emptyBody} icon={FileText} /> : <div className="admin-application-table admin-large-table"><div className="admin-table-header"><span>Pos.</span><span>Team / academy</span><span>P</span><span>W-D-L</span><span>GF-GA</span><span>Points</span></div>{(() => { let currentCompetition = ""; let rank = 0; return standings.map(row => { const newCompetition = row.competition !== currentCompetition; if (newCompetition) { currentCompetition = row.competition; rank = 1; } else rank += 1; return <div key={`${row.competition}-${row.name}`}>{newCompetition && <div className="admin-table-row"><strong>{row.competition}</strong><span>League table</span></div>}<div className="admin-table-row"><strong>{rank}</strong><strong>{row.name}</strong><span>{row.played}</span><span>{row.wins}-{row.draws}-{row.losses}</span><span>{row.goals_for}-{row.goals_against}</span><span className="status-chip">{row.points} pts</span></div></div>; }); })()}</div>}
        </article>
      ) : isReports ? (
        <article className="super-admin-panel admin-module-panel"><SectionHeading eyebrow="REPORTING" title="Reports and exports" action={<span className="admin-count-pill">Live records only</span>} />
          <p className="admin-module-description">Download authorized operational snapshots from the records currently loaded for this administrator. Private child-document fields and credentials are excluded.</p>
          <div className="admin-report-grid"><button type="button" className="admin-module-button" onClick={() => downloadCsv("kilele-applications.csv", ["Reference","Organization","County","Town","Status","Submitted"], applications.map(item => [item.application_reference, item.organization_name, item.county || "", item.town || "", item.status, formatDate(item.created_at)]))}>Applications CSV</button><button type="button" className="admin-module-button" onClick={() => downloadCsv("kilele-fixtures.csv", ["Fixture","Kickoff","Venue","Status"], fixtures.map(item => [item.id, item.kickoff_at ? formatDate(item.kickoff_at) : "", item.venue || "", item.match_status]))}>Fixtures CSV</button><button type="button" className="admin-module-button" onClick={() => downloadCsv("kilele-results.csv", ["Fixture","Home score","Away score","Status"], results.map(item => [item.fixture_id, item.home_score, item.away_score, item.result_status]))}>Results CSV</button><button type="button" className="admin-module-button" onClick={() => downloadCsv("kilele-activity.csv", ["Type","Title","Body","Created"], activities.map(item => [item.kind, item.title, item.body, formatDate(item.created_at)]))}>Activity CSV</button></div>
          <div className="admin-report-note"><ShieldCheck size={17} /><span>Exports are generated in the browser from database-backed records and remain subject to the administrator’s Supabase scope.</span></div>
        </article>
      ) : isSettings ? (
        <article className="super-admin-panel admin-module-panel"><SectionHeading eyebrow="PLATFORM CONFIGURATION" title="System settings" action={<span className="admin-count-pill">Protected</span>} />
          <div className="system-health admin-settings-health"><div><span className="health-dot" /><strong>Supabase source of truth</strong><small>Authentication, roles and tournament records are read from the connected project.</small></div><div><CheckCircle2 size={16} /><strong>Role-gated views</strong><small>{roles.length} role assignment record(s) are visible within the current administrator scope.</small></div><div><CheckCircle2 size={16} /><strong>Live operational data</strong><small>{fixtures.length} fixtures, {teams.length} teams and {players.length} player records currently loaded.</small></div><div><AlertTriangle size={16} /><strong>Secrets protected</strong><small>Provider credentials and service-role keys are not exposed in this browser workspace.</small></div></div>
          <p className="admin-privacy-note">Tournament dates, fees, deadlines and payment-provider settings should be changed through secured configuration workflows, not browser-side constants.</p>
        </article>
      ) : isRoles ? (
        <article className="super-admin-panel admin-module-panel"><SectionHeading eyebrow="ACCESS CONTROL" title="User and role assignments" action={<span className="admin-count-pill">{roles.length} records</span>} />
          {roles.length === 0 ? <EmptyState title="No role assignments" body="Role assignments are provisioned through the secured authorization layer." icon={Users} /> : <div className="admin-fixture-list">{roles.map(role => <div className="admin-fixture-row" key={role.id}><span className="admin-fixture-icon"><Users size={17} /></span><div><strong>{statusLabel(role.role)}</strong><small>User {role.user_id.slice(0, 8)} · {role.edition_id ? `Edition ${role.edition_id.slice(0, 8)}` : role.academy_id ? `Academy ${role.academy_id.slice(0, 8)}` : role.team_id ? `Team ${role.team_id.slice(0, 8)}` : "Global scope"}</small></div><span className="status-chip">Scoped</span></div>)}</div>}
        </article>
      ) : isNews ? (
        <article className="super-admin-panel admin-module-panel"><SectionHeading eyebrow="PUBLISHED CONTENT" title="News and announcements" action={<span className="admin-count-pill">{announcements.length} records</span>} />
          <form className="portal-form admin-official-form" onSubmit={event => { event.preventDefault(); void onCreateAnnouncement(announcementForm); setAnnouncementForm({ editionId: "", slug: "", title: "", body: "" }); }}>
            <p>Create a draft announcement, then publish it when the tournament information is ready for the public website and Academy Portal.</p>
            <div className="portal-form-row"><label>Edition (optional)<select value={announcementForm.editionId} onChange={event => setAnnouncementForm({ ...announcementForm, editionId: event.target.value })}><option value="">All published editions</option>{editions.map(edition => <option key={edition.id} value={edition.id}>{edition.name}</option>)}</select></label><label>Slug<input required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" value={announcementForm.slug} onChange={event => setAnnouncementForm({ ...announcementForm, slug: event.target.value })} placeholder="finals-schedule" /></label></div>
            <label>Title<input required minLength={3} value={announcementForm.title} onChange={event => setAnnouncementForm({ ...announcementForm, title: event.target.value })} /></label>
            <label>Announcement body<textarea required minLength={3} rows={4} value={announcementForm.body} onChange={event => setAnnouncementForm({ ...announcementForm, body: event.target.value })} /></label>
            <button className="admin-module-button" disabled={busy}>Save announcement draft</button>
          </form>
          {announcements.length === 0 ? <EmptyState title="No announcements" body="Create an announcement below and publish it when the tournament information is ready." icon={FileText} /> : <div className="admin-fixture-list">{announcements.map(item => <div className="admin-fixture-row" key={item.id}><span className="admin-fixture-icon"><FileText size={17} /></span><div><strong>{item.title}</strong><small>{item.slug} · {item.published_at ? `Published ${formatDate(item.published_at)}` : `Created ${formatDate(item.created_at)}`}</small></div><span className={`status-chip status-${item.status}`}>{statusLabel(item.status)}</span><div className="admin-row-actions">{item.status !== "published" && <button type="button" disabled={busy} onClick={() => void onSetAnnouncementPublication(item.id, "publish")}>Publish</button>}{item.status === "published" && <button type="button" disabled={busy} onClick={() => void onSetAnnouncementPublication(item.id, "unpublish")}>Unpublish</button>}{item.status !== "archived" && <button type="button" className="danger-action" disabled={busy} onClick={() => void onSetAnnouncementPublication(item.id, "archive")}>Archive</button>}</div></div>)}</div>}
        </article>
      ) : isActivity ? (
        <article className="super-admin-panel admin-module-panel">
          <SectionHeading
            eyebrow="SYSTEM EVENTS"
            title={
              definition.title === "Audit Logs"
                ? "Recent audit events"
                : "Recent notifications"
            }
            action={
              <span className="admin-live-label">
                <i /> LIVE
              </span>
            }
          />
          {visibleActivities.length === 0 ? (
            <EmptyState
              title={definition.emptyTitle}
              body={definition.emptyBody}
            />
          ) : (
            <div className="admin-activity-list">
              {visibleActivities.map(activity => (
                <div
                  className="admin-activity-item"
                  key={`${activity.kind}-${activity.id}`}
                >
                  <span className={`activity-dot ${activity.kind}`}>
                    <Activity size={13} />
                  </span>
                  <div>
                    <strong>{activity.title}</strong>
                    <p>{activity.body}</p>
                    <small>{relativeTime(activity.created_at)}</small>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      ) : (
        <article className="super-admin-panel admin-module-panel">
          <div className="admin-module-empty-hero">
            <span className="admin-module-icon large">
              <Icon size={26} />
            </span>
            <div>
              <h2>{definition.emptyTitle}</h2>
              <p>{definition.emptyBody}</p>
            </div>
          </div>
          <div className="admin-module-actions">
            <button
              type="button"
              className="admin-module-button"
              onClick={() => void refreshAdminData()}
              disabled={busy || refreshing}
              aria-live="polite"
            >
              <RefreshCw size={14} /> {refreshing ? "Refreshing…" : "Refresh this module"}
            </button>
            <button
              type="button"
              className="admin-module-button secondary"
              onClick={() => onSectionChange("dashboard")}
            >
              <LayoutDashboard size={14} /> Return to dashboard
            </button>
          </div>
        </article>
      )}
    </section>
  );
}

function DashboardOverview({
  stats,
  registeredCategoryCount,
  applications,
  activities,
  busy,
  onReview,
  onSectionChange,
}: {
  stats: AdminStats;
  registeredCategoryCount: number;
  applications: AdminApplication[];
  activities: AdminActivity[];
  busy: boolean;
  onReview: (application: AdminApplication, status: ReviewStatus) => void;
  onSectionChange: (section: AdminSection) => void;
}) {
  const pendingApplications = applications.filter(
    application => !["approved", "rejected"].includes(application.status)
  );
  return (
    <>
      <section className="super-admin-hero">
        <div className="super-admin-hero-copy">
          <span className="super-admin-kicker">
            KILELE CHALLENGE CUP · OPERATIONS CONTROL
          </span>
          <h1>
            Welcome back,
            <br />
            <strong>Super Administrator.</strong>
          </h1>
          <p>Here&apos;s what&apos;s happening across the tournament system.</p>
          <div className="super-admin-hero-meta">
            <span>
              <Trophy size={15} /> Kilele Challenge Cup 2027
            </span>
            <span className="hero-status">
              <i /> Registration open
            </span>
            <span>
              <CalendarDays size={15} /> Live system data
            </span>
          </div>
        </div>
        <div className="super-admin-hero-art">
          <span>
            BUILDING
            <br />
            <strong>FUTURE CHAMPIONS</strong>
          </span>
        </div>
      </section>
      <section
        className="super-admin-stat-grid"
        aria-label="Tournament overview"
      >
        <button
          type="button"
          className="admin-stat-button"
          onClick={() => onSectionChange("academy-management")}
        >
          <StatCard
            label="Academies"
            value={stats.academies}
            detail="Approved academy records"
            icon={<Building2 size={24} />}
            tone="blue"
          />
        </button>
        <button
          type="button"
          className="admin-stat-button"
          onClick={() => onSectionChange("team-management")}
        >
          <StatCard
            label="Registered categories"
            value={registeredCategoryCount}
            detail="Academy category registrations"
            icon={<ClipboardCheck size={24} />}
            tone="green"
          />
        </button>
        <button
          type="button"
          className="admin-stat-button"
          onClick={() => onSectionChange("academy-management")}
        >
          <StatCard
            label="Applications"
            value={stats.applications}
            detail="All submitted applications"
            icon={<ClipboardCheck size={24} />}
            tone="purple"
          />
        </button>
        <button
          type="button"
          className="admin-stat-button"
          onClick={() => onSectionChange("fixtures-scheduling")}
        >
          <StatCard
            label="Fixtures"
            value={stats.fixtures}
            detail="Scheduled match records"
            icon={<CalendarDays size={24} />}
            tone="orange"
          />
        </button>
        <button
          type="button"
          className="admin-stat-button"
          onClick={() => onSectionChange("academy-management")}
        >
          <StatCard
            label="Pending approvals"
            value={stats.pendingApplications}
            detail="Require your attention"
            icon={<AlertTriangle size={24} />}
            tone="indigo"
          />
        </button>
        <button
          type="button"
          className="admin-stat-button"
          onClick={() => onSectionChange("match-officials")}
        >
          <StatCard
            label="Match officials"
            value={stats.officials}
            detail="Active official profiles"
            icon={<ShieldCheck size={24} />}
            tone="blue"
          />
        </button>
      </section>
      <section className="super-admin-dashboard-grid">
        <article className="super-admin-panel applications-panel">
          <SectionHeading
            eyebrow="WORKFLOW QUEUE"
            title="Academy applications"
            action={
              <button
                type="button"
                className="admin-count-pill admin-count-button"
                onClick={() => onSectionChange("academy-management")}
              >
                {pendingApplications.length} pending
              </button>
            }
          />
          {pendingApplications.length === 0 ? (
            <div className="admin-empty">
              <CheckCircle2 size={24} />
              <strong>All application queues are clear</strong>
              <p>
                New applications will appear here as soon as an academy submits
                one.
              </p>
            </div>
          ) : (
            <div className="admin-application-table admin-large-table">
              <div className="admin-table-header">
                <span>Academy name</span>
                <span>Location</span>
                <span>Submitted</span>
                <span>Status</span>
                <span>Action</span>
              </div>
              {pendingApplications.slice(0, 8).map(application => (
                <div className="admin-table-row" key={application.id}>
                  <div>
                    <strong>{application.organization_name}</strong>
                    <small>
                      {application.application_reference} ·{" "}
                      {application.primary_contact_name}
                    </small>
                  </div>
                  <span>
                    {[application.town, application.county]
                      .filter(Boolean)
                      .join(", ") || "Location pending"}
                  </span>
                  <span>{formatDate(application.created_at)}</span>
                  <span className={`status-chip status-${application.status}`}>
                    {statusLabel(application.status)}
                  </span>
                  <div className="admin-row-actions">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onReview(application, "approved")}
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        onReview(application, "more_information_required")
                      }
                    >
                      Request info
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      className="danger-action"
                      onClick={() => onReview(application, "rejected")}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </article>
      </section>
      <section className="super-admin-bottom-grid">
        <article className="super-admin-panel registration-panel">
          <SectionHeading
            eyebrow="REGISTRATION PROGRESS"
            title="Operational coverage"
          />
          <div className="admin-progress-ring">
            <div>
              <strong>
                {stats.applications
                  ? Math.round(
                      (stats.approvedAcademies / stats.applications) * 100
                    )
                  : 0}
                %
              </strong>
              <small>Academy approvals</small>
            </div>
          </div>
          <div className="admin-progress-legend">
            <span>
              <i className="blue-dot" /> Academies <b>{stats.academies}</b>
            </span>
            <span>
              <i className="green-dot" /> Registered categories <b>{registeredCategoryCount}</b>
            </span>
            <span>
              <i className="purple-dot" /> Fixtures <b>{stats.fixtures}</b>
            </span>
          </div>
        </article>
        <article className="super-admin-panel attention-panel">
          <SectionHeading eyebrow="REQUIRES ATTENTION" title="Open queues" />
          <div className="attention-list">
            <button
              type="button"
              onClick={() => onSectionChange("academy-management")}
            >
              <ShieldCheck size={19} />
              <span>
                <strong>Academy approvals</strong>
                <small>
                  {stats.pendingApplications} pending application(s)
                </small>
              </span>
              <ChevronRight size={16} />
            </button>
            <button
              type="button"
              onClick={() => onSectionChange("notifications-communication")}
            >
              <Bell size={19} />
              <span>
                <strong>Unread notifications</strong>
                <small>Review the system event stream</small>
              </span>
              <ChevronRight size={16} />
            </button>
          </div>
        </article>
        <article className="super-admin-panel data-panel">
          <SectionHeading eyebrow="DATA CONTROL" title="System health" />
          <div className="system-health">
            <button
              type="button"
              onClick={() => onSectionChange("system-settings")}
            >
              <span className="health-dot" /> Supabase source of truth
            </button>
            <button
              type="button"
              onClick={() => onSectionChange("notifications-communication")}
            >
              <CheckCircle2 size={16} /> Realtime application events enabled
            </button>
            <button type="button" onClick={() => onSectionChange("audit-logs")}>
              <CheckCircle2 size={16} /> Audit events available to
              administrators
            </button>
            <button
              type="button"
              onClick={() => onSectionChange("user-role-management")}
            >
              <CheckCircle2 size={16} /> Role-gated operational views
            </button>
          </div>
        </article>
      </section>
    </>
  );
}

export default function SuperAdminDashboard({
  email,
  roleLabel = "Super Admin",
  stats,
  applications,
  activities,
  fixtures,
  officials,
  results,
  competitions,
  editions,
  teams,
  teamEntries,
  players,
  payments,
  roles,
  announcements,
  onOpenPlayerDocument,
  onOpenPlayerPassportPhoto,
  onReviewPlayerDocument,
  notice,
  error,
  busy,
  onReview,
  onAcademyLifecycle,
  onProvisionOfficial,
  onOfficialLifecycle,
  onReviewResult,
  onCreateAnnouncement,
  onSetAnnouncementPublication,
  onCreateEdition,
  onSetEditionPublication,
  onCreateCompetition,
  onSetCompetitionPublication,
  onGenerateFixtures,
  onSignOut,
  onRefresh,
}: SuperAdminDashboardProps) {
  const [activeSection, setActiveSection] = useState<AdminSection>(getInitialAdminSection);
  const [search, setSearch] = useState("");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const registeredPlayerCount = stats.players || players.length;
  const registeredCategoryCount = stats.registeredCategories ?? teamEntries.length;
  useEffect(() => {
    window.sessionStorage.setItem(activeAdminSectionStorageKey, activeSection);
  }, [activeSection]);
  const filteredMainItems = useMemo(
    () =>
      navItems.filter(item =>
        item.label.toLowerCase().includes(search.toLowerCase().trim())
      ),
    [search]
  );
  const filteredPlatformItems = useMemo(
    () =>
      platformItems.filter(item =>
        item.label.toLowerCase().includes(search.toLowerCase().trim())
      ),
    [search]
  );
  const changeSection = (section: AdminSection) => {
    setActiveSection(section);
    setMobileNavOpen(false);
  };

  return (
    <div className={`super-admin-shell${mobileNavOpen ? " nav-open" : ""}`}>
      <aside
        className={`super-admin-sidebar${mobileNavOpen ? " mobile-open" : ""}`}
      >
        <div className="super-admin-brand">
          <div className="super-admin-mark">
            <img src="/kilele.jpeg" alt="Kilele Challenge Cup crest" />
          </div>
          <div>
            <strong>KILELE</strong>
            <b>CHALLENGE CUP</b>
            <small>Dream · Develop · Excel</small>
            <small className="super-admin-portal-title">
              Administration Portal Dashboard
            </small>
          </div>
          {mobileNavOpen && (
            <button
              type="button"
              className="super-admin-close"
              aria-label="Close navigation"
              onClick={() => setMobileNavOpen(false)}
            >
              <X size={18} />
            </button>
          )}
        </div>
        <div className="super-admin-sidebar-scroll">
          <nav
            className="super-admin-nav"
            aria-label="Administration navigation"
          >
            <span className="super-admin-nav-label">MAIN MANAGEMENT</span>
            {filteredMainItems.map(item => {
              const Icon = item.icon;
              const count = item.id === "player-management" ? registeredPlayerCount : item.count ? stats[item.count] : 0;
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`super-admin-nav-item${activeSection === item.id ? " active" : ""}`}
                  onClick={() => {
                    if (item.id === "dashboard") void onRefresh();
                    changeSection(item.id);
                  }}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                  {count ? <em>{count}</em> : null}
                </button>
              );
            })}
            {filteredPlatformItems.length > 0 && (
              <span className="super-admin-nav-label platform-label">
                PLATFORM MANAGEMENT
              </span>
            )}
            {filteredPlatformItems.map(item => {
              const Icon = item.icon;
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`super-admin-nav-item${activeSection === item.id ? " active" : ""}`}
                  onClick={() => changeSection(item.id)}
                >
                  <Icon size={16} />
                  <span>{item.label}</span>
                </button>
              );
            })}
            {filteredMainItems.length === 0 &&
              filteredPlatformItems.length === 0 && (
                <div className="admin-nav-empty">
                  No modules match “{search}”.
                </div>
              )}
          </nav>
        </div>
        <button
          type="button"
          className="super-admin-logout"
          onClick={onSignOut}
        >
          <LogOut size={17} /> Log out
        </button>
      </aside>
      <div className="super-admin-main">
        <header className="super-admin-topbar">
          <button
            type="button"
            className="super-admin-mobile-menu"
            aria-label="Open navigation"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu size={20} />
          </button>
          <label className="super-admin-search">
            <Search size={17} />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Search across the platform..."
              aria-label="Search across the platform"
            />
          </label>
          <div className="super-admin-top-actions">
            <button
              type="button"
              className="super-admin-season"
              onClick={() => changeSection("tournament-management")}
            >
              <CalendarDays size={16} /> Kilele Challenge Cup 2027{" "}
              <ChevronRight size={14} />
            </button>
            <span className="super-admin-live">
              <i /> Live
            </span>
            <button
              type="button"
              className="super-admin-icon-button"
              aria-label="Notifications"
              onClick={() => changeSection("notifications-communication")}
            >
              <Bell size={18} />
              <em>{stats.pendingApplications || ""}</em>
            </button>
            <button
              type="button"
              className="super-admin-user"
              onClick={() => changeSection("system-settings")}
            >
              <span>{email.slice(0, 1).toUpperCase()}</span>
              <div>
                <strong>{roleLabel}</strong>
                <small>Administration</small>
              </div>
              <ChevronRight size={13} />
            </button>
          </div>
        </header>
        {(notice || error) && <div className={`admin-toast ${error ? "error" : "success"}`} role={error ? "alert" : "status"}>{error || notice}</div>}
        <main className="super-admin-content">
          <AdminWorkspace
            section={activeSection}
            stats={stats}
            applications={applications}
            activities={activities}
            fixtures={fixtures}
            officials={officials}
            results={results}
            competitions={competitions}
            editions={editions}
            teams={teams}
            teamEntries={teamEntries}
            players={players}
            payments={payments}
            roles={roles}
            announcements={announcements}
            onOpenPlayerDocument={onOpenPlayerDocument}
            onOpenPlayerPassportPhoto={onOpenPlayerPassportPhoto}
            onReviewPlayerDocument={onReviewPlayerDocument}
            busy={busy}
            onReview={onReview}
            onAcademyLifecycle={onAcademyLifecycle}
            onProvisionOfficial={onProvisionOfficial}
            onOfficialLifecycle={onOfficialLifecycle}
            onReviewResult={onReviewResult}
            onCreateAnnouncement={onCreateAnnouncement}
            onSetAnnouncementPublication={onSetAnnouncementPublication}
            onCreateEdition={onCreateEdition}
            onSetEditionPublication={onSetEditionPublication}
            onCreateCompetition={onCreateCompetition}
            onSetCompetitionPublication={onSetCompetitionPublication}
            onGenerateFixtures={onGenerateFixtures}
            onRefresh={onRefresh}
            onSectionChange={changeSection}
          />
          {activeSection === "dashboard" && (
            <DashboardOverview
              stats={stats}
              registeredCategoryCount={registeredCategoryCount}
              applications={applications}
              activities={activities}
              busy={busy}
              onReview={onReview}
              onSectionChange={changeSection}
            />
          )}
        </main>
      </div>
    </div>
  );
}
