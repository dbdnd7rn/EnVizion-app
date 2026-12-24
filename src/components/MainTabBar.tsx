import React from "react";
import { Pressable, Text, View, useWindowDimensions, type ViewStyle } from "react-native";
import { useAppearance } from "../appearance";
import type { Tabs } from "../navigation";
import { TabIndicator } from "../navigationMotion";
import { useNav } from "../screens/MainScreens";
import { C, Icon } from "../ui";

/** The caregiver tabs. App.tsx and the bar below share these, so the two always look the same. */
export const mainTabs = [
  { name: "Home", label: "Home", icon: "home" },
  { name: "Toolkit", label: "Care", icon: "grid" },
  { name: "Library", label: "Learn", icon: "book" },
  { name: "Support", label: "Support", icon: "heart" },
] as const satisfies readonly { name: keyof Tabs; label: string; icon: string }[];

export type MainTab = typeof mainTabs[number]["name"];

export function mainTabIcon(name: string, focused: boolean) {
  const icon = mainTabs.find((tab) => tab.name === name)?.icon ?? "ellipse";
  return focused ? icon : icon + "-outline";
}

export const mainTabLabelStyle = { fontFamily: "DMSans_600SemiBold", fontSize: 10, marginTop: 2 };
export const mainTabInactiveColor = (dark: boolean) => (dark ? "#ACA3BB" : "#8A8494");
export const mainTabBarStyle = (dark: boolean) => ({
  backgroundColor: dark ? "#24202D" : "#FFFFFF",
  borderTopWidth: 1,
  borderTopColor: dark ? "#403749" : "#F0E9F1",
  height: 78,
  paddingTop: 8,
  paddingBottom: 12,
  shadowColor: dark ? "#000000" : "#2E2135",
  shadowOpacity: 0.035,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: -3 },
  elevation: 5,
}) satisfies ViewStyle;

/** Keeps the main tabs in reach on a page that opens above them. */
export function MainTabBar({ active }: { active: MainTab }) {
  const n = useNav();
  const { dark } = useAppearance();
  const { width } = useWindowDimensions();
  const wide = width >= 768;
  return (
    <View accessibilityRole="tablist" style={[mainTabBarStyle(dark), { flexDirection: "row" }]}>
      <TabIndicator index={mainTabs.findIndex((tab) => tab.name === active)} count={mainTabs.length}
        style={{ top: 0, width: 34, height: 3, borderRadius: 2, backgroundColor: C.purple }} />
      {mainTabs.map((tab) => {
        const focused = tab.name === active;
        const color = focused ? C.purple : mainTabInactiveColor(dark);
        return (
          <Pressable key={tab.name} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: focused }}
            onPress={() => n.popTo("Main", { screen: tab.name })}
            style={{ flex: 1, paddingVertical: 7, alignItems: "center", justifyContent: wide ? "center" : "flex-start", flexDirection: wide ? "row" : "column", gap: wide ? 8 : 0 }}>
            <View style={{ height: 28, alignItems: "center", justifyContent: "center" }}>
              <Icon name={mainTabIcon(tab.name, focused)} color={color} size={23} />
            </View>
            <Text numberOfLines={1} style={[mainTabLabelStyle, { color }]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
