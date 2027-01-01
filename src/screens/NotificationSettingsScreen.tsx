import { TabPanel } from "../navigationMotion";
import { themeBackground, themeSurface } from "../themeColors";
import { useAppearance } from "../appearance";
import { AdminGlassHero, AdminGlassCard, AdminGlassSection, AdminGlassMetric, AdminGlassTabs } from "../components/AdminGlassUi";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Switch, Text, View } from "react-native";
import {
  loadNotificationPreferences,
  notificationTimezone,
  saveNotificationPreferences,
  validQuietTime,
  type NotificationPreferences,
} from "../notificationPreferences";
import {
  coverageForecastAlertLevelLabel,
  coverageForecastHorizonLabel,
} from "../careCoverageForecastAlertHelpers";
import {
  disableNativePushDevices,
  openNotificationSystemSettings,
  registerNativePush,
} from "../nativePush";
import { rememberPushChoice } from "../pushOffer";
import { supabase } from "../supabase";
import {
  Button,
  C,
  Field,
  Heading,
  Icon,
  Page,
  S,
  Txt,
} from "../ui";

function PreferenceSwitch({
  title,
  body,
  value,
  disabled,
  onChange,
}: {
  title: string;
  body: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const { dark } = useAppearance();
  return (
    <AdminGlassCard>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{
          width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center",
          backgroundColor: dark ? "#49355F" : "#F4EAF9",
        }}>
          <Icon name={title.toLowerCase().includes("quiet") ? "moon-outline" : "notifications-outline"}
            color={dark ? "#DEBEF5" : "#8240A5"} size={20} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[S.h3, { fontSize: 13.5 }]}>{title}</Text>
          <Text style={[S.small, { lineHeight: 17 }]}>{body}</Text>
        </View>
        <Switch
          accessibilityLabel={title}
          value={value}
          disabled={disabled}
          onValueChange={onChange}
          trackColor={{ true: C.purple }}
        />
      </View>
    </AdminGlassCard>
  );
}

export function NotificationSettingsScreen() {
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<"delivery" | "forecast" | "quiet">("delivery");

  useEffect(() => {
    let active = true;

    loadNotificationPreferences()
      .then((value) => {
        if (active) setPrefs(value);
      })
      .catch((error) => {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "We could not load notification preferences.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [reloadKey]);

  async function persist(
    next: NotificationPreferences,
    success = "Notification preferences saved.",
  ) {
    setBusy(true);
    setMessage("");
    try {
      const saved = await saveNotificationPreferences(next);
      setPrefs(saved);
      setMessage(success);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not save notification preferences.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function changePush(enabled: boolean) {
    if (!prefs) return;

    setBusy(true);
    setMessage("");

    try {
      if (!enabled) {
        await disableNativePushDevices();
        const saved = await saveNotificationPreferences({
          ...prefs,
          pushEnabled: false,
        });
        const { data } = await supabase.auth.getSession();
        if (data.session) await rememberPushChoice(data.session.user.id);
        setPrefs(saved);
        setMessage("Native push notifications are off for this account.");
        return;
      }

      const result = await registerNativePush(true);

      if (result.status === "web") {
        setMessage(
          "Push permission is managed from the installed iOS or Android app. Web notifications remain available inside EnVizion Life.",
        );
        return;
      }

      if (result.status === "denied") {
        setMessage(
          "Notification permission was not granted. You can change it later in your device settings.",
        );
        return;
      }

      if (result.status === "missing_project_id") {
        setMessage(
          "This native build is not connected to EnVizion Life’s push project yet. In-app notifications still work normally.",
        );
        return;
      }

      if (result.status === "unavailable") {
        setMessage(result.message);
        return;
      }

      const saved = await saveNotificationPreferences({
        ...prefs,
        pushEnabled: true,
        timezone: notificationTimezone(),
      });
      setPrefs(saved);
      setMessage("Native push notifications are enabled on this device.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not update native push notifications.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <Page>
        <Heading
          eyebrow="NOTIFICATION PREFERENCES"
          title="Choose how EnVizion gets your attention."
        />
        <AdminGlassCard>
          <ActivityIndicator color={C.purple} />
          <Txt>Loading notification preferences…</Txt>
        </AdminGlassCard>
        {Boolean(message) && <Txt>{message}</Txt>}
      </Page>
    );
  }

  if (!prefs) {
    return <Page>
      <AdminGlassHero variant="notifications" eyebrow="NOTIFICATION SETTINGS"
        title="Stay informed, your way" description="We couldn't load your saved preferences." />
      {Boolean(message) && <Text accessibilityRole="alert" style={S.body}>{message}</Text>}
      <Button title="Try again" onPress={() => { setLoading(true); setReloadKey((v) => v + 1); }} />
    </Page>;
  }

  const quietTimesValid =
    validQuietTime(prefs.quietStart) && validQuietTime(prefs.quietEnd);

  return (
    <Page>
      <AdminGlassHero
        variant="notifications"
        eyebrow="NOTIFICATION PREFERENCES"
        title="Updates, your way."
        description="Choose the care updates that matter, and the moments when EnVizion stays quiet."
        footer={<Text style={[S.small, { color: C.purple, fontFamily: "DMSans_600SemiBold" }]}>
          {Platform.OS === "web" ? "In-app notifications available" : prefs.pushEnabled ? "Device push enabled" : "Device push disabled"}
        </Text>}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 }}>
        <AdminGlassMetric icon="notifications-outline"
          value={[prefs.reminderPush, prefs.supportPush, prefs.coachingPush, prefs.careTeamPush, prefs.taskPush, prefs.coordinationPush].filter(Boolean).length}
          label="Enabled alert categories" />
        <AdminGlassMetric icon="moon-outline" value={prefs.quietHoursEnabled ? "On" : "Off"} label="Quiet hours" />
      </View>
      <AdminGlassTabs
        options={[
          { key: "delivery", label: "Delivery", icon: "notifications-outline" },
          { key: "forecast", label: "Care alerts", icon: "pulse-outline" },
          { key: "quiet", label: "Quiet time", icon: "moon-outline" },
        ]}
        value={tab} onChange={setTab}
      />

      {Boolean(message) && (
        <AdminGlassCard style={{ backgroundColor: themeBackground(C.white) }}>
          <Text accessibilityRole="alert" style={S.body}>
            {message}
          </Text>
        </AdminGlassCard>
      )}

      <TabPanel value={tab}>
      {tab === "delivery" && (<>
      <AdminGlassSection title="Native push" />
      <PreferenceSwitch
        title="Push notifications"
        body={
          Platform.OS === "web"
            ? "Available from an installed iOS or Android build. In-app notifications continue on web."
            : "Allow EnVizion Life to send selected account updates to this device."
        }
        value={prefs.pushEnabled}
        disabled={busy || Platform.OS === "web"}
        onChange={(value) => void changePush(value)}
      />

      {Platform.OS !== "web" && (
        <Button
          title="Open device notification settings"
          secondary
          icon="settings-outline"
          disabled={busy}
          onPress={() => void openNotificationSystemSettings()}
        />
      )}

      <AdminGlassSection title="What can be pushed?" />
      <PreferenceSwitch
        title="Care reminders"
        body="Due reminders from your shared Care Calendar."
        value={prefs.reminderPush}
        disabled={busy}
        onChange={(value) =>
          void persist({ ...prefs, reminderPush: value })
        }
      />
      <PreferenceSwitch
        title="Support replies"
        body="Updates from EnVizion support and advocate conversations."
        value={prefs.supportPush}
        disabled={busy}
        onChange={(value) =>
          void persist({ ...prefs, supportPush: value })
        }
      />
      <PreferenceSwitch
        title="Coaching updates"
        body="Scheduling and status updates for advocate coaching."
        value={prefs.coachingPush}
        disabled={busy}
        onChange={(value) =>
          void persist({ ...prefs, coachingPush: value })
        }
      />
      <PreferenceSwitch
        title="Care-team updates"
        body="Care invitations, access changes, private chat message alerts, and shared-care updates."
        value={prefs.careTeamPush}
        disabled={busy}
        onChange={(value) =>
          void persist({ ...prefs, careTeamPush: value })
        }
      />
      <PreferenceSwitch
        title="Care task & shift alerts"
        body="Assignments, due-soon tasks, overdue tasks, owner escalations, and caregiver handoffs."
        value={prefs.taskPush}
        disabled={busy}
        onChange={(value) =>
          void persist({ ...prefs, taskPush: value })
        }
      />
      <PreferenceSwitch
        title="Coordination alerts"
        body="Assignments, family comments, resolved or reopened items, expired snoozes, and one-time unassigned time-sensitive escalations."
        value={prefs.coordinationPush}
        disabled={busy}
        onChange={(value) =>
          void persist({ ...prefs, coordinationPush: value })
        }
      />

      </>)}

      {tab === "forecast" && (<>
      <AdminGlassSection title="Coverage forecast alerts" />
      <PreferenceSwitch
        title="Forecast alerts"
        body="Create proactive Owner alerts when an upcoming recurring-care window becomes High Attention or Elevated. Device delivery still follows your main Push notifications and quiet-hours settings."
        value={prefs.coverageForecastAlertsEnabled}
        disabled={busy}
        onChange={(value) =>
          void persist(
            {
              ...prefs,
              coverageForecastAlertsEnabled: value,
            },
            value
              ? "Coverage forecast alerts enabled."
              : "Coverage forecast alerts disabled.",
          )
        }
      />

      {prefs.coverageForecastAlertsEnabled && (
        <>
          <AdminGlassCard>
            <Text style={S.h3}>Alert severity</Text>
            <Txt style={S.small}>
              Choose which forecast risk levels should create a notification.
            </Txt>
            <View style={{ flexDirection: "row", gap: 10 }}>
              {(["high", "elevated"] as const).map((level) => (
                <View key={level} style={{ flex: 1 }}>
                  <Button
                    title={coverageForecastAlertLevelLabel(level)}
                    secondary={prefs.coverageForecastAlertLevel !== level}
                    disabled={busy}
                    onPress={() =>
                      void persist(
                        {
                          ...prefs,
                          coverageForecastAlertLevel: level,
                        },
                        level === "high"
                          ? "Forecast alerts will now notify only for High Attention windows."
                          : "Forecast alerts will notify for High Attention and Elevated windows.",
                      )
                    }
                  />
                </View>
              ))}
            </View>
          </AdminGlassCard>

          <AdminGlassCard>
            <Text style={S.h3}>Warning horizon</Text>
            <Txt style={S.small}>
              EnVizion will evaluate recurring-care coverage this far into the
              future for automatic alerts.
            </Txt>
            <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
              {([3, 7, 14, 21] as const).map((days) => (
                <View key={days} style={{ minWidth: 105, flexGrow: 1 }}>
                  <Button
                    title={coverageForecastHorizonLabel(days)}
                    secondary={prefs.coverageForecastHorizonDays !== days}
                    disabled={busy}
                    onPress={() =>
                      void persist(
                        {
                          ...prefs,
                          coverageForecastHorizonDays: days,
                        },
                        "Forecast warning horizon set to " +
                          coverageForecastHorizonLabel(days) +
                          ".",
                      )
                    }
                  />
                </View>
              ))}
            </View>
          </AdminGlassCard>
        </>
      )}

      <AdminGlassSection title="Coordination digest" />
      <PreferenceSwitch
        title="Daily coordination digest"
        body="Create one quiet in-app digest around 8:00 AM in your notification timezone when active coordination work exists. Push delivery follows your Coordination alerts and quiet-hours settings."
        value={prefs.coordinationDigestEnabled}
        disabled={busy}
        onChange={(value) =>
          void persist(
            {
              ...prefs,
              coordinationDigestEnabled: value,
              timezone: notificationTimezone(),
            },
            value
              ? "Daily coordination digest enabled for around 8:00 AM local time."
              : "Daily coordination digest disabled.",
          )
        }
      />

      </>)}

      {tab === "quiet" && (<>
      <AdminGlassSection title="Quiet hours" />
      <PreferenceSwitch
        title="Pause push during quiet hours"
        body="Notifications remain in EnVizion Life and can be pushed after quiet hours end."
        value={prefs.quietHoursEnabled}
        disabled={busy}
        onChange={(value) =>
          void persist({
            ...prefs,
            quietHoursEnabled: value,
            timezone: notificationTimezone(),
          })
        }
      />

      {prefs.quietHoursEnabled && (
        <AdminGlassCard>
          <Field
            label="Quiet starts (HH:MM, 24-hour)"
            value={prefs.quietStart}
            onChange={(value) => setPrefs({ ...prefs, quietStart: value })}
          />
          <Field
            label="Quiet ends (HH:MM, 24-hour)"
            value={prefs.quietEnd}
            onChange={(value) => setPrefs({ ...prefs, quietEnd: value })}
          />
          <Txt style={S.small}>Timezone: {notificationTimezone()}</Txt>
          <Button
            title={busy ? "Saving quiet hours…" : "Save quiet hours"}
            disabled={busy || !quietTimesValid}
            onPress={() =>
              void persist(
                {
                  ...prefs,
                  timezone: notificationTimezone(),
                },
                "Quiet hours saved.",
              )
            }
          />
          {!quietTimesValid && (
            <Text style={[S.small, { color: C.rose }]}>
              Use a valid 24-hour time such as 22:00 or 07:30.
            </Text>
          )}
        </AdminGlassCard>
      )}

      </>)}
      </TabPanel>

      <AdminGlassCard style={{ backgroundColor: themeSurface(C.lavender) }}>
        <Icon name="shield-checkmark-outline" />
        <Text style={S.h3}>Important</Text>
        <Txt>
          Push notifications are convenience alerts, not emergency monitoring.
          A delayed, muted, or unavailable push notification must never be used
          as confirmation that urgent care is or is not needed.
        </Txt>
      </AdminGlassCard>
    </Page>
  );
}
