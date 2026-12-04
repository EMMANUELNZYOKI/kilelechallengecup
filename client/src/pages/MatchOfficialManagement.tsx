import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarClock, Check, ChevronDown, Edit3, Mail, Plus, ShieldCheck, Trash2, UserRound, UserRoundPlus, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import {
  formatKickoff, fixtureSubtitle, fixtureTitle, officialRoles, roleLabel, statusLabel,
  type MatchFixture, type MatchOfficialAssignment, type MatchOfficialProfile,
  type MatchReportCase, type OfficialRole,
} from "@/lib/match-operations";

type Props = { fixtures: MatchFixture[]; canManageProfiles: boolean };
type InviteForm = { full_name: string; email: string; phone: string; official_role: OfficialRole; license_number: string };
type EditForm = Omit<InviteForm, "email"> & { is_active: boolean };
const blankInvite: InviteForm = { full_name: "", email: "", phone: "", official_role: "centre_referee", license_number: "" };
const assignmentRoles = officialRoles;

export default function MatchOfficialManagement({ fixtures, canManageProfiles }: Props) {
  const [officials, setOfficials] = useState<MatchOfficialProfile[]>([]);
  const [assignments, setAssignments] = useState<MatchOfficialAssignment[]>([]);
  const [reports, setReports] = useState<MatchReportCase[]>([]);
  const [invite, setInvite] = useState<InviteForm>(blankInvite);
  const [editUserId, setEditUserId] = useState("");
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [slotSelections, setSlotSelections] = useState<Record<string, string>>({});
  const [completedReasons, setCompletedReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyKey, setBusyKey] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const assignmentBySlot = useMemo(() => new Map(assignments.map((row) => [`${row.fixture_id}:${row.assignment_role}`, row])), [assignments]);
  const assignedCountByOfficial = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of assignments) counts.set(row.official_user_id, (counts.get(row.official_user_id) ?? 0) + 1);
    return counts;
  }, [assignments]);
  const reportCountByOfficial = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of reports) if (row.submitted_by) counts.set(row.submitted_by, (counts.get(row.submitted_by) ?? 0) + 1);
    return counts;
  }, [reports]);

  async function loadManagement() {
    setLoading(true); setError("");
    const fixtureIds = fixtures.map((row) => row.id);
    const profilePromise = canManageProfiles
      ? supabase.from("match_official_profiles").select("user_id,email,full_name,phone,official_role,license_number,is_active,created_at").order("full_name").limit(200)
      : (async () => {
          const editionIds = [...new Set(fixtures.map((fixture) => fixture.edition_id))];
          const results = await Promise.all(editionIds.map((editionId) => supabase.rpc("list_assignable_match_officials", { requested_edition_id: editionId })));
          const error = results.find((result) => result.error)?.error ?? null;
          const deduplicated = new Map<string, MatchOfficialProfile>();
          for (const result of results) for (const row of (result.data ?? []) as Array<{ user_id: string; full_name: string; official_role: MatchOfficialProfile["official_role"]; is_active: boolean }>) {
            deduplicated.set(row.user_id, { user_id: row.user_id, full_name: row.full_name, official_role: row.official_role, is_active: row.is_active, email: "", phone: null, license_number: null, created_at: "" });
          }
          return { data: [...deduplicated.values()], error };
        })();
    const queries = [
      profilePromise,
      fixtureIds.length ? supabase.from("match_official_assignments").select("id,fixture_id,official_user_id,assignment_role,created_at").in("fixture_id", fixtureIds).limit(500) : Promise.resolve({ data: [], error: null }),
      supabase.from("match_report_cases").select("fixture_id,report_status,submitted_by,submitted_at,reviewed_by,reviewed_at,review_notes,revision,updated_at").limit(500),
    ] as const;
    const [profileQuery, assignmentQuery, reportQuery] = await Promise.all(queries);
    const failure = profileQuery.error ?? assignmentQuery.error ?? reportQuery.error;
    if (failure) setError(failure.message);
    setOfficials((profileQuery.data ?? []) as MatchOfficialProfile[]);
    setAssignments((assignmentQuery.data ?? []) as MatchOfficialAssignment[]);
    setReports((reportQuery.data ?? []) as MatchReportCase[]);
    setLoading(false);
  }

  useEffect(() => { void loadManagement(); }, [fixtures.map((fixture) => fixture.id).join("|")]);

  async function inviteOfficial(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const { data, error: inviteError } = await supabase.functions.invoke("invite-match-official", {
        body: {
          full_name: invite.full_name.trim(),
          email: invite.email.trim().toLowerCase(),
          phone: invite.phone.trim() || null,
          official_role: invite.official_role,
          license_number: invite.license_number.trim() || null,
        },
      });
      if (inviteError) throw inviteError;
      setNotice(data?.message ?? "Secure invitation sent.");
      setInvite(blankInvite);
      await loadManagement();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The invitation could not be sent.");
    } finally { setBusy(false); }
  }

  function beginEdit(profile: MatchOfficialProfile) {
    setEditUserId(profile.user_id);
    setEditForm({
      full_name: profile.full_name,
      phone: profile.phone ?? "",
      official_role: profile.official_role,
      license_number: profile.license_number ?? "",
      is_active: profile.is_active,
    });
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault();
    if (!editForm) return;
    setBusy(true); setError(""); setNotice("");
    const { error: updateError } = await supabase.rpc("update_match_official_profile", {
      requested_user_id: editUserId,
      requested_full_name: editForm.full_name.trim(),
      requested_phone: editForm.phone.trim() || null,
      requested_official_role: editForm.official_role,
      requested_license_number: editForm.license_number.trim() || null,
      requested_is_active: editForm.is_active,
    });
    if (updateError) setError(updateError.message);
    else { setNotice("Official profile updated. Access changes are enforced by Supabase."); setEditUserId(""); setEditForm(null); await loadManagement(); }
    setBusy(false);
  }

  async function toggleStatus(profile: MatchOfficialProfile) {
    setBusy(true); setError(""); setNotice("");
    const { error: updateError } = await supabase.rpc("update_match_official_profile", {
      requested_user_id: profile.user_id,
      requested_full_name: profile.full_name,
      requested_phone: profile.phone,
      requested_official_role: profile.official_role,
      requested_license_number: profile.license_number,
      requested_is_active: !profile.is_active,
    });
    if (updateError) setError(updateError.message);
    else { setNotice(`${profile.full_name} is now ${profile.is_active ? "inactive" : "active"}.`); await loadManagement(); }
    setBusy(false);
  }

  async function sendReset(profile: MatchOfficialProfile) {
    setBusy(true); setError(""); setNotice("");
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(profile.email, {
      redirectTo: `${window.location.origin}/portal?portal=official&set-password=1`,
    });
    if (resetError) setError(resetError.message);
    else setNotice(`If the account can receive recovery email, instructions have been sent to ${profile.email}.`);
    setBusy(false);
  }

  async function deleteOfficial(profile: MatchOfficialProfile) {
    if (!window.confirm(`Delete ${profile.full_name}? This removes the official's appointments, role, profile, and portal account.`)) return;
    setBusy(true); setError(""); setNotice("");
    const { data, error: deleteError } = await supabase.functions.invoke("delete-match-official", {
      body: { user_id: profile.user_id },
    });
    if (deleteError) setError(deleteError.message);
    else { setNotice(data?.message ?? "Match Official deleted and portal access removed."); await loadManagement(); }
    setBusy(false);
  }

  async function setAssignment(fixture: MatchFixture, role: OfficialRole) {
    const slotKey = `${fixture.id}:${role}`;
    const current = assignmentBySlot.get(slotKey);
    const selectedUserId = slotSelections[slotKey] ?? current?.official_user_id ?? "";
    if (!selectedUserId && !current) return;
    setBusyKey(slotKey); setError(""); setNotice("");
    const { error: assignmentError } = await supabase.rpc("set_match_official_assignment", {
      requested_fixture_id: fixture.id,
      requested_assignment_role: role,
      requested_official_user_id: selectedUserId || null,
      requested_reason: completedReasons[fixture.id]?.trim() || null,
    });
    if (assignmentError) setError(assignmentError.message);
    else { setNotice(selectedUserId ? `${roleLabel(role)} appointment saved.` : `${roleLabel(role)} appointment removed.`); setSlotSelections((state) => { const next = { ...state }; delete next[slotKey]; return next; }); await loadManagement(); }
    setBusyKey("");
  }

  function profileOptions(role: OfficialRole, fixtureId: string) {
    const assignedToOtherRole = new Set(assignments.filter((row) => row.fixture_id === fixtureId && row.assignment_role !== role).map((row) => row.official_user_id));
    return officials.filter((person) => person.is_active && person.official_role === role && !assignedToOtherRole.has(person.user_id));
  }

  return <section className="official-admin-panel" aria-labelledby="official-admin-title">
    <div className="official-admin-heading"><div><p className="official-kicker">SUPER ADMINISTRATION</p><h2 id="official-admin-title">Match Officials</h2><p>Manage authorized official accounts, fixture appointments and match-report oversight.</p></div><button type="button" className="official-refresh-button" onClick={() => void loadManagement()} disabled={loading}><ChevronDown size={15} />{loading ? "Refreshing…" : "Refresh"}</button></div>
    {error && <p className="official-message error" role="alert">{error}</p>}{notice && <p className="official-message success" role="status">{notice}</p>}
    <div className="official-admin-stats"><article><span>Registered officials</span><strong>{officials.length}</strong></article><article><span>Active</span><strong>{officials.filter((person) => person.is_active).length}</strong></article><article><span>Appointments</span><strong>{assignments.length}</strong></article><article><span>Submitted reports</span><strong>{reports.filter((report) => report.report_status !== "live").length}</strong></article></div>
    {canManageProfiles && <section className="official-invite-card"><div className="official-section-title"><div><p className="official-kicker">NEW OFFICIAL</p><h3>Register and send a secure invitation</h3></div><UserRoundPlus size={20} /></div><p>The official creates their own password through the Supabase invitation flow. No account is created until this form is submitted with real details.</p>
      <form className="official-invite-form" onSubmit={inviteOfficial}>
        <label>Full name<input autoComplete="name" required minLength={2} maxLength={120} value={invite.full_name} onChange={(event) => setInvite({ ...invite, full_name: event.target.value })} /></label>
        <label>Email address<input type="email" required autoComplete="email" value={invite.email} onChange={(event) => setInvite({ ...invite, email: event.target.value })} /></label>
        <label>Phone number<input type="tel" autoComplete="tel" maxLength={40} value={invite.phone} onChange={(event) => setInvite({ ...invite, phone: event.target.value })} /></label>
        <label>Official designation<select value={invite.official_role} onChange={(event) => setInvite({ ...invite, official_role: event.target.value as OfficialRole })}>{officialRoles.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label>
        <label>License / identification number<input maxLength={120} value={invite.license_number} onChange={(event) => setInvite({ ...invite, license_number: event.target.value })} /></label>
        <button type="submit" className="official-primary-button" disabled={busy}><Mail size={16} />{busy ? "Sending invitation…" : "Create official and invite"}</button>
      </form>
    </section>}
    <section className="official-admin-list"><div className="official-section-title"><div><p className="official-kicker">PRIVATE ROSTER</p><h3>Official profiles</h3></div><span>{officials.length} records</span></div>{loading ? <p className="official-muted">Loading official records…</p> : officials.length === 0 ? <div className="official-empty-inline"><p>No Match Official accounts have been created.</p><span>When real officials are invited, their private profiles and current assignment counts will appear here.</span></div> : officials.map((profile) => editUserId === profile.user_id && editForm ? <form key={profile.user_id} className="official-profile-edit" onSubmit={saveProfile}>
      <div className="official-profile-edit-heading"><strong>Edit official profile</strong><button type="button" aria-label="Cancel editing" onClick={() => { setEditUserId(""); setEditForm(null); }}><X size={16} /></button></div>
      <div className="official-invite-form"><label>Full name<input required minLength={2} maxLength={120} value={editForm.full_name} onChange={(event) => setEditForm({ ...editForm, full_name: event.target.value })} /></label><label>Phone<input type="tel" maxLength={40} value={editForm.phone} onChange={(event) => setEditForm({ ...editForm, phone: event.target.value })} /></label><label>Designation<select value={editForm.official_role} onChange={(event) => setEditForm({ ...editForm, official_role: event.target.value as OfficialRole })}>{officialRoles.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}</select></label><label>License / identification<input maxLength={120} value={editForm.license_number} onChange={(event) => setEditForm({ ...editForm, license_number: event.target.value })} /></label><label className="official-check-label"><input type="checkbox" checked={editForm.is_active} onChange={(event) => setEditForm({ ...editForm, is_active: event.target.checked })} />Active access</label><div className="official-edit-actions"><button className="official-primary-button" disabled={busy}><Check size={15} /> Save changes</button><button className="official-secondary-button" type="button" onClick={() => { setEditUserId(""); setEditForm(null); }}>Cancel</button></div></div>
    </form> : <article className="official-admin-profile" key={profile.user_id}><div className="official-admin-avatar"><UserRound size={18} /></div><div className="official-admin-profile-main"><div className="official-admin-profile-name"><strong>{profile.full_name}</strong><span className={`official-status-pill ${profile.is_active ? "active" : "inactive"}`}>{profile.is_active ? "Active" : "Inactive"}</span></div>{canManageProfiles && <p>{profile.email}</p>}<div className="official-profile-details"><span>{roleLabel(profile.official_role)}</span>{!canManageProfiles && <span>{profile.is_active ? "Active" : "Inactive"}</span>}{canManageProfiles && profile.phone && <span>{profile.phone}</span>}{canManageProfiles && profile.license_number && <span>License: {profile.license_number}</span>}</div><small>{assignedCountByOfficial.get(profile.user_id) ?? 0} assigned matches · {reportCountByOfficial.get(profile.user_id) ?? 0} submitted reports</small></div>{canManageProfiles && <div className="official-admin-profile-actions"><button type="button" title="Edit profile" aria-label={`Edit ${profile.full_name}`} onClick={() => beginEdit(profile)}><Edit3 size={15} /></button><button type="button" title={profile.is_active ? "Deactivate official" : "Activate official"} aria-label={`${profile.is_active ? "Deactivate" : "Activate"} ${profile.full_name}`} disabled={busy} onClick={() => void toggleStatus(profile)}><ShieldCheck size={15} /></button><button type="button" title="Send password reset email" aria-label={`Send password reset to ${profile.full_name}`} disabled={busy} onClick={() => void sendReset(profile)}><Mail size={15} /></button><button type="button" className="danger" title="Delete official" aria-label={`Delete ${profile.full_name}`} disabled={busy} onClick={() => void deleteOfficial(profile)}><Trash2 size={15} /></button></div>}</article>)}</section>
    <section className="official-admin-list"><div className="official-section-title"><div><p className="official-kicker">APPOINTMENTS</p><h3>Assign officials to matches</h3></div><span>{fixtures.length} fixtures in authorized scope</span></div>{fixtures.length === 0 ? <div className="official-empty-inline"><p>No fixtures are available for assignment.</p><span>Create and publish real fixtures with exact kickoff and end times before assigning match officials. No sample match is displayed.</span></div> : fixtures.map((fixture) => <article className="official-appointment-card" key={fixture.id}><div className="official-appointment-head"><div><strong>{fixtureTitle(fixture)}</strong><small>{fixtureSubtitle(fixture)} · {formatKickoff(fixture.kickoff_at)}{fixture.venue ? ` · ${fixture.venue}` : ""}</small></div><span className={`official-status-pill ${fixture.match_status}`}>{statusLabel(fixture.match_status)}</span></div>{(!fixture.kickoff_at || !fixture.scheduled_end_at) && <p className="official-role-notice"><CalendarClock size={15} />A precise kickoff and scheduled end time are required to prevent overlapping appointments.</p>}{fixture.match_status === "completed" && <label className="official-reason-field">Reason for a post-match appointment<input maxLength={500} placeholder="Required and audited for Super Administrator override" value={completedReasons[fixture.id] ?? ""} onChange={(event) => setCompletedReasons({ ...completedReasons, [fixture.id]: event.target.value })} /></label>}
      <div className="official-assignment-slots">{assignmentRoles.map((role) => { const key = `${fixture.id}:${role.value}`; const assigned = assignmentBySlot.get(key); const official = officials.find((person) => person.user_id === assigned?.official_user_id); const selected = slotSelections[key] ?? assigned?.official_user_id ?? ""; const options = profileOptions(role.value, fixture.id); return <div className="official-assignment-slot" key={role.value}><label>{role.label}<select value={selected} onChange={(event) => setSlotSelections({ ...slotSelections, [key]: event.target.value })}><option value="">{assigned ? "Unassign current official" : "Select active official"}</option>{assigned && official && !official.is_active && <option value={official.user_id}>{official.full_name} · Inactive</option>}{options.map((person) => <option value={person.user_id} key={person.user_id}>{person.full_name}</option>)}</select></label><span className={assigned ? `official-slot-status ${official?.is_active ? "assigned" : "inactive"}` : "official-slot-status empty"}>{assigned ? (official ? `${official.full_name}${official.is_active ? " · Assigned" : " · Inactive"}` : "Assigned profile unavailable") : "Unassigned"}</span><button type="button" className="official-slot-save" disabled={busyKey === key || (selected === (assigned?.official_user_id ?? "") && !(!selected && assigned)) || (Boolean(selected) && (!fixture.kickoff_at || !fixture.scheduled_end_at))} onClick={() => void setAssignment(fixture, role.value)}>{busyKey === key ? "Saving…" : selected ? "Save" : assigned ? "Remove" : <Plus size={14} />}</button></div>; })}</div></article>)}</section>
    {!canManageProfiles && <p className="official-scope-footnote">Profile creation and account activation are reserved to the Super Administrator. Your assignments and read access remain limited to the delegated edition.</p>}
  </section>;
}
