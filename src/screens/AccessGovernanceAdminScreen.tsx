import React, { useMemo, useState } from "react";
import { Platform } from "react-native";
import {
  loadAccessGovernanceDashboard, recordAccessGovernanceReportGeneration,
  type AccessGovernanceDashboard, type AccessGovernanceQueueItem, type AccessReviewBucket,
} from "../accessGovernanceAdmin";
import { buildAccessGovernanceReportHtml } from "../accessGovernanceReportHelpers";
import {
  AdminButton, AdminChoices, AdminGroup, AdminLink, AdminLoad, AdminNote, AdminPage, AdminRow, AdminSearch, plural, useAdminData, type Tone,
} from "../components/AdminCalm";
import { printHtmlResource } from "../printing";

type QueueFilter = "all" | "overdue" | "due" | "upcoming" | "scheduled";

const roleLabel = (role: "caregiver" | "viewer") => (role === "caregiver" ? "Co-Caregiver" : "Family Member");
const buckets: Record<AccessReviewBucket, { filter: QueueFilter; tone: Tone }> = {
  overdue_14: { filter: "overdue", tone: "bad" },
  overdue_7: { filter: "overdue", tone: "warn" },
  due: { filter: "due", tone: "warn" },
  upcoming_7: { filter: "upcoming", tone: "plain" },
  scheduled: { filter: "scheduled", tone: "plain" },
};
function when(item: AccessGovernanceQueueItem) {
  if (item.overdueDays > 0) return `${plural(item.overdueDays, "day")} late`;
  if (item.bucket === "due") return "Due now";
  return new Date(item.dueAt).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
function reminders(item: AccessGovernanceQueueItem) {
  if (item.overdue14NotifiedAt) return "The 14-day reminder has been sent.";
  if (item.overdue7NotifiedAt) return "The 7-day reminder has been sent.";
  return item.advanceNotifiedAt ? "An early reminder has been sent." : "No reminder sent yet.";
}
const decisions = { keep: "Kept access", change_role: "Changed role", revoke: "Removed access" };

function headline({ summary }: AccessGovernanceDashboard) {
  const late = summary.overdue14 + summary.overdue7;
  if (late) return `${plural(late, "review")} ${late === 1 ? "is" : "are"} late.`;
  if (summary.coverageGaps) return `${plural(summary.coverageGaps, "person", "people")} ${summary.coverageGaps === 1 ? "has" : "have"} no review.`;
  if (summary.due) return `${plural(summary.due, "review")} due now.`;
  return "Access is up to date.";
}

/** Read-only: families decide who keeps access. This page only shows who is late. */
export function AccessGovernanceAdminScreen() {
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [recent, setRecent] = useState(false);
  const [exporting, setExporting] = useState(false);
  const { data: dashboard, loading, failed, message, setMessage, refresh } = useAdminData(loadAccessGovernanceDashboard);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...(dashboard?.queue ?? [])]
      .filter((item) => filter === "all" || buckets[item.bucket].filter === filter)
      .filter((item) => !query || [item.careRecipientName, item.primaryAdvocateName, item.memberName, roleLabel(item.role)].join(" ").toLowerCase().includes(query))
      .sort((a, b) => Date.parse(a.dueAt) - Date.parse(b.dueAt));
  }, [dashboard, filter, search]);

  if (!dashboard) return <AdminPage title="Access reviews"><AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /></AdminPage>;

  async function exportReport() {
    if (!dashboard || exporting) return;
    setExporting(true);
    setMessage("");
    try {
      await printHtmlResource("Access Governance Evidence Report", buildAccessGovernanceReportHtml(dashboard));
      await recordAccessGovernanceReportGeneration(dashboard.generatedAt);
      setMessage(Platform.OS === "web" ? "The report opened. Choose Save as PDF to keep a copy." : "The report is ready to share.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "We could not create the report.");
    } finally {
      setExporting(false);
    }
  }

  const { policy } = dashboard;
  return (
    <AdminPage title={headline(dashboard)} message={message} onDismiss={() => setMessage("")}
      body={`Every ${policy.cadenceDays} days, each Primary Advocate confirms who can still see their care profile.`}>
      <AdminGroup title="No review set up">
        {dashboard.coverageGaps.map((item) => (
          <AdminRow key={item.careRecipientId + item.subjectUserId} person={item.memberName} title={item.memberName} dot
            detail={`${roleLabel(item.role)} for ${item.careRecipientName}. Primary Advocate: ${item.primaryAdvocateName}`} />
        ))}
      </AdminGroup>

      {dashboard.queue.length > 6 && <AdminSearch value={search} onChange={setSearch} placeholder="Find a person" />}
      <AdminChoices label="Show" isOn={(key) => key === filter} onPress={setFilter}
        options={[{ key: "all", label: "All" }, { key: "overdue", label: "Late" }, { key: "due", label: "Due now" }, { key: "upcoming", label: "Next 7 days" }]} />
      {visible.length ? (
        <AdminGroup>
          {visible.map((item) => (
            <AdminRow key={item.id} person={item.memberName} title={item.memberName} detail={`${roleLabel(item.role)} for ${item.careRecipientName}`}
              note={when(item)} tone={buckets[item.bucket].tone} open={open === item.id} onPress={() => setOpen(open === item.id ? null : item.id)}>
              <AdminNote>{item.primaryAdvocateName} needs to confirm this by {new Date(item.dueAt).toLocaleDateString()}. {reminders(item)}</AdminNote>
            </AdminRow>
          ))}
        </AdminGroup>
      ) : <AdminNote>No reviews here.</AdminNote>}

      <AdminLink title={recent ? "Hide finished reviews" : `See finished reviews (${dashboard.summary.completed90Days})`} onPress={() => setRecent(!recent)} />
      {recent && (dashboard.recentCompleted.length ? (
        <AdminGroup>
          {dashboard.recentCompleted.slice(0, 20).map((item) => (
            <AdminRow key={item.id} title={item.memberName} note={item.reviewedAt ? new Date(item.reviewedAt).toLocaleDateString() : undefined}
              detail={`${item.decision ? decisions[item.decision] : "Done"}${item.roleAfter && item.decision === "change_role" ? ` to ${roleLabel(item.roleAfter)}` : ""}, by ${item.reviewedByName} for ${item.careRecipientName}`} />
          ))}
        </AdminGroup>
      ) : <AdminNote>None in the last 90 days.</AdminNote>)}

      <AdminButton title={exporting ? "Preparing…" : "Print or save report"} quiet disabled={exporting} onPress={() => void exportReport()} />
      <AdminNote>
        For oversight only. Administrators cannot keep, change or revoke a family’s access here. This page does not expose medications, diagnoses, visit notes, documents or other care details. Making a report is recorded.
      </AdminNote>
    </AdminPage>
  );
}
