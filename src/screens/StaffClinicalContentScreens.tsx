import React, { useCallback, useEffect, useState } from "react";
import { useFocusEffect, usePreventRemove } from "@react-navigation/native";
import { Alert, Platform, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  AdminButton, AdminChoices, AdminConfirm, AdminField, AdminGroup, AdminLink, AdminLoad, AdminNote, AdminPage, AdminRow, AdminSearch,
  T, useAdminData, words, type Tone,
} from "../components/AdminCalm";
import type { RootStack } from "../navigation";
import {
  approveClinicalContent, loadClinicalContentItem, loadClinicalContentVersions, loadManagedClinicalContent, publishClinicalContent,
  returnClinicalContentToDraft, saveClinicalContent, submitClinicalContentForReview,
  type ClinicalContentRecord, type ClinicalContentVersion, type ClinicalSection, type ClinicalStatus,
} from "../clinicalContent";
import type { StaffRole } from "../staff";
import { supabase } from "../supabase";
import { artworkBackdrop } from "../themeColors";
import { readLessonDraft } from "../assistant/lessonImport";
import { titleFor } from "../assistant/tutorTopics";
import { useNav } from "./MainScreens";

const statusWords: Record<ClinicalStatus, { label: string; tone: Tone }> = {
  draft: { label: "Draft", tone: "plain" },
  clinical_review: { label: "In review", tone: "warn" },
  approved: { label: "Approved", tone: "good" },
  published: { label: "Published", tone: "good" },
};
type ContentFilter = "all" | ClinicalStatus;

/** Guides: search, one filter, one list. */
export function StaffClinicalContentScreen({ route }: { route?: { params?: { filter?: ContentFilter } } }) {
  const n = useNav();
  const asked = route?.params?.filter;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ContentFilter>(asked ?? "all");
  useEffect(() => { if (asked) setFilter(asked); }, [asked, route?.params]);
  // Reloads on every return from the editor, including after publishing.
  const { data, loading, failed, refresh } = useAdminData(loadManagedClinicalContent);
  const role = data?.role;
  const items: ClinicalContentRecord[] = data?.items ?? [];

  // Row-level security still decides which changes reach this role.
  useFocusEffect(useCallback(() => {
    if (!role) return;
    let active = true;
    let queued: ReturnType<typeof setTimeout> | undefined;
    const queueRefresh = () => {
      if (queued) clearTimeout(queued);
      queued = setTimeout(() => { if (active) void refresh(); }, 500);
    };
    const channel = supabase.channel("staff-clinical-content-updates")
      .on("postgres_changes", { event: "*", schema: "public", table: "clinical_content" }, queueRefresh)
      .subscribe();
    return () => {
      active = false;
      if (queued) clearTimeout(queued);
      void supabase.removeChannel(channel);
    };
  }, [role, refresh]));

  const counts = {
    draft: items.filter((item) => item.status === "draft").length,
    clinical_review: items.filter((item) => item.status === "clinical_review").length,
    approved: items.filter((item) => item.status === "approved").length,
    published: items.filter((item) => item.status === "published").length,
  };
  const query = search.trim().toLocaleLowerCase();
  const visible = items
    .filter((item) => filter === "all" || item.status === filter)
    .filter((item) => !query || [item.title, item.category, item.description].some((value) => value.toLocaleLowerCase().includes(query)))
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return (
    <AdminPage back={false} title="Guides">
      {!data ? <AdminLoad loading={loading} failed={failed} onRetry={() => void refresh()} /> : (
        <>
          <AdminSearch value={search} onChange={setSearch} placeholder="Find a guide" />
          <AdminChoices label="Show" isOn={(key) => key === filter} onPress={setFilter} options={[
            { key: "all", label: "All" },
            { key: "clinical_review", label: `In review ${counts.clinical_review}` },
            { key: "approved", label: `Approved ${counts.approved}` },
            { key: "draft", label: `Drafts ${counts.draft}` },
            { key: "published", label: `Published ${counts.published}` },
          ]} />
          {visible.length ? (
            <AdminGroup>
              {visible.map((item) => (
                <AdminRow key={item.uuid} title={item.title} detail={item.category} lines={1}
                  note={statusWords[item.status].label} tone={statusWords[item.status].tone}
                  onPress={() => n.navigate("ClinicalContentEditor", { contentId: item.uuid })} />
              ))}
            </AdminGroup>
          ) : <AdminNote>{query || filter !== "all" ? "No guides match." : "No guides yet."}</AdminNote>}
        </>
      )}
    </AdminPage>
  );
}

/** One design across every governed guide: read it, change it, then one next step. */
type EditorWorkflowAction = "publish" | "return_draft" | null;

function editableSnapshot(record: ClinicalContentRecord) {
  return JSON.stringify({
    title: record.title,
    category: record.category,
    description: record.description,
    readTime: record.readTime,
    url: record.url ?? "",
    reviewNotes: record.reviewNotes,
    sections: record.sections,
  });
}

export function ClinicalContentEditorScreen({
  route,
  navigation,
}: NativeStackScreenProps<RootStack, "ClinicalContentEditor">) {
  const [item, setItem] = useState<ClinicalContentRecord | null>(null);
  const [savedItem, setSavedItem] = useState<ClinicalContentRecord | null>(null);
  const [versions, setVersions] = useState<ClinicalContentVersion[]>([]);
  const [role, setRole] = useState<StaffRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [paste, setPaste] = useState<string | null>(null);
  const [pasteError, setPasteError] = useState("");
  const [expandedSections, setExpandedSections] = useState<Record<number, boolean>>({});
  const [pendingRemove, setPendingRemove] = useState<number | null>(null);
  const [pendingWorkflow, setPendingWorkflow] = useState<EditorWorkflowAction>(null);
  const [allowLeave, setAllowLeave] = useState(false);
  const dirty = Boolean(item && savedItem && editableSnapshot(item) !== editableSnapshot(savedItem));

  const refresh = useCallback(async () => {
    setLoading(true);
    setMessage("");
    try {
      const [managed, current, history] = await Promise.all([
        loadManagedClinicalContent(),
        loadClinicalContentItem(route.params.contentId),
        loadClinicalContentVersions(route.params.contentId),
      ]);
      setRole(managed.role);
      setItem(current);
      setPaste(null);
      setPasteError("");
      setSavedItem(current);
      setVersions(history);
      setExpandedSections({});
      setPendingWorkflow(null);
      setPendingRemove(null);
      setAllowLeave(false);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not load this content.",
      );
    } finally {
      setLoading(false);
    }
  }, [route.params.contentId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  // React Navigation guards the native Back button and all stack navigation.
  usePreventRemove(dirty && !busy && !allowLeave, ({ data }) => {
    const leave = () => {
      setAllowLeave(true);
      // Allow React to commit the state before replaying the requested navigation.
      setTimeout(() => navigation.dispatch(data.action), 0);
    };
    if (Platform.OS === "web" && typeof window !== "undefined") {
      if (window.confirm("Discard your unsaved changes and leave this guide?")) leave();
    } else {
      Alert.alert(
        "Unsaved changes",
        "Your edits have not been saved. Discard them and leave this guide?",
        [
          { text: "Keep editing", style: "cancel" },
          { text: "Discard and leave", style: "destructive", onPress: leave },
        ],
      );
    }
  });

  useEffect(() => {
    if (Platform.OS !== "web" || !dirty) return;
    const onUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onUnload);
    return () => window.removeEventListener("beforeunload", onUnload);
  }, [dirty]);

  const canEdit = Boolean(item && item.status !== "published");
  const fieldEditable = canEdit && !busy;

  function setField<K extends keyof ClinicalContentRecord>(
    key: K, value: ClinicalContentRecord[K],
  ) {
    if (!fieldEditable) return;
    setItem((current) => current ? { ...current, [key]: value } : current);
  }

  function updateSection(index: number, patch: Partial<ClinicalSection>) {
    if (!fieldEditable) return;
    setItem((current) => {
      if (!current) return current;
      return {
        ...current,
        sections: current.sections.map((section, i) =>
          i === index ? { ...section, ...patch } : section,
        ),
      };
    });
  }

  async function run(action: () => Promise<ClinicalContentRecord>, success: string) {
    if (busy) return;
    setBusy(true);
    setPendingWorkflow(null);
    setMessage("");
    try {
      const updated = await action();
      setItem(updated);
      setSavedItem(updated);
      setAllowLeave(false);
      setMessage(success);
      try {
        setVersions(await loadClinicalContentVersions(updated.uuid));
      } catch {
        setMessage(success + " Version history could not be refreshed.");
      }
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "The content update failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!item) return (
    <AdminPage><AdminLoad loading={loading} failed={loading ? "" : message || "This guide could not be opened."} onRetry={() => void refresh()} /></AdminPage>
  );

  const stageList: { label: string; key: ClinicalStatus }[] = [
    { label: "Draft", key: "draft" },
    { label: "Review", key: "clinical_review" },
    { label: "Approved", key: "approved" },
    { label: "Published", key: "published" },
  ];
  const stageIndex = Math.max(0, stageList.findIndex((stage) => stage.key === item.status));
  const haveUnsaved = dirty;
  const isValidForSave = item.title.trim().length > 0 && item.category.trim().length > 0;
  const statusDescription = item.status === "published"
    ? "Caregivers can see this guide."
    : item.status === "approved"
      ? "Approved. An administrator can publish it."
      : item.status === "clinical_review"
        ? "Waiting for clinical review."
        : "Only staff can see this draft.";
  const workflowBlocked = busy || haveUnsaved;

  const toggleSection = (index: number) => setExpandedSections((current) => ({ ...current, [index]: !current[index] }));

  return (
    <AdminPage title={item.title} body={statusDescription} message={message} onDismiss={() => setMessage("")}
      footer={haveUnsaved ? (
        <View style={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16, alignItems: "center", borderTopWidth: 1, borderTopColor: artworkBackdrop("#EDE5F1", "#43354F") }}>
          <View style={{ width: "100%", maxWidth: 600, gap: 6 }}>
            {!isValidForSave && <AdminNote>Add a title and a category first.</AdminNote>}
            <AdminButton title={busy ? "Saving…" : "Save changes"} disabled={busy || !isValidForSave}
              onPress={() => void run(() => saveClinicalContent(item), "Saved.")} />
          </View>
        </View>
      ) : undefined}>
      <View accessible accessibilityLabel={`Step ${stageIndex + 1} of 4: ${stageList[stageIndex].label}`} style={{ flexDirection: "row", gap: 6 }}>
        {stageList.map((stage, index) => (
          <View key={stage.key} style={{ flex: 1, gap: 6 }}>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: index <= stageIndex ? artworkBackdrop("#8D43B6", "#B98BDC") : artworkBackdrop("#EDE3F3", "#3F334E") }} />
            <Text numberOfLines={1} style={[T.small(), { fontSize: 12.5 }]}>{stage.label}</Text>
          </View>
        ))}
      </View>

      {!haveUnsaved && !pendingWorkflow && (
        <View style={{ gap: 2 }}>
          {item.status === "draft" && <AdminButton title="Send for review" disabled={workflowBlocked}
            onPress={() => void run(() => submitClinicalContentForReview(item.uuid), "Sent for clinical review.")} />}
          {item.status === "clinical_review" && role === "admin" && <AdminButton title="Approve" disabled={workflowBlocked}
            onPress={() => void run(() => approveClinicalContent(item.uuid, item.reviewNotes), "Approved.")} />}
          {item.status === "approved" && role === "admin" && <AdminButton title="Publish" disabled={workflowBlocked} onPress={() => setPendingWorkflow("publish")} />}
          {item.status !== "draft" && <AdminLink title="Move back to draft" disabled={workflowBlocked} onPress={() => setPendingWorkflow("return_draft")} />}
        </View>
      )}
      {pendingWorkflow && !haveUnsaved && (
        <AdminConfirm disabled={workflowBlocked} onCancel={() => setPendingWorkflow(null)}
          question={pendingWorkflow === "publish" ? "Publish this guide? Caregivers will see it."
            : item.status === "published" ? "Move back to draft? Caregivers will no longer see this guide." : "Move this guide back to draft?"}
          confirm={pendingWorkflow === "publish" ? "Publish" : "Move back"}
          onConfirm={() => void run(
            () => pendingWorkflow === "publish" ? publishClinicalContent(item.uuid) : returnClinicalContentToDraft(item.uuid),
            pendingWorkflow === "publish" ? "Published." : "Moved back to draft.",
          )} />
      )}

      <AdminGroup title="Guide sections">
        {item.sections.map((section, index) => {
          const open = Boolean(expandedSections[index]);
          return (
            <AdminRow key={index} title={section.title.trim() || `Section ${index + 1}`} detail={open ? undefined : section.body.trim() || "Empty"} lines={1}
              open={open} onPress={() => toggleSection(index)}>
              {canEdit ? (
                <>
                  <AdminField label="Heading" value={section.title} onChange={(value) => updateSection(index, { title: value })} editable={fieldEditable} />
                  <AdminField label="Text" value={section.body} onChange={(value) => updateSection(index, { body: value })} multiline editable={fieldEditable} />
                  {item.sections.length > 1 && (pendingRemove === index ? (
                    <AdminConfirm danger disabled={busy} question="Remove this section? It is not final until you save." confirm="Remove" onCancel={() => setPendingRemove(null)}
                      onConfirm={() => {
                        setField("sections", item.sections.filter((_, i) => i !== index));
                        setPendingRemove(null);
                        setExpandedSections({});
                      }} />
                  ) : <AdminLink title="Remove section" danger disabled={busy} onPress={() => setPendingRemove(index)} />)}
                </>
              ) : <Text style={T.body()}>{section.body}</Text>}
            </AdminRow>
          );
        })}
      </AdminGroup>
      {canEdit && <AdminLink title="Add section" icon="add" disabled={busy} onPress={() => {
        setField("sections", [...item.sections, { title: "", body: "" }]);
        setExpandedSections((current) => ({ ...current, [item.sections.length]: true }));
      }} />}

      {item.status === "draft" && titleFor(item.id) && !haveUnsaved && fieldEditable && (paste === null ? (
        <AdminLink title="Import lesson text" onPress={() => setPaste("")} />
      ) : (
        <View style={{ gap: 12 }}>
          <AdminField label="Paste the lesson text" value={paste} multiline
            onChange={(value) => { setPaste(value.slice(0, 60001)); setPasteError(""); }}
            hint="It replaces the sections and source in this draft. Nothing is saved until you check it and save." />
          {!!pasteError && <Text accessibilityRole="alert" style={T.body()}>{pasteError}</Text>}
          <AdminButton title="Use this text" disabled={!paste.trim()} onPress={() => {
            try {
              const changes = readLessonDraft(paste, item);
              setItem({ ...item, ...changes });
              setExpandedSections({ 0: true });
              setPendingRemove(null);
              setPaste(null);
              setPasteError("");
              setSourcesOpen(true);
            } catch (error) {
              setPasteError(error instanceof Error ? error.message : "Check the lesson text.");
            }
          }} />
          <AdminLink title="Cancel" onPress={() => { setPaste(null); setPasteError(""); }} />
        </View>
      ))}

      <AdminGroup title="About this guide">
        <AdminRow title="Guide details" detail={`${item.category}, ${item.readTime}`} open={detailsOpen} onPress={() => setDetailsOpen(!detailsOpen)}>
          <AdminField label="Title" value={item.title} onChange={(value) => setField("title", value)} editable={fieldEditable} />
          <AdminField label="Category" value={item.category} onChange={(value) => setField("category", value)} editable={fieldEditable} />
          <AdminField label="Short description" value={item.description} onChange={(value) => setField("description", value)} multiline editable={fieldEditable} />
          <AdminField label="Reading time" value={item.readTime} onChange={(value) => setField("readTime", value)} editable={fieldEditable} hint="For example, 3 min read" />
        </AdminRow>
        <AdminRow title="Source and review notes" detail={item.url ? undefined : "No source added"} open={sourcesOpen} onPress={() => setSourcesOpen(!sourcesOpen)}>
          <AdminField label="Source link" value={item.url ?? ""} onChange={(value) => setField("url", value)} url editable={fieldEditable} />
          <AdminField label="Review notes" value={item.reviewNotes} onChange={(value) => setField("reviewNotes", value)} multiline editable={fieldEditable} />
        </AdminRow>
        <AdminRow title="Version history" detail={`Version ${item.version}`} open={historyOpen} onPress={() => setHistoryOpen(!historyOpen)}>
          {versions.length ? versions.map((version) => (
            <AdminNote key={version.id}>
              Version {version.version}, {new Date(version.createdAt).toLocaleDateString()}: {words(version.action)}{version.snapshot.status ? ` (${statusWords[version.snapshot.status].label})` : ""}
            </AdminNote>
          )) : <AdminNote>No previous versions yet.</AdminNote>}
        </AdminRow>
      </AdminGroup>
      {!canEdit && <AdminNote>Published guides are locked. Move it back to draft to edit.</AdminNote>}
    </AdminPage>
  );
}
