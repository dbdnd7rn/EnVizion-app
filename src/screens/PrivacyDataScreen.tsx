import { themeForeground, themeBorder } from "../themeColors";
import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  deleteCareRecipientData,
  deleteOwnAccount,
  deliverJsonExport,
  exportAccountData,
  exportCareRecipientData,
} from "../accountData";
import { useAuth } from "../auth";
import { submitTechnicalDiagnostic } from "../diagnostics";
import { signOutOtherDevices } from "../sessionSecurity";
import { useCare } from "../store";
import {
  Button,
  C,
  Card,
  Field,
  Heading,
  Icon,
  Page,
  S,
  Section,
  Txt,
} from "./ProfileLinkedUI";
import { useNav } from "./MainScreens";

const roleNames = {
  owner: "Primary Advocate",
  caregiver: "Co-Caregiver",
  patient: "Care Recipient",
  viewer: "Family Member",
} as const;

function safeFilename(value: string) {
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || "care-profile";
}

/** A deletion stays folded away until someone asks for it. */
function DeleteCard({ title, open, onToggle, children }: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card style={{ borderColor: themeBorder("#E7C3C7") }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        onPress={onToggle}
        style={({ pressed }) => ({
          minHeight: 45, flexDirection: "row", alignItems: "center",
          justifyContent: "space-between", gap: 12, opacity: pressed ? 0.7 : 1,
        })}
      >
        <Text style={[S.h3, { flex: 1, color: C.rose }]}>{title}</Text>
        <Icon name={open ? "chevron-up-outline" : "chevron-down-outline"} size={19} color={C.rose}/>
      </Pressable>
      {open && children}
    </Card>
  );
}

export function PrivacyDataScreen() {
  const n = useNav();
  const { user, requestPasswordReset } = useAuth();
  const {
    state,
    reopen,
    syncStatus,
    lastSyncedAt,
    syncError,
  } = useCare();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [careConfirmation, setCareConfirmation] = useState("");
  const [deleteWord, setDeleteWord] = useState("");
  const [deleteEmail, setDeleteEmail] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [showCareDeletion, setShowCareDeletion] = useState(false);
  const [showAccountDeletion, setShowAccountDeletion] = useState(false);

  const isOwner = state.accessRole === "owner";
  const canReviewTeam = state.accessRole === "owner" || state.accessRole === "caregiver";
  const hasCareProfile = Boolean(state.careRecipientId);
  const accountEmail = user?.email ?? "";

  async function run(
    key: string,
    task: () => Promise<void>,
    success?: string,
  ) {
    setBusy(key);
    setMessage("");
    try {
      await task();
      if (success) setMessage(success);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not complete that request.",
      );
    } finally {
      setBusy(null);
    }
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Heading
        eyebrow="ACCOUNT, PRIVACY & DATA"
        title="Your information. Your choice."
      />

      <Section title="Sign-in" />
      <Card>
        <Text style={S.h3}>{accountEmail || "Signed in"}</Text>
        <Button
          title={busy === "password" ? "Sending link…" : "Send password reset link"}
          secondary
          disabled={busy !== null || !accountEmail}
          onPress={() =>
            void run(
              "password",
              async () => {
                const error = await requestPasswordReset(accountEmail);
                if (error) throw new Error(error);
              },
              "If this account can receive recovery email, a password-reset link has been sent.",
            )
          }
        />
        <Button
          title={busy === "other-sessions" ? "Signing out…" : "Sign out other devices"}
          secondary
          disabled={busy !== null}
          icon="log-out-outline"
          onPress={() =>
            void run(
              "other-sessions",
              signOutOtherDevices,
              "Your other devices are signed out. This one stays signed in.",
            )
          }
        />
      </Card>

      {hasCareProfile && (
        <>
          <Section title="Sharing" />
          <Card>
            <Text style={S.h3}>{state.careRecipientName || "This care profile"}</Text>
            <Txt>
              {`Your role: ${roleNames[state.accessRole]}. `}
              {canReviewTeam ? "" : "Your Primary Advocate manages who has access. "}
              Your care team can see when you are active in the app, but never your location.
            </Txt>
            {canReviewTeam && (
              <Button
                title="Review care team & sharing"
                secondary
                icon="people-outline"
                onPress={() => n.navigate("CareTeam")}
              />
            )}
          </Card>
        </>
      )}

      <Section title="Download your data" />
      <Card>
        <Button
          title={busy === "account-export" ? "Preparing download…" : "Download account data"}
          secondary
          disabled={busy !== null}
          icon="download-outline"
          onPress={() =>
            void run("account-export", async () => {
              const data = await exportAccountData();
              await deliverJsonExport("envizion-life-account-data.json", data);
            })
          }
        />
        {isOwner && hasCareProfile && (
          <>
            <Button
              title={busy === "care-export" ? "Preparing download…" : "Download care profile"}
              secondary
              disabled={busy !== null}
              icon="document-text-outline"
              onPress={() =>
                void run("care-export", async () => {
                  if (!state.careRecipientId) return;
                  const data = await exportCareRecipientData(state.careRecipientId);
                  await deliverJsonExport(
                    `envizion-life-${safeFilename(state.careRecipientName)}.json`,
                    data,
                  );
                })
              }
            />
            <Txt style={S.small}>
              The care profile lists your Care Vault documents but does not include the files.
            </Txt>
          </>
        )}
      </Card>

      <Section title="App not working properly?" />
      <Card>
        <Txt>
          Send our team a technical report. It does not include medication names,
          notes, messages or other care details.
        </Txt>
        <Button
          title={busy === "diagnostic" ? "Sending report…" : "Send technical report"}
          secondary
          disabled={busy !== null}
          icon="bug-outline"
          onPress={() =>
            void run(
              "diagnostic",
              async () => {
                await submitTechnicalDiagnostic({
                  careRecipientId: state.careRecipientId,
                  area: "client_connectivity",
                  summary:
                    syncStatus === "stale"
                      ? "Client reported stale care-data connection state"
                      : "Client requested technical diagnostics review",
                  details: {
                    syncStatus,
                    lastSyncedAt,
                    hasSyncError: Boolean(syncError),
                    accessRole: state.accessRole,
                  },
                });
              },
              "Technical report sent. Thank you.",
            )
          }
        />
      </Card>

      <Section title="Delete" />
      {isOwner && hasCareProfile && (
        <DeleteCard
          title="Delete care profile"
          open={showCareDeletion}
          onToggle={() => setShowCareDeletion((value) => !value)}
        >
          <Txt>
            This permanently deletes {state.careRecipientName}’s care profile for
            everyone on the care team: health records, medications, appointments,
            contacts, Care Vault files, tasks, shifts and all history. It cannot be undone.
          </Txt>
          <Txt style={S.small}>Support and coaching requests are kept.</Txt>
          <Field
            label={`Type ${state.careRecipientName} to confirm`}
            value={careConfirmation}
            onChange={setCareConfirmation}
          />
          <Button
            title={busy === "care-delete" ? "Deleting care profile…" : "Delete care profile permanently"}
            secondary
            disabled={busy !== null || careConfirmation !== state.careRecipientName}
            onPress={() =>
              void run("care-delete", async () => {
                if (!state.careRecipientId) return;
                await deleteCareRecipientData({
                  careRecipientId: state.careRecipientId,
                  confirmationName: careConfirmation,
                });
                setCareConfirmation("");
                setShowCareDeletion(false);
                await reopen();
              })
            }
          />
        </DeleteCard>
      )}

      <DeleteCard
        title="Delete account"
        open={showAccountDeletion}
        onToggle={() => setShowAccountDeletion((value) => !value)}
      >
        <Txt>
          This permanently deletes your sign-in, preferences, saved resources, care
          team access and support requests. It cannot be undone.
        </Txt>
        <Txt>
          Care entries you added stay with the care recipient, without your name.
          If you have a paid plan, its renewal is stopped first.
        </Txt>
        <Txt>Delete any care profiles you own before deleting your account.</Txt>
        <Field
          label="Type DELETE"
          value={deleteWord}
          onChange={setDeleteWord}
        />
        <Field
          label="Confirm account email"
          value={deleteEmail}
          onChange={setDeleteEmail}
        />
        <View style={{ gap: 8 }}>
          <Text style={[S.h3, { fontSize: 13 }]}>Current password</Text>
          <TextInput
            accessibilityLabel="Current password"
            value={deletePassword}
            onChangeText={setDeletePassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            secureTextEntry
            style={S.input}
            placeholder="Re-enter your password"
            placeholderTextColor={themeForeground("#AAA0AF")}
          />
        </View>
        <Button
          title={busy === "account-delete" ? "Deleting account…" : "Delete my account permanently"}
          secondary
          disabled={
            busy !== null ||
            deleteWord !== "DELETE" ||
            deleteEmail.trim().toLowerCase() !== accountEmail.toLowerCase() ||
            !deletePassword
          }
          onPress={() =>
            void run("account-delete", async () => {
              await deleteOwnAccount({
                email: deleteEmail,
                password: deletePassword,
                confirmation: deleteWord,
              });
            })
          }
        />
      </DeleteCard>
    </Page>
  );
}
