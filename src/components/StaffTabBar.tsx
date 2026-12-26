import React, { useEffect, useState } from "react";
import { Keyboard, Platform, Pressable, Text, View } from "react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import type { StaffTabs } from "../navigation";
import { artworkBackdrop } from "../themeColors";
import { useAppearance } from "../appearance";
import { Icon } from "../ui";

const tabs: Record<keyof StaffTabs, { label: string; icon: string }> = {
  StaffToday: { label: "Today", icon: "sunny" },
  StaffInbox: { label: "Inbox", icon: "chatbubble" },
  StaffPeople: { label: "People", icon: "people" },
  StaffGuides: { label: "Guides", icon: "book" },
  StaffMore: { label: "More", icon: "menu" },
};

/** One floating bar for the staff side. The open tab shows its name. */
export function StaffTabBar({ state, navigation }: BottomTabBarProps) {
  useAppearance();
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web") return;
    const show = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  if (typing) return null;
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingBottom: 18, alignItems: "center" }}>
      <View accessibilityRole="tablist" style={{
        width: "100%", maxWidth: 440, height: 66, borderRadius: 33, padding: 7, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
        backgroundColor: artworkBackdrop("#1B1030", "#3A2B4A"),
        shadowColor: "#1B1030", shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8,
      }}>
        {state.routes.map((route, index) => {
          const tab = tabs[route.name as keyof StaffTabs];
          const focused = state.index === index;
          const color = focused ? "#1B1030" : "#E6DDF0";
          return (
            <Pressable key={route.key} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{ selected: focused }}
              onPress={() => {
                const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
              }}
              style={({ pressed }) => ({
                height: 52, minWidth: 52, borderRadius: 26, paddingHorizontal: focused ? 18 : 0, flexDirection: "row", gap: 8,
                alignItems: "center", justifyContent: "center", backgroundColor: focused ? "#FFFFFF" : "transparent", opacity: pressed ? 0.7 : 1,
              })}>
              <Icon name={tab.icon + (focused ? "" : "-outline")} size={23} color={color} />
              {focused && <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: "DMSans_700Bold", fontSize: 15, color }}>{tab.label}</Text>}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
