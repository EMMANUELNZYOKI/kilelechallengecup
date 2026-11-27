import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Trophy,
  UserRound,
  Users,
  WalletCards,
} from "lucide-react";
import type { ReactNode } from "react";

type ReviewStatus = "under_review" | "approved" | "rejected" | "more_information_required";

export type AdminStats = {
  applications: number;
  approvedAcademies: number;
  pendingApplications: number;
  rejectedApplications: number;
  academies: number;
  teams: number;
  fixtures: number;
  teamSubmissions: number;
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
};

export type AdminActivity = {
  id: string;
  title: string;
  body: string;
  created_at: string;
  kind: "notification" | "audit";
};

export type SuperAdminDashboardProps = {
  email: string;
  stats: AdminStats;
  applications: AdminApplication[];
  activities: AdminActivity[];
  busy: boolean;
  onReview: (application: AdminApplication, status: ReviewStatus) => void;
  onSignOut: () => void;
  onRefresh: () => void;
};

const navItems: Array<{ label: string; icon: typeof LayoutDashboard; count?: keyof AdminStats }> = [
  { label: "Dashboard", icon: LayoutDashboard },
  { label: "Tournament Management", icon: Trophy },
  { label: "Academy Management", icon: Building2, count: "pendingApplications" },
  { label: "Team Management", icon: Users, count: "teamSubmissions" },
  { label: "Player Management", icon: UserRound },
  { label: "Player Verification", icon: ShieldCheck },
  { label: "Payments & Finance", icon: WalletCards },
  { label: "Competition Management", icon: ClipboardCheck },
  { label: "Fixtures & Scheduling", icon: CalendarDays },
  { label: "Match Officials", icon: ShieldCheck },
  { label: "Match Management", icon: Activity },
  { label: "Standings & Statistics", icon: FileText },
];

const platformItems: Array<{ label: string; icon: typeof LayoutDashboard }> = [
  { label: "User & Role Management", icon: Users },
  { label: "Notifications & Communication", icon: Bell },
  { label: "News & Announcements", icon: FileText },
  { label: "Reports & Exports", icon: ClipboardCheck },
  { label: "Audit Logs", icon: Activity },
  { label: "System Settings", icon: Settings },
];

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });
}

function relativeTime(value: string) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return `${Math.round(seconds / 86400)}d ago`;
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function StatCard({ label, value, detail, icon, tone }: { label: string; value: string | number; detail: string; icon: ReactNode; tone: string }) {
  return <article className={`admin-stat-card ${tone}`}><span className="admin-stat-icon">{icon}</span><div><strong>{value}</strong><b>{label}</b><small>{detail}</small></div></article>;
}

function SectionHeading({ eyebrow, title, action }: { eyebrow: string; title: string; action?: ReactNode }) {
  return <div className="admin-section-title"><div><span>{eyebrow}</span><h2>{title}</h2></div>{action}</div>;
}

export default function SuperAdminDashboard({ email, stats, applications, activities, busy, onReview, onSignOut, onRefresh }: SuperAdminDashboardProps) {
  const pendingApplications = applications.filter((application) => !["approved", "rejected"].includes(application.status));
  return <div className="super-admin-shell">
    <aside className="super-admin-sidebar">
      <div className="super-admin-brand"><div className="super-admin-mark"><Trophy size={30} /></div><div><strong>KILELE</strong><b>CHALLENGE CUP</b><small>Dream · Develop · Excel</small></div></div>
      <div className="super-admin-sidebar-scroll">
        <nav className="super-admin-nav" aria-label="Super Admin navigation">
          <span className="super-admin-nav-label">MAIN MANAGEMENT</span>
          {navItems.map((item, index) => {
            const Icon = item.icon;
            const isActive = index === 0;
            const count = item.count ? stats[item.count] : 0;
            return <button type="button" key={item.label} className={`super-admin-nav-item${isActive ? " active" : ""}`} onClick={isActive ? onRefresh : undefined}><Icon size={16} /><span>{item.label}</span>{count ? <em>{count}</em> : null}</button>;
          })}
          <span className="super-admin-nav-label platform-label">PLATFORM MANAGEMENT</span>
          {platformItems.map((item) => { const Icon = item.icon; return <button type="button" key={item.label} className="super-admin-nav-item"><Icon size={16} /><span>{item.label}</span></button>; })}
        </nav>
      </div>
      <button type="button" className="super-admin-logout" onClick={onSignOut}><LogOut size={17} /> Logout</button>
    </aside>

    <div className="super-admin-main">
      <header className="super-admin-topbar"><button type="button" className="super-admin-mobile-menu" aria-label="Open navigation"><Menu size={20} /></button><label className="super-admin-search"><Search size={17} /><input placeholder="Search across the platform..." aria-label="Search across the platform" /></label><div className="super-admin-top-actions"><button type="button" className="super-admin-season"><CalendarDays size={16} /> Kilele Challenge Cup 2027 <ChevronRight size={14} /></button><span className="super-admin-live"><i /> Live</span><button type="button" className="super-admin-icon-button" aria-label="Notifications"><Bell size={18} /><em>{stats.pendingApplications || ""}</em></button><div className="super-admin-user"><span>{email.slice(0, 1).toUpperCase()}</span><div><strong>Super Admin</strong><small>Administrator</small></div><ChevronRight size={13} /></div></div></header>

      <main className="super-admin-content">
        <section className="super-admin-hero"><div className="super-admin-hero-copy"><span className="super-admin-kicker">KILELE CHALLENGE CUP · OPERATIONS CONTROL</span><h1>Welcome back,<br /><strong>Super Administrator.</strong></h1><p>Here&apos;s what&apos;s happening across the tournament system.</p><div className="super-admin-hero-meta"><span><Trophy size={15} /> Kilele Challenge Cup 2027</span><span className="hero-status"><i /> Registration open</span><span><CalendarDays size={15} /> Live system data</span></div></div><div className="super-admin-hero-art"><span>BUILDING<br /><strong>FUTURE CHAMPIONS</strong></span></div></section>

        <section className="super-admin-stat-grid" aria-label="Tournament overview">
          <StatCard label="Academies" value={stats.academies} detail="Approved academy records" icon={<Building2 size={24} />} tone="blue" />
          <StatCard label="Teams" value={stats.teams} detail="Registered teams" icon={<Users size={24} />} tone="green" />
          <StatCard label="Applications" value={stats.applications} detail="All submitted applications" icon={<ClipboardCheck size={24} />} tone="purple" />
          <StatCard label="Fixtures" value={stats.fixtures} detail="Scheduled match records" icon={<CalendarDays size={24} />} tone="orange" />
          <StatCard label="Team submissions" value={stats.teamSubmissions} detail="Pending review entries" icon={<WalletCards size={24} />} tone="teal" />
          <StatCard label="Pending approvals" value={stats.pendingApplications} detail="Require your attention" icon={<AlertTriangle size={24} />} tone="indigo" />
        </section>

        <section className="super-admin-dashboard-grid">
          <article className="super-admin-panel applications-panel"><SectionHeading eyebrow="WORKFLOW QUEUE" title="Academy applications" action={<span className="admin-count-pill">{pendingApplications.length} pending</span>} />
            {pendingApplications.length === 0 ? <div className="admin-empty"><CheckCircle2 size={24} /><strong>All application queues are clear</strong><p>New applications will appear here as soon as an academy submits one.</p></div> : <div className="admin-application-table admin-large-table"><div className="admin-table-header"><span>Academy name</span><span>Location</span><span>Submitted</span><span>Status</span><span>Action</span></div>{pendingApplications.slice(0, 8).map((application) => <div className="admin-table-row" key={application.id}><div><strong>{application.organization_name}</strong><small>{application.application_reference} · {application.primary_contact_name}</small></div><span>{[application.town, application.county].filter(Boolean).join(", ") || "Location pending"}</span><span>{formatDate(application.created_at)}</span><span className={`status-chip status-${application.status}`}>{statusLabel(application.status)}</span><div className="admin-row-actions"><button type="button" disabled={busy} onClick={() => onReview(application, "approved")}>Approve</button><button type="button" disabled={busy} onClick={() => onReview(application, "more_information_required")}>Request info</button><button type="button" disabled={busy} className="danger-action" onClick={() => onReview(application, "rejected")}>Reject</button></div></div>)}</div>}
          </article>
          <article className="super-admin-panel activity-panel"><SectionHeading eyebrow="SYSTEM EVENTS" title="Recent activity" action={<span className="admin-live-label"><i /> LIVE</span>} />{activities.length === 0 ? <div className="admin-empty compact"><Activity size={22} /><p>System activity will appear as records are created.</p></div> : <div className="admin-activity-list">{activities.slice(0, 8).map((activity) => <div className="admin-activity-item" key={`${activity.kind}-${activity.id}`}><span className={`activity-dot ${activity.kind}`}><Activity size={13} /></span><div><strong>{activity.title}</strong><p>{activity.body}</p><small>{relativeTime(activity.created_at)}</small></div></div>)}</div>}</article>
        </section>

        <section className="super-admin-bottom-grid">
          <article className="super-admin-panel registration-panel"><SectionHeading eyebrow="REGISTRATION PROGRESS" title="Operational coverage" /><div className="admin-progress-ring"><div><strong>{stats.applications ? Math.round((stats.approvedAcademies / stats.applications) * 100) : 0}%</strong><small>Academy approvals</small></div></div><div className="admin-progress-legend"><span><i className="blue-dot" /> Academies <b>{stats.academies}</b></span><span><i className="green-dot" /> Teams <b>{stats.teams}</b></span><span><i className="purple-dot" /> Fixtures <b>{stats.fixtures}</b></span></div></article>
          <article className="super-admin-panel attention-panel"><SectionHeading eyebrow="REQUIRES ATTENTION" title="Open queues" /><div className="attention-list"><div><ShieldCheck size={19} /><span><strong>Academy approvals</strong><small>{stats.pendingApplications} pending application(s)</small></span><ChevronRight size={16} /></div><div><Users size={19} /><span><strong>Team submissions</strong><small>{stats.teamSubmissions} awaiting review</small></span><ChevronRight size={16} /></div><div><Bell size={19} /><span><strong>Unread notifications</strong><small>Review the system event stream</small></span><ChevronRight size={16} /></div></div></article>
          <article className="super-admin-panel data-panel"><SectionHeading eyebrow="DATA CONTROL" title="System health" /><div className="system-health"><div><span className="health-dot" /> Supabase source of truth</div><div><CheckCircle2 size={16} /> Realtime application events enabled</div><div><CheckCircle2 size={16} /> Audit events available to administrators</div><div><CheckCircle2 size={16} /> Role-gated operational views</div></div></article>
        </section>
      </main>
    </div>
  </div>;
}
