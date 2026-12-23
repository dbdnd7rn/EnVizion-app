import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../navigation";
import { loadPublishedGuides, type ClinicalContentRecord } from "../clinicalContent";
import { ChoiceRow, ConditionPicker, OrganPanel, PanelTile } from "../components/LearnSteps";
import { MainTabBar } from "../components/MainTabBar";
import { conditionTopics } from "../conditionReferences";
import { areaConditions, learnCategory } from "../learnPresentation";
import { TabPanel } from "../navigationMotion";
import { Button, C, Page, S } from "../ui";
import { themeForeground } from "../themeColors";
import { useNav } from "./MainScreens";

const pickerTints = ["#FFF0F1", "#EEF3FB", "#F3ECF9", "#FFF3DE", "#EAF4EF"];

/** Choose one condition in a health area, then what to do about it. The guide itself continues the steps. */
export function LearnCategoryScreen({ route }: NativeStackScreenProps<RootStack, "LearnCategory">) {
  const n = useNav();
  const category = learnCategory(route.params.focus);
  const [guides, setGuides] = useState<ClinicalContentRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>();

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

  const conditions = areaConditions(guides, conditionTopics, category);
  const index = Math.max(0, conditions.findIndex((item) => item.id === selectedId));
  const selected = conditions[index];
  const { accent } = category;

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <Page>
        <View style={{ gap: 4 }}>
          <Text style={[S.eyebrow, { color: themeForeground(accent) }]}>{category.title}</Text>
          <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 30, lineHeight: 37, color: C.ink }}>Which condition?</Text>
        </View>
        <ConditionPicker conditions={conditions} selectedId={selected.id} tints={pickerTints} accent={accent} onSelect={setSelectedId} />
        <OrganPanel id={selected.id} title={selected.title} tint={category.tint} detailed
          footer={
            <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
              <PanelTile icon="medkit-outline" hint="Your specialist" title={category.specialistRole} accent={accent}
                onPress={() => n.navigate("Specialist", { index: category.specialistIndex })} />
              <PanelTile icon="sparkles-outline" hint="Have a question?" title="Ask the Assistant" accent={accent}
                onPress={() => n.navigate("Assistant")} />
            </View>
          }>
          <TabPanel value={selected.id} style={{}}>
            <View accessibilityLiveRegion="polite" style={{ gap: 3, paddingBottom: 4 }}>
              <Text style={[S.eyebrow, { color: themeForeground(accent) }]}>{index + 1} of {conditions.length} topics</Text>
              <Text accessibilityRole="header" style={[S.h3, { fontSize: 18, lineHeight: 25 }]}>{selected.title}</Text>
            </View>
            <ChoiceRow icon="book-outline" accent={accent} title="Learn" hint="Understand the condition" label={"Learn about " + selected.title}
              onPress={() => n.navigate("Guide", { id: selected.id, step: "Learn" })} />
            <ChoiceRow icon="pulse-outline" accent={accent} title="Track" hint="Keep a record of changes" divider label={"Track " + selected.title}
              onPress={() => n.navigate("Guide", { id: selected.id, step: "Track" })} />
            <ChoiceRow icon="calendar-outline" accent={accent} title="Plan" hint="Organize the care ahead" divider label="Plan: open the daily care plan"
              onPress={() => n.navigate("CarePlan")} />
          </TabPanel>
        </OrganPanel>
      </Page>
      <MainTabBar active="Library" />
    </View>
  );
}
