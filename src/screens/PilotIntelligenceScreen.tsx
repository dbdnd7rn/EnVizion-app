import React, { useState } from "react";
import { Text, View } from "react-native";
import {
  AdminButton, AdminGroup, AdminLoad, AdminNote, AdminPage, AdminRow, T, plural, useAdminData, words,
} from "../components/AdminCalm";
import { loadPilotCohortProgress } from "../pilot";
import { loadPilotIntelligence, pilotFunnelRate, pilotOutcomeReportHtml, type PilotIntelligence } from "../pilotIntelligence";
import { printHtmlResource } from "../printing";
import { artworkBackdrop } from "../themeColors";
import { C } from "../ui";

const funnelLabels: Array<[keyof PilotIntelligence["funnel"], string]> = [
  ["enrolled", "Invited"],
  ["accountConfirmed", "Accepted"],
  ["firstSignIn", "Signed in"],
  ["documentsComplete", "Accepted documents"],
  ["roleReady", "Has a care role"],
  ["activeLaunchReady", "In the pilot"],
  ["passedValidation", "Passed checks"],
  ["completed", "Finished"],
];

const platformName = { ios: "iPhone", android: "Android", web: "Web" };

/** Results: the whole journey in one picture, then the details on request. */
export function PilotIntelligenceScreen() {
  const [open, setOpen] = useState<string | null>(null);
  const { data: loaded, loading, failed, message, setMessage, refresh } = useAdminData(async () => {
    const [data, cohorts] = await Promise.all([loadPilotIntelligence(), loadPilotCohortProgress()]);
    return { data, cohorts };
  });
  if (!loaded) return <AdminPage title="Results"><AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /></AdminPage>;
  const { data, cohorts } = loaded;
  const { outcomes, contentReadiness, funnel } = data;
  const toggle = (key: string) => ({ open: open === key, onPress: () => setOpen(open === key ? null : key) });

  async function exportReport() {
    try {
      await printHtmlResource("EnVizion Life Pilot Outcome Report", pilotOutcomeReportHtml(data));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The report could not be opened.");
    }
  }

  return (
    <AdminPage title="Results" message={message} onDismiss={() => setMessage("")}
      body={`${plural(funnel.completed, "person", "people")} finished out of ${funnel.enrolled} invited.`}>
      <View style={{ gap: 13 }}>
        {funnelLabels.map(([key, label]) => {
          const value = funnel[key];
          const rate = Math.min(100, pilotFunnelRate(value, funnel.enrolled));
          return (
            <View key={key} accessible accessibilityLabel={`${label}: ${value}, ${rate}% of invited`} style={{ gap: 6 }}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={[T.body(), { color: C.ink }]}>{label}</Text>
                <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, lineHeight: 22, color: C.ink }}>{value}</Text>
              </View>
              <View style={{ height: 10, borderRadius: 5, backgroundColor: artworkBackdrop("#F1E7F7", "#3A2F49") }}>
                <View style={{ width: `${rate}%`, height: 10, borderRadius: 5, backgroundColor: artworkBackdrop("#8D43B6", "#B98BDC") }} />
              </View>
            </View>
          );
        })}
      </View>

      <AdminGroup title="Details">
        <AdminRow title="Groups" detail="Progress in each pilot group" {...toggle("groups")}>
          {!cohorts.length && <AdminNote>No groups yet.</AdminNote>}
          {cohorts.map((cohort) => (
            <View key={cohort.cohort}>
              <Text style={T.row()}>{cohort.cohort}</Text>
              <AdminNote>{cohort.active} of {cohort.total} active, {cohort.completed} finished, {cohort.stalled ? `${cohort.stalled} stuck` : "nobody stuck"}.</AdminNote>
            </View>
          ))}
        </AdminRow>
        <AdminRow title="Active, paused and left" {...toggle("outcomes")}>
          <AdminNote>{outcomes.active} active, {outcomes.paused} paused, {outcomes.completed} finished, {outcomes.withdrawn} left early.</AdminNote>
        </AdminRow>
        <AdminRow title="Phones and browsers" detail="How the app did on each device" {...toggle("devices")}>
          {!data.deviceMatrix.length && <AdminNote>No device checks yet.</AdminNote>}
          {data.deviceMatrix.map((item) => (
            <View key={item.platform + item.deviceClass}>
              <Text style={T.row()}>{platformName[item.platform]} {item.deviceClass}, {item.passRate}% passed</Text>
              <AdminNote>{item.passed} passed, {item.failed} failed, {item.blocked} blocked, {item.inProgress} still running.</AdminNote>
            </View>
          ))}
        </AdminRow>
        <AdminRow title="Feedback trends" {...toggle("feedback")}>
          {!data.feedbackTrends.length && <AdminNote>No feedback yet.</AdminNote>}
          {data.feedbackTrends.map((item) => (
            <View key={item.category}>
              <Text style={T.row()}>{words(item.category)}, {item.total}</Text>
              <AdminNote>{item.open} open, {item.closed} closed, {item.last30Days} in the last 30 days.</AdminNote>
            </View>
          ))}
        </AdminRow>
        <AdminRow title="Launch waves" {...toggle("waves")}>
          {!data.waveComparisons.length && <AdminNote>No launch waves yet.</AdminNote>}
          {data.waveComparisons.map((wave) => (
            <View key={wave.id}>
              <Text style={T.row()}>{wave.name}, {wave.runPassRate}% passed</Text>
              <AdminNote>
                {wave.cohort}, {words(wave.status).toLowerCase()}. {plural(wave.testerCount, "tester")}, {wave.passedRuns} of {wave.runs} checks passed ({wave.failedRuns} failed, {wave.blockedRuns} blocked), {wave.passedDrills} of {wave.drills} recovery drills passed.
                {" "}Roles: {wave.rolesCovered.join(", ") || "none"}. Devices: {wave.platformsCovered.join(", ") || "none"}. Sign-off: {wave.signoffStatus ?? "not yet"}.
              </AdminNote>
            </View>
          ))}
        </AdminRow>
        <AdminRow title="Learning guides" {...toggle("guides")}>
          <AdminNote>{contentReadiness.published} published, {contentReadiness.draft} in draft, {contentReadiness.retired} retired, {contentReadiness.total} in total.</AdminNote>
        </AdminRow>
        <AdminRow title="Still to do before launch" note={data.launchGaps.length ? String(data.launchGaps.length) : "None"} tone={data.launchGaps.length ? "warn" : "good"} {...toggle("gaps")}>
          {data.launchGaps.length ? data.launchGaps.map((gap) => <AdminNote key={gap}>{gap}</AdminNote>) : <AdminNote>Nothing is left on the list.</AdminNote>}
        </AdminRow>
      </AdminGroup>

      <AdminButton title="Print or save report" quiet onPress={() => void exportReport()} />
      <AdminNote>Updated {new Date(data.generatedAt).toLocaleString()}. No medical details are included.</AdminNote>
    </AdminPage>
  );
}
