import React, { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useAppearance } from "../appearance";
import { TabIndicator } from "../navigationMotion";
import { artworkBackdrop, themeAction, themeBackground, themeBorder, themeForeground, themeSurface } from "../themeColors";
import { C, Icon } from "../ui";

/**
 * The calm admin kit: one clear title, grouped rows instead of stacked cards,
 * and details that open when someone asks for them.
 */
export const T = {
  title: () => ({ fontFamily: "Lora_500Medium", fontSize: 31, lineHeight: 39, letterSpacing: -0.6, color: C.ink }),
  heading: () => ({ fontFamily: "Lora_500Medium", fontSize: 20, lineHeight: 27, color: C.ink }),
  row: () => ({ fontFamily: "DMSans_600SemiBold", fontSize: 16, lineHeight: 22, color: C.ink }),
  body: () => ({ fontFamily: "DMSans_400Regular", fontSize: 15, lineHeight: 22, color: themeForeground("#6C6580") }),
  small: () => ({ fontFamily: "DMSans_400Regular", fontSize: 13.5, lineHeight: 19, color: themeForeground("#6C6580") }),
};

/** Room for the floating tab bar on pages without a back button. */
export const STAFF_BAR_SPACE = 98;

export type Tone = "plain" | "good" | "warn" | "bad";
export const toneColor = (tone: Tone) =>
  tone === "good" ? artworkBackdrop("#1C7B58", "#93DDBC")
    : tone === "warn" ? artworkBackdrop("#8A5A12", "#F1C789")
      : tone === "bad" ? artworkBackdrop("#A93654", "#FFB3C4")
        : themeForeground("#6C6580");

/** Short, human time: "now", "12m", "3h", "2d", then a date. */
export function ago(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h`;
  if (minutes < 60 * 24 * 7) return `${Math.floor(minutes / 1440)}d`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

export const plural = (count: number, one: string, many = one + "s") => `${count} ${count === 1 ? one : many}`;
export const words = (value: string) => {
  const text = value.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Loads on every visit, keeps old data on screen while refreshing, and runs one action at a time. */
export function useAdminData<D>(load: () => Promise<D>) {
  const loader = useRef(load);
  loader.current = load;
  const serial = useRef(0);
  const [data, setData] = useState<D | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const request = ++serial.current;
    setLoading(true);
    try {
      const next = await loader.current();
      if (request !== serial.current) return;
      setData(next);
      setFailed("");
    } catch (error) {
      if (request === serial.current) setFailed(error instanceof Error ? error.message : "We could not load this page.");
    } finally {
      if (request === serial.current) setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => {
    void refresh();
    return () => { serial.current += 1; };
  }, [refresh]));

  const run = useCallback(async (key: string, task: () => Promise<string | void>, success = "") => {
    setBusy(key);
    setMessage("");
    try {
      const result = await task();
      await refresh();
      setMessage(result || success);
      return true;
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That did not work. Try again.");
      return false;
    } finally {
      setBusy(null);
    }
  }, [refresh]);

  return { data, loading, failed, message, setMessage, busy, refresh, run };
}

export function AdminPage({ title, body, back = true, background, right, message, onDismiss, footer, children }: {
  title?: string; body?: string; back?: boolean; background?: string; right?: React.ReactNode;
  message?: string; onDismiss?: () => void; footer?: React.ReactNode; children?: React.ReactNode;
}) {
  useAppearance();
  const navigation = useNavigation();
  return (
    <View style={{ flex: 1, backgroundColor: background ?? C.paper }}>
      <ScrollView style={{ flex: 1 }} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 10, paddingBottom: back ? 40 : 40 + STAFF_BAR_SPACE }}>
        <View style={{ width: "100%", maxWidth: 640, alignSelf: "center", gap: 20, paddingHorizontal: 20 }}>
          {(back || right) && (
            <View style={{ minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: -8 }}>
              {back ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={() => navigation.goBack()}
                  style={({ pressed }) => ({ width: 48, height: 48, marginLeft: -14, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
                  <Icon name="chevron-back" size={26} color={C.purple} />
                </Pressable>
              ) : <View />}
              {right}
            </View>
          )}
          {Boolean(title) && (
            <View style={{ gap: 6, paddingTop: back || right ? 0 : 14 }}>
              <Text accessibilityRole="header" style={T.title()}>{title}</Text>
              {Boolean(body) && <Text style={T.body()}>{body}</Text>}
            </View>
          )}
          {children}
        </View>
      </ScrollView>
      {Boolean(message) && (
        <View style={{ paddingHorizontal: 16, paddingBottom: back ? 12 : STAFF_BAR_SPACE, paddingTop: 6, alignItems: "center" }}>
          <View style={{
            width: "100%", maxWidth: 608, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 18,
            paddingLeft: 16, backgroundColor: artworkBackdrop("#2B1D3A", "#4A3A5C"),
          }}>
            <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
              style={{ flex: 1, paddingVertical: 14, fontFamily: "DMSans_500Medium", fontSize: 14.5, lineHeight: 20, color: "#FFFFFF" }}>{message}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Dismiss message" onPress={onDismiss}
              style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}>
              <Icon name="close" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>
      )}
      {footer}
    </View>
  );
}

/** First load and failure states, so a page never shows zeros it has not checked. */
export function AdminLoad({ loading, failed, onRetry }: { loading: boolean; failed: string; onRetry: () => void }) {
  if (failed) return (
    <View style={{ gap: 14, paddingVertical: 24, alignItems: "center" }}>
      <Text accessibilityRole="alert" style={[T.body(), { textAlign: "center" }]}>{failed}</Text>
      <AdminButton title="Try again" quiet onPress={onRetry} />
    </View>
  );
  return loading ? <View style={{ paddingVertical: 60 }}><ActivityIndicator accessibilityLabel="Loading" color={C.purple} /></View> : null;
}

export function AdminButton({ title, onPress, quiet = false, danger = false, disabled = false }: {
  title: string; onPress: () => void; quiet?: boolean; danger?: boolean; disabled?: boolean;
}) {
  const color = danger ? toneColor("bad") : quiet ? C.purple : "#FFFFFF";
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 52, borderRadius: 26, paddingHorizontal: 24, paddingVertical: 12, alignItems: "center", justifyContent: "center",
        borderWidth: 1.5, borderColor: quiet || danger ? artworkBackdrop("#D9C8E4", "#6F5A88") : "transparent",
        backgroundColor: quiet || danger ? "transparent" : themeAction("#7B37A6"),
        opacity: disabled ? 0.42 : pressed ? 0.78 : 1,
      })}>
      <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 16, color, textAlign: "center" }}>{title}</Text>
    </Pressable>
  );
}

/** A plain text action for things people rarely need. */
export function AdminLink({ title, icon, onPress, danger = false, disabled = false }: {
  title: string; icon?: string; onPress: () => void; danger?: boolean; disabled?: boolean;
}) {
  const color = danger ? toneColor("bad") : C.purple;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", gap: 7, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.42 : pressed ? 0.6 : 1 })}>
      {icon && <Icon name={icon} size={19} color={color} />}
      <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color }}>{title}</Text>
    </Pressable>
  );
}

export function AdminGroup({ title, children }: { title?: string; children: React.ReactNode }) {
  const rows = React.Children.toArray(children).filter(Boolean);
  if (!rows.length) return null;
  return (
    <View style={{ gap: 9 }}>
      {title && <Text accessibilityRole="header" style={T.heading()}>{title}</Text>}
      <View style={{ borderRadius: 22, borderWidth: 1, borderColor: themeBorder("#EDE5F1"), backgroundColor: themeBackground("#FFFFFF"), overflow: "hidden" }}>
        {rows.map((row, index) => (
          <View key={index} style={index ? { borderTopWidth: 1, borderTopColor: themeBorder("#F1EBF4") } : undefined}>{row}</View>
        ))}
      </View>
    </View>
  );
}

export function Initials({ name, size = 42 }: { name: string; size?: number }) {
  const letters = name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("") || "?";
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{
      width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center",
      backgroundColor: artworkBackdrop("#F1E7F7", "#453556"),
    }}>
      <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: size * 0.35, color: C.purple }}>{letters}</Text>
    </View>
  );
}

export function AdminRow({ title, detail, lines = 2, note, tone = "plain", count, person, dot = false, onPress, open, children }: {
  title: string; detail?: string; lines?: number; note?: string; tone?: Tone; count?: number;
  /** Shows initials in front of the row. */
  person?: string; dot?: boolean; onPress?: () => void;
  /** Set for rows that open in place. */
  open?: boolean; children?: React.ReactNode;
}) {
  const expands = open !== undefined;
  const content = (
    <View style={{ minHeight: 62, flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 16, paddingVertical: 12 }}>
      {person !== undefined && <Initials name={person} />}
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
          {dot && <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: artworkBackdrop("#A04CCB", "#D5B1ED") }} />}
          <Text style={[T.row(), { flexShrink: 1 }]}>{title}</Text>
        </View>
        {Boolean(detail) && <Text numberOfLines={lines} style={T.small()}>{detail}</Text>}
      </View>
      {Boolean(note) && <Text style={{ maxWidth: 120, textAlign: "right", fontFamily: "DMSans_500Medium", fontSize: 13.5, color: toneColor(tone) }}>{note}</Text>}
      {count !== undefined && (
        <Text style={{ fontFamily: "Lora_500Medium", fontSize: 22, color: tone === "plain" ? C.ink : toneColor(tone) }}>{count}</Text>
      )}
      {onPress && <Icon name={expands ? (open ? "chevron-up" : "chevron-down") : "chevron-forward"} size={17} color={themeForeground("#A092A6")} />}
    </View>
  );
  return (
    <View>
      {onPress ? (
        <Pressable accessibilityRole="button" onPress={onPress}
          accessibilityLabel={[dot ? "New" : "", title, detail, note, count].filter((part) => part !== undefined && part !== "").join(". ")}
          accessibilityState={expands ? { expanded: open } : undefined}
          style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}>{content}</Pressable>
      ) : content}
      {(!expands || open) && children ? <View style={{ paddingHorizontal: 16, paddingBottom: 18, gap: 14 }}>{children}</View> : null}
    </View>
  );
}

export function AdminSegments<K extends string>({ options, value, onChange }: {
  options: Array<{ key: K; label: string }>; value: K; onChange: (next: K) => void;
}) {
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 4, padding: 4, borderRadius: 25, backgroundColor: themeSurface("#F3ECF9") }}>
      <TabIndicator index={options.findIndex((option) => option.key === value)} count={options.length} gap={4} inset={4}
        style={{ top: 4, bottom: 4, borderRadius: 21, backgroundColor: artworkBackdrop("#FFFFFF", "#65497F") }} />
      {options.map((option) => (
        <Pressable key={option.key} accessibilityRole="tab" accessibilityState={{ selected: option.key === value }} onPress={() => onChange(option.key)}
          style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 }}>
          <Text numberOfLines={1} style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14.5, color: option.key === value ? C.ink : themeForeground("#6C6580") }}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function AdminChoices<K extends string>({ label, options, isOn, onPress, multiple = false, disabled }: {
  label: string; options: Array<{ key: K; label: string; disabled?: boolean }>;
  isOn: (key: K) => boolean; onPress: (key: K) => void; multiple?: boolean; disabled?: boolean;
}) {
  return (
    <View accessibilityLabel={label} style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map((option) => {
        const on = isOn(option.key);
        const off = disabled || option.disabled;
        return (
          <Pressable key={option.key} disabled={off} onPress={() => onPress(option.key)}
            accessibilityRole={multiple ? "checkbox" : "radio"} accessibilityState={multiple ? { checked: on, disabled: off } : { selected: on, disabled: off }}
            style={{
              minHeight: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: "center", borderWidth: 1.5,
              borderColor: on ? C.purple : themeBorder("#E3D8E9"), backgroundColor: on ? themeSurface("#F3ECF9") : "transparent", opacity: off && !on ? 0.42 : 1,
            }}>
            <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14, color: on ? C.purple : themeForeground("#6C6580") }}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const inputStyle = (multiline: boolean) => ({
  minHeight: multiline ? 112 : 52, borderRadius: 18, borderWidth: 1, borderColor: themeBorder("#DDD1E4"),
  backgroundColor: themeBackground("#FFFFFF"), paddingHorizontal: 16, paddingVertical: 13,
  fontFamily: "DMSans_400Regular", fontSize: 16, color: C.ink,
});

export function AdminField({ label, value, onChange, multiline = false, email = false, url = false, editable = true, hint }: {
  label: string; value: string; onChange: (value: string) => void; multiline?: boolean; email?: boolean; url?: boolean; editable?: boolean; hint?: string;
}) {
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 14.5, color: C.ink }}>{label}</Text>
      <TextInput accessibilityLabel={label} accessibilityHint={hint} value={value} onChangeText={onChange} editable={editable} multiline={multiline}
        keyboardType={email ? "email-address" : url ? "url" : "default"} autoCapitalize={email || url ? "none" : undefined} autoCorrect={email || url ? false : undefined}
        textAlignVertical={multiline ? "top" : "center"} style={[inputStyle(multiline), !editable && { opacity: 0.7 }]} />
      {hint && <Text style={T.small()}>{hint}</Text>}
    </View>
  );
}

export function AdminSearch({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <View style={{ justifyContent: "center" }}>
      <TextInput accessibilityLabel={placeholder} value={value} onChangeText={onChange} placeholder={placeholder} autoCapitalize="none" returnKeyType="search"
        placeholderTextColor={themeForeground("#7F788E")} style={[inputStyle(false), { paddingLeft: 44, borderRadius: 26 }]} />
      <View pointerEvents="none" style={{ position: "absolute", left: 16 }}><Icon name="search-outline" size={19} color={themeForeground("#7F788E")} /></View>
    </View>
  );
}

export function AdminEmpty({ title, body }: { title: string; body?: string }) {
  return (
    <View style={{ alignItems: "center", gap: 6, paddingVertical: 34, paddingHorizontal: 20 }}>
      <Icon name="checkmark-circle-outline" size={34} color={toneColor("good")} />
      <Text style={[T.heading(), { textAlign: "center" }]}>{title}</Text>
      {Boolean(body) && <Text style={[T.body(), { textAlign: "center" }]}>{body}</Text>}
    </View>
  );
}

/** Asks once, in place, before anything that is hard to undo. */
export function AdminConfirm({ question, confirm, onConfirm, onCancel, danger = false, disabled }: {
  question: string; confirm: string; onConfirm: () => void; onCancel: () => void; danger?: boolean; disabled?: boolean;
}) {
  return (
    <View style={{ borderRadius: 18, padding: 16, gap: 14, backgroundColor: themeSurface("#F6F0FA") }}>
      <Text accessibilityRole="alert" style={[T.body(), { color: C.ink }]}>{question}</Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={{ flex: 1 }}><AdminButton title="Cancel" quiet disabled={disabled} onPress={onCancel} /></View>
        <View style={{ flex: 1 }}><AdminButton title={confirm} danger={danger} disabled={disabled} onPress={onConfirm} /></View>
      </View>
    </View>
  );
}

export function AdminCheck({ done, children, detail }: { done: boolean; children: string; detail?: string }) {
  return (
    <View accessible accessibilityLabel={`${children}, ${done ? "done" : "not done"}${detail ? ". " + detail : ""}`} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start" }}>
      <Icon name={done ? "checkmark-circle" : "ellipse-outline"} size={23} color={done ? toneColor("good") : themeForeground("#A79DB2")} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: done ? "DMSans_400Regular" : "DMSans_600SemiBold", fontSize: 15.5, lineHeight: 23, color: C.ink }}>{children}</Text>
        {Boolean(detail) && <Text style={T.small()}>{detail}</Text>}
      </View>
    </View>
  );
}

export function AdminNote({ children }: { children: React.ReactNode }) {
  return <Text style={T.small()}>{children}</Text>;
}
