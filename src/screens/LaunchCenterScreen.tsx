import React, { useState } from "react";
import { View } from "react-native";
import {
  AdminButton, AdminCheck, AdminChoices, AdminConfirm, AdminField, AdminGroup, AdminLink, AdminLoad, AdminNote, AdminPage, AdminRow, plural, useAdminData, words,
} from "../components/AdminCalm";
import {
  loadLaunchAdminDashboard, saveLaunchWave, signLaunchWave,
  type LaunchGate, type LaunchPlatform, type LaunchRole, type LaunchWave, type LaunchWaveStatus, type RecoveryDrillType,
} from "../launchValidation";
import { useNav } from "./MainScreens";

const platforms: Array<{ key: LaunchPlatform; label: string }> = [
  { key: "ios", label: "iPhone (iOS)" }, { key: "android", label: "Android" }, { key: "web", label: "Web" },
];
const roles: Array<{ key: LaunchRole; label: string }> = [
  { key: "owner", label: "Primary Advocate" }, { key: "caregiver", label: "Co-Caregiver" },
  { key: "patient", label: "Care Recipient" }, { key: "viewer", label: "Family Member" },
];
const drills: Array<{ key: RecoveryDrillType; label: string }> = [
  { key: "network_reconnect", label: "Reconnects after losing internet" }, { key: "session_revocation", label: "Signs out a lost device" },
  { key: "packet_recovery", label: "Recovers a failed care packet" }, { key: "notification_recovery", label: "Recovers a failed notification" },
];
const documents = [["privacy_notice", "Privacy notice"], ["pilot_consent", "Pilot consent"], ["terms_of_use", "Terms of use"]] as const;
const statusWords: Record<LaunchWaveStatus, string> = { draft: "Draft", active: "Running", completed: "Finished", cancelled: "Cancelled" };

type WaveForm = { waveId: string | null; name: string; cohort: string; status: LaunchWaveStatus; requiredPlatforms: LaunchPlatform[]; notes: string };

function waveNote(wave: LaunchWave, gate?: LaunchGate): { note: string; tone: "good" | "warn" | "plain" } {
  if (gate?.signoff?.status === "approved") return { note: "Approved", tone: "good" };
  if (wave.status === "cancelled") return { note: "Cancelled", tone: "plain" };
  if (gate?.signoff?.status === "held") return { note: "On hold", tone: "warn" };
  if (gate?.ready) return { note: "Ready", tone: "good" };
  return { note: gate ? `${gate.blockers.length} to fix` : statusWords[wave.status], tone: gate?.blockers.length ? "warn" : "plain" };
}

/** Launch: is the foundation there, then each wave with its checks and one decision. */
export function LaunchCenterScreen() {
  const n = useNav();
  const [form, setForm] = useState<WaveForm | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState<"approved" | "held" | null>(null);
  const { data: dashboard, loading, failed, message, setMessage, busy, refresh, run } = useAdminData(loadLaunchAdminDashboard);
  if (!dashboard) return <AdminPage title="Launch"><AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /></AdminPage>;
  const { foundation } = dashboard;

  if (form) {
    const cohort = foundation.cohorts.find((item) => item.cohort === form.cohort);
    const cannotRun = !cohort?.activationReady;
    return (
      <AdminPage back={false} title={form.waveId ? "Edit launch wave" : "New launch wave"} message={message} onDismiss={() => setMessage("")}
        body="A wave is one group testing the app before you go live.">
        <AdminField label="Name" value={form.name} onChange={(name) => setForm({ ...form, name })} />
        <AdminGroup title="Pilot group">
          <View style={{ padding: 14 }}>
            <AdminChoices label="Pilot group" isOn={(key) => key === form.cohort} onPress={(value) => setForm({ ...form, cohort: value })}
              options={foundation.cohorts.map((item) => ({ key: item.cohort, label: item.cohort }))} />
          </View>
        </AdminGroup>
        <AdminGroup title="Test on">
          <View style={{ padding: 14 }}>
            <AdminChoices label="Test on" multiple options={platforms} isOn={(key) => form.requiredPlatforms.includes(key)}
              onPress={(key) => setForm({ ...form, requiredPlatforms: form.requiredPlatforms.includes(key) ? form.requiredPlatforms.filter((item) => item !== key) : [...form.requiredPlatforms, key] })} />
          </View>
        </AdminGroup>
        <AdminGroup title="Status">
          <View style={{ padding: 14, gap: 10 }}>
            <AdminChoices label="Status" isOn={(key) => key === form.status} onPress={(status) => setForm({ ...form, status })}
              options={(["draft", "active", "cancelled"] as const).map((key) => ({ key, label: statusWords[key], disabled: key === "active" && cannotRun }))} />
            {cannotRun && <AdminNote>It can run once the documents are live and everyone active has accepted them.</AdminNote>}
          </View>
        </AdminGroup>
        <AdminField label="Notes for testers (optional)" value={form.notes} onChange={(notes) => setForm({ ...form, notes })} multiline />
        <AdminButton title={busy ? "Saving…" : "Save"}
          disabled={busy !== null || !form.name.trim() || !form.cohort.trim() || !form.requiredPlatforms.length || (form.status === "active" && cannotRun)}
          onPress={() => void run("wave", async () => { await saveLaunchWave(form); }, "Launch wave saved.").then((saved) => { if (saved) setForm(null); })} />
        <AdminLink title="Cancel" disabled={busy !== null} onPress={() => setForm(null)} />
      </AdminPage>
    );
  }

  const running = dashboard.waves.filter((wave) => dashboard.gates.some((gate) => gate.waveId === wave.id && gate.ready && gate.signoff?.status !== "approved"));
  const sign = (wave: LaunchWave, status: "approved" | "held") => {
    setConfirming(null);
    void run("signoff", async () => { await signLaunchWave({ waveId: wave.id, status, notes: note }); }, status === "approved" ? "Launch approved." : "Launch is on hold.").then((signed) => { if (signed) setNote(""); });
  };

  return (
    <AdminPage message={message} onDismiss={() => setMessage("")}
      title={!foundation.foundationReady ? "Not ready to launch yet." : running.length ? `${plural(running.length, "wave")} ready for sign-off.` : "Launch"}
      body={foundation.foundationReady ? undefined : "Finish these first."}>
      <AdminGroup>
        <AdminRow title="Before any launch" note={foundation.foundationReady ? "Done" : undefined} tone="good" />
        <View style={{ padding: 16, gap: 13 }}>
          {documents.map(([id, label]) => <AdminCheck key={id} done={foundation.publishedDocumentTypes.includes(id)}>{label + " is live"}</AdminCheck>)}
          <AdminCheck done={foundation.cohorts.some((item) => item.activationReady)}
            detail={foundation.cohorts.some((item) => item.activationReady) ? undefined : foundation.cohorts.flatMap((item) => item.activationBlockers)[0] ?? "Invite real people from the People tab."}>
            A pilot group is ready
          </AdminCheck>
          {!foundation.foundationReady && <AdminLink title="Open documents" onPress={() => n.navigate("ProgramDocuments")} />}
        </View>
      </AdminGroup>

      <AdminGroup title="Launch waves">
        {dashboard.waves.map((wave) => {
          const gate = dashboard.gates.find((item) => item.waveId === wave.id);
          const locked = gate?.signoff?.status === "approved";
          const have = (count?: number) => (count ?? 0) > 0;
          return (
            <AdminRow key={wave.id} title={wave.name} detail={`${wave.cohort}, ${statusWords[wave.status].toLowerCase()}`} {...waveNote(wave, gate)}
              open={open === wave.id} onPress={() => { setConfirming(null); setNote(""); setOpen(open === wave.id ? null : wave.id); }}>
              {gate && (
                <View style={{ gap: 13 }}>
                  <AdminCheck done={gate.participants.active > 0 && gate.participants.consentCurrent >= gate.participants.active}>
                    {`${gate.participants.consentCurrent} of ${gate.participants.active} people accepted the documents`}
                  </AdminCheck>
                  {roles.map((role) => <AdminCheck key={role.key} done={have(gate.acceptance.rolePasses[role.key])}>{`Tested as ${role.label}`}</AdminCheck>)}
                  {platforms.filter((item) => wave.requiredPlatforms.includes(item.key)).map((item) => (
                    <AdminCheck key={item.key} done={have(gate.acceptance.platformPasses[item.key])}>{`Tested on ${item.label}`}</AdminCheck>
                  ))}
                  {drills.map((item) => <AdminCheck key={item.key} done={have(gate.drills.passes[item.key])}>{item.label}</AdminCheck>)}
                </View>
              )}
              {gate && gate.blockers.length > 0 && <AdminNote>Still blocking: {gate.blockers.join("; ")}.</AdminNote>}
              {gate?.signoff && <AdminNote>{words(gate.signoff.status)} on {new Date(gate.signoff.signedAt).toLocaleDateString()}.{gate.signoff.notes ? ` ${gate.signoff.notes}` : ""}</AdminNote>}
              {!locked && gate && (
                <>
                  <AdminField label="Sign-off note (optional)" value={note} onChange={setNote} multiline />
                  {confirming ? (
                    <AdminConfirm disabled={busy !== null} question={confirming === "approved" ? `Approve ${wave.name}? It cannot be edited afterwards.` : `Put ${wave.name} on hold?`}
                      confirm={confirming === "approved" ? "Approve" : "Hold"} onCancel={() => setConfirming(null)} onConfirm={() => sign(wave, confirming)} />
                  ) : (
                    <>
                      <AdminButton title={gate.ready ? "Approve launch" : "Resolve blockers before approval"} disabled={busy !== null || !gate.ready} onPress={() => setConfirming("approved")} />
                      <AdminLink title="Put on hold" disabled={busy !== null} onPress={() => setConfirming("held")} />
                    </>
                  )}
                </>
              )}
              {!locked && <AdminLink title="Edit wave" disabled={busy !== null}
                onPress={() => setForm({ waveId: wave.id, name: wave.name, cohort: wave.cohort, status: wave.status, requiredPlatforms: wave.requiredPlatforms, notes: wave.notes })} />}
            </AdminRow>
          );
        })}
        {!dashboard.waves.length && <AdminRow title="No launch waves yet" />}
      </AdminGroup>
      {foundation.cohorts.length
        ? <AdminButton title="New launch wave" quiet onPress={() => setForm({ waveId: null, name: "", cohort: foundation.cohorts[0].cohort, status: "draft", requiredPlatforms: ["ios", "android", "web"], notes: "" })} />
        : <AdminNote>No real pilot group exists yet. Invite people first, then create a wave for their group.</AdminNote>}
      <AdminNote>Approval is a release decision. It is not a clinical or legal certificate.</AdminNote>
    </AdminPage>
  );
}
