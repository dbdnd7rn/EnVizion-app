import React, { useState } from "react";
import {
  AdminButton, AdminChoices, AdminConfirm, AdminField, AdminGroup, AdminLink, AdminLoad, AdminNote, AdminPage, AdminRow, useAdminData,
} from "../components/AdminCalm";
import { inviteStaffMember, loadManagedStaff, updateManagedStaff, type ManagedStaffMember, type StaffRole } from "../staff";
import { useNav } from "./MainScreens";

const roles: Array<{ key: StaffRole; label: string; can: string }> = [
  { key: "support", label: "Support", can: "Answers caregiver messages." },
  { key: "advocate", label: "Advocate", can: "Answers messages, arranges coaching and writes guides." },
  { key: "admin", label: "Admin", can: "Can do everything, including managing staff." },
];
const roleOf = (key: StaffRole) => roles.find((role) => role.key === key) ?? roles[0];

function RolePicker({ value, onChange, disabled }: { value: StaffRole; onChange: (role: StaffRole) => void; disabled?: boolean }) {
  return (
    <>
      <AdminChoices label="Role" options={roles} isOn={(key) => key === value} onPress={onChange} disabled={disabled} />
      <AdminNote>{roleOf(value).can}</AdminNote>
    </>
  );
}

/** The staff half of the People tab. Each person opens in place. */
export function StaffList({ search, onMessage }: { search: string; onMessage: (message: string) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const [confirmAccess, setConfirmAccess] = useState<string | null>(null);
  const [nextRole, setNextRole] = useState<StaffRole | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data: staff, loading, failed, refresh } = useAdminData(loadManagedStaff);

  async function changeStaff(item: ManagedStaffMember, next: { role?: StaffRole; active?: boolean }, done: string) {
    setBusyId(item.userId);
    onMessage("");
    try {
      await updateManagedStaff({ userId: item.userId, role: next.role ?? item.role, active: next.active ?? item.active });
      setNextRole(null);
      setConfirmAccess(null);
      await refresh();
      onMessage(done);
    } catch (error) {
      onMessage(error instanceof Error ? error.message : "We could not update staff access.");
    } finally {
      setBusyId(null);
    }
  }

  if (!staff) return <AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} />;
  const query = search.trim().toLowerCase();
  const found = staff.filter((item) => !query || [item.displayName, item.email, item.role].some((value) => value.toLowerCase().includes(query)));
  if (!found.length) return <AdminNote>{query ? "Nobody matches that search." : "No staff yet."}</AdminNote>;

  return (
    <AdminGroup>
      {found.map((item) => {
        const role = nextRole ?? item.role;
        return (
          <AdminRow key={item.userId} person={item.displayName} title={item.isCurrentUser ? `${item.displayName} (you)` : item.displayName}
            detail={item.email || "No email"} lines={1} note={item.active ? roleOf(item.role).label : "Access off"} tone={item.active ? "plain" : "bad"}
            open={open === item.userId} onPress={() => { setNextRole(null); setConfirmAccess(null); setOpen(open === item.userId ? null : item.userId); }}>
            {item.isCurrentUser ? <AdminNote>You cannot change your own access. Another admin can.</AdminNote> : (
              <>
                <RolePicker value={role} onChange={setNextRole} disabled={busyId !== null || !item.active} />
                {role !== item.role && (
                  <AdminButton title={busyId === item.userId ? "Saving…" : `Make ${item.displayName.split(" ")[0]} ${roleOf(role).label}`} disabled={busyId !== null}
                    onPress={() => void changeStaff(item, { role }, "Role changed.")} />
                )}
                {confirmAccess === item.userId ? (
                  <AdminConfirm danger={item.active} disabled={busyId !== null} confirm={item.active ? "Turn off" : "Turn on"}
                    question={item.active ? `Turn off ${item.displayName}’s staff access?` : `Turn ${item.displayName}’s staff access back on?`}
                    onCancel={() => setConfirmAccess(null)}
                    onConfirm={() => void changeStaff(item, { active: !item.active }, item.active ? "Access turned off." : "Access turned on.")} />
                ) : (
                  <AdminLink title={item.active ? "Turn off access" : "Turn access back on"} danger={item.active} disabled={busyId !== null}
                    onPress={() => setConfirmAccess(item.userId)} />
                )}
              </>
            )}
          </AdminRow>
        );
      })}
    </AdminGroup>
  );
}

export function StaffInviteScreen() {
  const n = useNav();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<StaffRole>("support");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState("");

  async function invite() {
    setBusy(true);
    setMessage("");
    try {
      const result = await inviteStaffMember({ displayName: name.trim(), email: email.trim(), role });
      setSent(result.invited ? `We emailed an invitation to ${email.trim()}.` : `${name.trim()} already had an account. Staff access is on.`);
      setName("");
      setEmail("");
      setRole("support");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not invite this person.");
    } finally {
      setBusy(false);
    }
  }

  if (sent) return (
    <AdminPage title="Invitation sent." body={sent}>
      <AdminButton title="Back to people" onPress={() => n.goBack()} />
      <AdminLink title="Invite someone else" onPress={() => setSent("")} />
    </AdminPage>
  );
  return (
    <AdminPage title="Invite staff" message={message} onDismiss={() => setMessage("")}>
      <AdminField label="Name" value={name} onChange={setName} />
      <AdminField label="Email" value={email} onChange={setEmail} email />
      <RolePicker value={role} onChange={setRole} disabled={busy} />
      <AdminButton title={busy ? "Sending…" : "Send invitation"} disabled={busy || !name.trim() || !email.trim()} onPress={() => void invite()} />
    </AdminPage>
  );
}
