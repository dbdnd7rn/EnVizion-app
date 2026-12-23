import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../navigation";
import { loadPublishedGuides, type ClinicalContentRecord } from "../clinicalContent";
import { ChoiceRow, OrganPanel } from "../components/LearnSteps";
import { conditionTopics } from "../conditionReferences";
import { areaConditions, learnCategory } from "../learnPresentation";
import { Button, C, Page, S } from "../ui";
import { themeForeground } from "../themeColors";
import { useNav } from "./MainScreens";

/** Choose one condition in a health area. The guide itself continues the steps. */
export function LearnCategoryScreen({ route }: NativeStackScreenProps<RootStack, "LearnCategory">) {
  const n = useNav();
  const category = learnCategory(route.params.focus);
  const [guides, setGuides] = useState<ClinicalContentRecord[]>([]);

  // The catalog already lists every condition, so a failed load still leaves working choices.
  // Each guide reports its own loading problem when it is opened.
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const records = await loadPublishedGuides();
        if (active) setGuides(records);
      } catch {
        if (active) setGuides([]);
      }
    }
    void refresh();
    return () => { active = false; };
  }, []);

  if (!category) {
    return (
      <Page>
        <Text accessibilityRole="header" style={S.h2}>This category is not available.</Text>
        <Button title="Back to Learn" secondary onPress={() => n.goBack()} />
      </Page>
    );
  }

  return (
    <Page>
      <View style={{ gap: 4 }}>
        <Text style={[S.eyebrow, { color: themeForeground(category.accent) }]}>{category.title}</Text>
        <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 30, lineHeight: 37, color: C.ink }}>Which condition?</Text>
      </View>
      <OrganPanel id={category.artworkKey} title={category.title} tint={category.tint}>
        {areaConditions(guides, conditionTopics, category).map((item, index) => (
          <ChoiceRow key={item.id} title={item.title} hint={item.readTime} divider={index > 0} label={"Open " + item.title}
            onPress={() => n.navigate("Guide", { id: item.id })} />
        ))}
      </OrganPanel>
    </Page>
  );
}
