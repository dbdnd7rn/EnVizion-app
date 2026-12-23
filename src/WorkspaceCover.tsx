import React, { createContext, useContext } from "react";
import { Image, View } from "react-native";
import { C } from "./ui";

export function StartupMark() {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Opening EnVizion Life"
      style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.paper }}>
      <Image source={require("../assets/envizion-original.png")} resizeMode="contain"
        style={{ width: 220, height: 140, maxWidth: "80%" }} />
    </View>
  );
}

// Keep the navigator and form state mounted, but never expose them during
// verification. Native modals render outside this view and also use this flag.
const Covered = createContext(false);
export const useWorkspaceCovered = () => useContext(Covered);

export function WorkspaceCover({ checking, children }: {
  checking: boolean;
  children: React.ReactNode;
}) {
  const hidden = useWorkspaceCovered() || checking;
  return (
    <Covered.Provider value={hidden}>
      <View style={{ flex: 1, display: hidden ? "none" : "flex" }}
        pointerEvents={hidden ? "none" : "auto"}
        accessibilityElementsHidden={hidden}
        importantForAccessibility={hidden ? "no-hide-descendants" : "auto"}>
        {children}
      </View>
      {checking && <StartupMark />}
    </Covered.Provider>
  );
}
