import React, { useCallback, useEffect, useState } from "react";
import { Text, View } from "react-native";
import {
  inviteCareTeamMember,
  loadCareSpaces,
  loadCareTeam,
  loadPendingCareInvitations,
  reinviteCareTeamMember,
  respondToCareInvitation,
  sendCareInvitationReminder,
  revokeCareTeamAccess,
  setActiveCareRecipient,
  updateCareTeamRole,
  type CareInvitation,
  type CareRole,
  type CareSpace,
  type CareTeamMember,
} from "../careTeam";
import { LoadFailed, StaleNotice, useLoadStatus } from "../loadStatus";
import { confirmAction } from "../confirmAction";
import { useCare } from "../store";
import { ProfileAvatar } from "../profileAvatar";
import { friendlyDateTime, inSentence } from "../friendlyDates";
import {
  Choices,
  Empty,
  FormPart,
  FormTitle,
  GroupTitle,
  Initial,
  LinkButton,
  List,
  ListRow,
  Loading,
  MoreOptions,
  RowIcon,
  Summary,
  Tag,
  YesNo,
} from "../components/CareKit";
import { Button, C, Field, Page, S, Txt } from "../ui";
import { useNav } from "./MainScreens";

type InviteRole = Exclude<CareRole, "owner">;

function roleLabel(role: CareRole) {
  return {
    owner: "Primary Advocate",
    caregiver: "Co-Caregiver",
    patient: "Care Recipient",
    viewer: "Family Member",
  }[role];
}

/** What the person can do, in words anyone can follow. */
function roleMeaning(role: CareRole) {
  return {
    owner: "In charge. Can change everything and invite people.",
    caregiver: "Helps with care. Can see and change care records.",
    patient: "The person being cared for. Can see their own care.",
    viewer: "Family. Can read what is shared, but not change it.",
  }[role];
}

function memberStatus(member: CareTeamMember) {
  if (member.status === "active") return null;
  if (member.status === "declined") return <Tag>Said no</Tag>;
  if (member.status === "revoked") return <Tag>Removed</Tag>;
  if (member.isExpired) return <Tag tone="late">Invitation ended</Tag>;
  return <Tag tone="warn">Invited</Tag>;
}

function reminderCoolingDown(member: CareTeamMember) {
  if (!member.lastRemindedAt) return false;
  return (
    Date.now() - new Date(member.lastRemindedAt).getTime() <
    24 * 60 * 60 * 1000
  );
}

const roles = ["caregiver", "viewer", "patient"] as const;

function RoleChoices({
  value,
  disabled,
  onChange,
}: {
  value: InviteRole;
  disabled?: boolean;
  onChange: (role: InviteRole) => void;
}) {
  return (
    <>
      <Choices
        options={roles.map((role) => ({ value: role, label: roleLabel(role) }))}
        value={value}
        disabled={disabled}
        onChange={onChange}
      />
      <Txt>{roleMeaning(value)}</Txt>
    </>
  );
}

function sentMessage(name: string, emailed: boolean) {
  return emailed
    ? `We asked for an email to be sent to ${name}. They need to sign in and accept within 14 days.`
    : `The invitation is ready, but we could not send an email. Ask ${name} to sign in and accept it within 14 days.`;
}

export function CareTeamScreen() {
  const n = useNav();
  const { state, refresh: refreshCare } = useCare();
  const [spaces, setSpaces] = useState<CareSpace[]>([]);
  const [pending, setPending] = useState<CareInvitation[]>([]);
  const [members, setMembers] = useState<CareTeamMember[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [expandedMember, setExpandedMember] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] =
    useState<InviteRole>("caregiver");

  const recipientId = state.careRecipientId;

  const { markLoaded, markFailed, blocked, stale } = useLoadStatus(
    recipientId ?? "none",
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [spaceRows, invitationRows] = await Promise.all([
        loadCareSpaces(),
        loadPendingCareInvitations(),
      ]);
      setSpaces(spaceRows);
      setPending(invitationRows);

      if (!recipientId) {
        setMembers([]);
        setCanManage(false);
        markLoaded();
        return;
      }

      const roster = await loadCareTeam(recipientId);

      setMembers(roster.members);
      setCanManage(roster.canManage);
      markLoaded();
    } catch {
      markFailed();
    } finally {
      setLoading(false);
    }
  }, [recipientId, markFailed, markLoaded]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function switchSpace(space: CareSpace) {
    if (space.active) return;
    setBusyId(`space-${space.careRecipientId}`);
    setMessage("");
    try {
      await setActiveCareRecipient(space.careRecipientId);
      await refreshCare();
      n.reset({ index: 0, routes: [{ name: "Main" }] });
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not switch to this person.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function respond(invitation: CareInvitation, action: "accept" | "decline") {
    if (action === "decline") {
      const confirmed = await confirmAction({
        title: "Decline this invitation?",
        message: `You will not join ${invitation.careRecipientName}’s care team unless ${invitation.inviterName} invites you again.`,
        confirmLabel: "Yes, decline",
        cancelLabel: "Not now",
      });
      if (!confirmed) return;
    }
    setBusyId(`invite-${invitation.careRecipientId}`);
    setMessage("");
    try {
      await respondToCareInvitation(invitation.careRecipientId, action);
      if (action === "accept") {
        await refreshCare();
        n.reset({ index: 0, routes: [{ name: "Main" }] });
        return;
      }
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not update that invitation.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function invite() {
    if (!recipientId || !inviteName.trim() || !inviteEmail.trim()) return;
    setBusyId("invite-new");
    setMessage("");
    try {
      const result = await inviteCareTeamMember({
        careRecipientId: recipientId,
        displayName: inviteName.trim(),
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteName("");
      setInviteEmail("");
      setInviteRole("caregiver");
      setInviting(false);
      setMessage(sentMessage(inviteName.trim(), result.emailKind !== null));
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not send the invitation.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function changeRole(member: CareTeamMember, role: InviteRole) {
    if (!recipientId || role === member.role) return;
    const confirmed = await confirmAction({
      title: `Change ${member.displayName} to ${roleLabel(role)}?`,
      message: roleMeaning(role),
      confirmLabel: "Yes, change it",
      cancelLabel: `Keep as ${roleLabel(member.role)}`,
    });
    if (!confirmed) return;
    setBusyId(member.userId);
    setMessage("");
    try {
      await updateCareTeamRole({
        careRecipientId: recipientId,
        userId: member.userId,
        role,
      });
      await refresh();
      setMessage(`${member.displayName} is now ${roleLabel(role)}.`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not change that.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function removeMember(member: CareTeamMember) {
    if (!recipientId) return;
    const confirmed = await confirmAction({
      title: `Remove ${member.displayName} from the care team?`,
      message:
        member.status === "invited"
          ? `${member.displayName}’s invitation will stop working. You can invite them again later.`
          : `${member.displayName} will no longer see ${state.careRecipientName || "this person"}’s care information. You can invite them again later.`,
      confirmLabel: `Yes, remove ${member.displayName}`,
      cancelLabel: `Keep ${member.displayName}`,
    });
    if (!confirmed) return;
    setBusyId(member.userId);
    setMessage("");
    try {
      await revokeCareTeamAccess(recipientId, member.userId);
      await refresh();
      setMessage(`${member.displayName} was removed from the care team.`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not remove them.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function remind(member: CareTeamMember) {
    if (!recipientId) return;
    setBusyId(member.userId);
    setMessage("");
    try {
      const reminder = await sendCareInvitationReminder(recipientId, member.userId);
      setMessage(sentMessage(member.displayName, reminder.emailRequested));
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not send that reminder.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function inviteAgain(member: CareTeamMember) {
    if (!recipientId) return;
    setBusyId(member.userId);
    setMessage("");
    try {
      const reinvite = await reinviteCareTeamMember(recipientId, member.userId);
      setMessage(sentMessage(member.displayName, reinvite.emailRequested));
      await refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "We could not invite them again.",
      );
    } finally {
      setBusyId(null);
    }
  }

  if (blocked) {
    return (
      <LoadFailed
        what="the care team"
        busy={loading}
        onRetry={() => void refresh()}
      />
    );
  }

  if (loading && !spaces.length && !pending.length) {
    return (
      <Page>
        <Loading>Getting your care team…</Loading>
      </Page>
    );
  }

  if (inviting && canManage) {
    return (
      <Page resetKey="invite" notice={message} onDismissNotice={() => setMessage("")}>
        <FormTitle title="Invite someone" onClose={() => setInviting(false)} />
        <Field label="Their name" value={inviteName} onChange={setInviteName} />
        <Field label="Their email" value={inviteEmail} onChange={setInviteEmail} email />
        <FormPart title="Who are they?">
          <RoleChoices value={inviteRole} disabled={busyId !== null} onChange={setInviteRole} />
        </FormPart>
        <Button
          title={busyId === "invite-new" ? "Sending…" : "Send invitation"}
          disabled={busyId !== null || !inviteName.trim() || !inviteEmail.trim()}
          onPress={() => void invite()}
        />
        <Txt>They see nothing until they accept. The invitation works for 14 days.</Txt>
      </Page>
    );
  }

  const team = members.filter((member) => ["active", "invited"].includes(member.status));
  const past = members.filter((member) => !["active", "invited"].includes(member.status));
  const others = spaces.filter((space) => !space.active);
  const activeCount = team.filter((member) => member.status === "active").length;

  function memberRow(member: CareTeamMember) {
    const expanded = expandedMember === member.userId;
    const manage = canManage && member.role !== "owner";
    const closed = !["active", "invited"].includes(member.status);
    const waiting = member.status === "invited" && !member.isExpired;
    return (
      <ListRow
        key={member.userId}
        left={
          member.isCurrentUser ? (
            <ProfileAvatar name={member.displayName} size={42} />
          ) : (
            <Initial name={member.displayName} />
          )
        }
        title={member.isCurrentUser ? "Me" : member.displayName}
        detail={roleLabel(member.role)}
        right={memberStatus(member)}
        expanded={expanded}
        onPress={() => setExpandedMember(expanded ? null : member.userId)}
      >
        <Txt>{roleMeaning(member.role)}</Txt>
        {Boolean(member.email) && (
          <Text selectable style={[S.body, { color: C.ink }]}>
            {member.email}
          </Text>
        )}
        {waiting && member.inviteExpiresAt && (
          <Txt>
            They have until {inSentence(friendlyDateTime(member.inviteExpiresAt))} to accept.
            {member.lastRemindedAt
              ? ` Last reminded ${inSentence(friendlyDateTime(member.lastRemindedAt))}.`
              : ""}
          </Txt>
        )}
        {manage && !closed && (
          <FormPart title="Change who they are">
            <Choices
              options={roles.map((role) => ({ value: role, label: roleLabel(role) }))}
              value={member.role as InviteRole}
              disabled={busyId !== null}
              onChange={(role) => void changeRole(member, role)}
            />
          </FormPart>
        )}
        {manage && (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {waiting ? (
              <LinkButton
                title={reminderCoolingDown(member) ? "Reminded today" : "Remind them"}
                icon="notifications-outline"
                disabled={busyId !== null || reminderCoolingDown(member)}
                onPress={() => void remind(member)}
              />
            ) : member.status !== "active" ? (
              <LinkButton
                title="Invite again"
                icon="refresh-outline"
                disabled={busyId !== null}
                onPress={() => void inviteAgain(member)}
              />
            ) : null}
            {!closed && (
              <LinkButton
                title="Remove"
                tone="late"
                icon="person-remove-outline"
                disabled={busyId !== null}
                onPress={() => void removeMember(member)}
              />
            )}
          </View>
        )}
      </ListRow>
    );
  }

  return (
    <Page notice={message} onDismissNotice={() => setMessage("")}>
      <Summary
        title={
          recipientId
            ? `${state.careRecipientName || "Your"}${state.careRecipientName ? "’s" : ""} care team`
            : "Your care team"
        }
        detail={
          recipientId
            ? `${activeCount} ${activeCount === 1 ? "person" : "people"} · You are ${
                state.accessRole === "owner" ? "the" : "a"
              } ${roleLabel(state.accessRole)}`
            : "Choose who you care for first."
        }
      />

      {stale && <StaleNotice busy={loading} onRetry={() => void refresh()} />}

      {pending.length > 0 && (
        <>
          <GroupTitle>You are invited</GroupTitle>
          <List>
            {pending.map((invitation) => (
              <ListRow
                key={invitation.careRecipientId}
                left={<Initial name={invitation.careRecipientName} />}
                title={`Help care for ${invitation.careRecipientName}`}
                detail={`From ${invitation.inviterName}`}
                expanded
              >
                <Txt>
                  You would be a {roleLabel(invitation.role)}. {roleMeaning(invitation.role)}
                </Txt>
                <YesNo
                  yes="Accept"
                  no="Say no"
                  disabled={busyId !== null}
                  onYes={() => void respond(invitation, "accept")}
                  onNo={() => void respond(invitation, "decline")}
                />
              </ListRow>
            ))}
          </List>
        </>
      )}

      {canManage && recipientId && (
        <Button title="Invite someone" icon="person-add-outline" onPress={() => setInviting(true)} />
      )}

      {recipientId &&
        (team.length ? (
          <List>{team.map(memberRow)}</List>
        ) : (
          <Empty title="No one is on this care team yet." />
        ))}

      {past.length > 0 && (
        <MoreOptions title={`No longer on the team (${past.length})`}>
          <List>{past.map(memberRow)}</List>
        </MoreOptions>
      )}

      {others.length > 0 && (
        <>
          <GroupTitle>Other people you care for</GroupTitle>
          <List>
            {others.map((space) => (
              <ListRow
                key={space.careRecipientId}
                left={<Initial name={space.careRecipientName} />}
                title={space.careRecipientName}
                detail={`Switch to them · ${roleLabel(space.role)}`}
                onPress={busyId ? undefined : () => void switchSpace(space)}
              />
            ))}
          </List>
        </>
      )}

      {recipientId && (
        <>
          <GroupTitle>More</GroupTitle>
          <List>
            <ListRow
              left={<RowIcon name="chatbubbles-outline" />}
              title="Team chat"
              onPress={() => n.navigate("CareTeamChat")}
            />
            <ListRow
              left={<RowIcon name="time-outline" />}
              title="Who did what"
              detail="Changes made by the care team"
              onPress={() => n.navigate("CareTeamActivity")}
            />
            {canManage && (
              <ListRow
                left={<RowIcon name="calendar-outline" />}
                title="Check who still needs access"
                detail="Every 90 days"
                onPress={() => n.navigate("CareAccessRecertification")}
              />
            )}
            {canManage && (
              <ListRow
                left={<RowIcon name="shield-checkmark-outline" />}
                title="Safety check"
                detail="Finds problems with access and invitations"
                onPress={() => n.navigate("CareTeamSecurityReview")}
              />
            )}
            <ListRow
              left={<RowIcon name="swap-horizontal-outline" />}
              title="Hand over to a new Primary Advocate"
              onPress={() => n.navigate("AdvocateHandover")}
            />
            <ListRow
              left={<RowIcon name="settings-outline" />}
              title="My profile and settings"
              onPress={() => n.navigate("Profile")}
            />
          </List>
        </>
      )}
    </Page>
  );
}
