import React, { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { C, Icon, S } from "../ui";
import { conditionShortName } from "../learnPresentation";
import { themeBackground, themeBorder, themeForeground, themeIconSurface, themeSurface } from "../themeColors";
import { ConditionArtwork } from "./ConditionArtwork";

/** One large organ with a card of choices on top. Shared by every Learn choice screen. */
export function OrganPanel({ id, title, icon, tint, size = 190, detailed, footer, children }: {
  id: string; title: string; icon?: string; tint: string; size?: number; detailed?: boolean;
  /** Shown under the card, inside the same panel. */
  footer?: React.ReactNode; children: React.ReactNode;
}) {
  return (
    <View style={{ borderRadius: 30, padding: 12, paddingTop: 6, backgroundColor: themeSurface(tint) }}>
      <View style={{ alignItems: "center" }}>
        <ConditionArtwork id={id} title={title} icon={icon} size={size} detailed={detailed} bare />
      </View>
      <View style={{ marginTop: -30, borderRadius: 24, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 6,
        backgroundColor: themeBackground(C.white), borderWidth: 1, borderColor: themeBorder("#EEE8F0") }}>
        {children}
      </View>
      {footer}
    </View>
  );
}

/** Every condition in an area as a drawing. One is always chosen, and the rest stay one tap away. */
export function ConditionPicker({ conditions, selectedId, tints, accent, onSelect }: {
  conditions: { id: string; title: string }[]; selectedId: string; tints: string[]; accent: string; onSelect: (id: string) => void;
}) {
  const { width, fontScale } = useWindowDimensions();
  // Five names fit side by side on a phone, but not on a very small one or with large text.
  const columns = Math.min(conditions.length, width < 350 || fontScale > 1.2 ? 3 : 5);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Which condition?" style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", rowGap: 14, marginHorizontal: -8 }}>
      {conditions.map((condition, index) => {
        const selected = condition.id === selectedId;
        const tint = tints[index % tints.length];
        return (
          <Pressable key={condition.id} accessibilityRole="radio" accessibilityLabel={condition.title} accessibilityState={{ checked: selected }}
            onPress={() => onSelect(condition.id)}
            style={({ pressed }) => ({ width: `${100 / columns}%`, alignItems: "center", gap: 7, paddingHorizontal: 1, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ width: 58, height: 58, borderRadius: 29, borderWidth: 2, alignItems: "center", justifyContent: "center",
              borderColor: selected ? themeForeground(accent) : "transparent", backgroundColor: selected ? themeBackground("#FFFFFF") : themeIconSurface(tint) }}>
              <ConditionArtwork id={condition.id} title={condition.title} size={50} detailed bare />
            </View>
            <Text numberOfLines={2} style={{ fontFamily: selected ? "DMSans_700Bold" : "DMSans_500Medium", fontSize: 12, lineHeight: 16, letterSpacing: -0.1, textAlign: "center",
              color: selected ? themeForeground(accent) : themeForeground("#625F78") }}>{conditionShortName(condition)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small shortcut that sits under an organ panel's card. */
export function PanelTile({ icon, hint, title, accent, onPress }: { icon: string; hint: string; title: string; accent: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={hint + " " + title} onPress={onPress}
      style={({ pressed }) => ({ flex: 1, minWidth: 0, minHeight: 60, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 7, paddingVertical: 8,
        borderRadius: 20, borderWidth: 1, borderColor: themeBorder("#EEE8F0"), backgroundColor: themeBackground("#FFFFFF"), opacity: pressed ? 0.7 : 1 })}>
      <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: themeIconSurface(C.lavender) }}>
        <Icon name={icon} size={16} color={themeForeground(accent)} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[S.small, { fontSize: 11, lineHeight: 15 }]}>{hint}</Text>
        <Text style={[S.h3, { fontSize: 12.5, lineHeight: 17, letterSpacing: -0.2 }]}>{title}</Text>
      </View>
    </Pressable>
  );
}

/** A single large choice. Give it a number when the choices are steps to follow in order. */
export function ChoiceRow({ title, hint, number, icon, accent = "#74328F", divider, label, onPress }: {
  title: string; hint?: string; number?: number; icon?: string; accent?: string; divider?: boolean; label?: string; onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label ?? title} onPress={onPress}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 13, minHeight: number ? 68 : 58, paddingVertical: 10,
        borderTopWidth: divider ? 1 : 0, borderTopColor: themeBorder("#EEE8F0"), opacity: pressed ? 0.65 : 1 })}>
      {!!number && <View style={{ width: 38, height: 38, borderRadius: 19, borderWidth: 2, borderColor: themeForeground(accent), alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 16, color: themeForeground(accent) }}>{number}</Text>
      </View>}
      {!!icon && <View style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: themeIconSurface(C.lavender), alignItems: "center", justifyContent: "center" }}>
        <Icon name={icon} size={19} color={themeForeground(accent)} />
      </View>}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[S.h3, { fontSize: 17 }]}>{title}</Text>
        {!!hint && <Text style={[S.small, { fontSize: 13 }]}>{hint}</Text>}
      </View>
      <Icon name="chevron-forward" size={18} />
    </Pressable>
  );
}

/** Where the caregiver is in the guide's two steps. */
export function StepHeader({ step, total, condition, title, hint, accent = "#74328F" }: {
  step: number; total: number; condition: string; title: string; hint: string; accent?: string;
}) {
  return (
    <View style={{ gap: 12 }}>
      <View accessible accessibilityRole="progressbar" accessibilityLabel={"Step " + step + " of " + total}
        accessibilityValue={{ min: 0, max: total, now: step }} style={{ flexDirection: "row", gap: 6 }}>
        {Array.from({ length: total }, (_, index) => (
          <View key={index} style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: index < step ? themeForeground(accent) : themeSurface(C.lavender) }} />
        ))}
      </View>
      <View style={{ gap: 2 }}>
        <Text style={[S.small, { fontFamily: "DMSans_600SemiBold", fontSize: 13, color: themeForeground(accent) }]}>Step {step} of {total} · {condition}</Text>
        <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 32, lineHeight: 39, color: C.ink }}>{title}</Text>
        <Text style={[S.body, { fontSize: 15 }]}>{hint}</Text>
      </View>
    </View>
  );
}

/** Keeps extra tools one tap away without crowding the step. */
export function MoreOptions({ title, icon, children }: { title: string; icon: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen((value) => !value)}
        style={({ pressed }) => ({ minHeight: 52, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, borderRadius: 18,
          backgroundColor: themeSurface(C.lavender), opacity: pressed ? 0.75 : 1 })}>
        <Icon name={icon} size={19} />
        <Text style={[S.h3, { flex: 1, fontSize: 14 }]}>{title}</Text>
        <Icon name={open ? "chevron-up" : "chevron-down"} size={18} />
      </Pressable>
      {open && children}
    </View>
  );
}

/** Stays on every step, so urgent help is never behind another choice. */
export function EmergencyLink({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Sudden or severe symptoms? Get emergency help" onPress={onPress}
      style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, opacity: pressed ? 0.7 : 1 })}>
      <Icon name="alert-circle-outline" size={18} color={C.rose} />
      <Text style={[S.small, { fontSize: 13, color: C.ink }]}>Sudden or severe symptoms? <Text style={{ fontFamily: "DMSans_700Bold", color: C.rose }}>Get emergency help</Text></Text>
    </Pressable>
  );
}
