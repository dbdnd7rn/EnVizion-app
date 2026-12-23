import React, { useCallback, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { themeBackground, themeBorder } from "./themeColors";
import { Button, C, Card, Icon, Page, S, Txt } from "./ui";

/**
 * Tracks whether the data on screen was really loaded for `key` (usually the care profile, plus the
 * week when the screen has one). Empty lists after a failed load must never read as "all clear".
 */
export function useLoadStatus(key: string | null | undefined) {
  const current = key ?? "";
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const markLoaded = useCallback(() => {
    setLoadedKey(current);
    setFailedKey(null);
  }, [current]);
  const markFailed = useCallback(() => setFailedKey(current), [current]);

  const failed = failedKey === current;
  return {
    markLoaded,
    markFailed,
    loaded: loadedKey === current,
    /** Nothing has loaded, so there is nothing truthful to show. */
    blocked: failed && loadedKey !== current,
    /** Earlier data is still on screen, but the latest refresh failed. */
    stale: failed && loadedKey === current,
  };
}

export function LoadFailed({
  what,
  busy,
  onRetry,
  onBack,
}: {
  what: string;
  busy: boolean;
  onRetry: () => void;
  /** For screens that hide the shared header and draw their own back button. */
  onBack?: () => void;
}) {
  return (
    <Page>
      <Card>
        <Icon name="cloud-offline-outline" size={32} />
        <Text accessibilityRole="alert" style={S.h2}>
          We could not load {what}
        </Text>
        <Txt style={{ fontSize: 15 }}>
          There may be things here that need your attention. Check your internet
          connection, then try again.
        </Txt>
        {busy && <ActivityIndicator color={C.purple} />}
        <Button
          title={busy ? "Trying again…" : "Try again"}
          icon="refresh-outline"
          disabled={busy}
          onPress={onRetry}
        />
        {onBack && <Button title="Go back" secondary onPress={onBack} />}
      </Card>
    </Page>
  );
}

export function StaleNotice({ busy, onRetry }: { busy: boolean; onRetry: () => void }) {
  return (
    <View
      style={[
        S.card,
        { backgroundColor: themeBackground("#FFF6E9"), borderColor: themeBorder("#F2E0C1") },
      ]}
    >
      <Text accessibilityRole="alert" style={S.h3}>
        We could not update this page
      </Text>
      <Txt>What you see here may be out of date.</Txt>
      <Button
        title={busy ? "Trying again…" : "Try again"}
        secondary
        icon="refresh-outline"
        disabled={busy}
        onPress={onRetry}
      />
    </View>
  );
}
