import React, { useEffect, useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../navigation";
import { useCare } from "../store";
import { loadPublishedGuides, type ClinicalContentRecord } from "../clinicalContent";
import { ConditionArtwork } from "../components/ConditionArtwork";
import { matchesFocus } from "../conditionJourney";
import { conditionTopics, referencesForCondition, type Reference } from "../conditionReferences";
import { featuredGuides, learnCategory } from "../learnPresentation";
import { specialists } from "../content";
import { Button, C, Card, Icon, Page, Row, S, Section, Txt } from "../ui";
import { themeBackground, themeBorder, themeForeground, themeSurface } from "../themeColors";
import { useNav } from "./MainScreens";

/** A health category page: published condition guides plus independent references. */
export function LearnCategoryScreen({ route }: NativeStackScreenProps<RootStack, "LearnCategory">) {
  const n = useNav();
  const { state } = useCare();
  const focus = route.params.focus;
  const category = learnCategory(focus);
  const [guides, setGuides] = useState<ClinicalContentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function refresh() {
      setLoading(true);
      setMessage("");
      try {
        const records = await loadPublishedGuides();
        if (active) setGuides(records);
      } catch (error) {
        if (!active) return;
        setGuides([]);
        setMessage(error instanceof Error ? error.message : "We could not load the published guides.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void refresh();
    return () => { active = false; };
  }, [focus]);

  if (!category) {
    return (
      <Page>
        <Text accessibilityRole="header" style={S.h2}>This category is not available.</Text>
        <Button title="Back to Learn" secondary onPress={() => n.goBack()} />
      </Page>
    );
  }

  const conditions = guides.filter((guide) => guide.category === "Condition guide" && matchesFocus(guide, [focus]));
  const topics = conditionTopics.filter((topic) => category.topicIds.includes(topic.id) && !guides.some((guide) => guide.id === topic.id));
  const featured = featuredGuides(conditions);
  const references: Reference[] = [];
  for (const id of category.topicIds) {
    for (const item of referencesForCondition(id)) {
      if (!references.some((existing) => existing.url === item.url)) references.push(item);
    }
  }
  const specialist = specialists[category.specialistIndex];
  const openReference = (url: string) => Linking.openURL(url).catch(() => setMessage("The source could not open. Please try again."));

  const tile = (item: { id: string; title: string; icon: string; readTime?: string }, external: boolean) => (
    <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={"Open " + item.title}
      onPress={() => n.navigate("Guide", { id: item.id })}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 22, borderWidth: 1,
        borderColor: themeBorder("#EEE8F0"), backgroundColor: themeBackground(C.white), opacity: pressed ? 0.78 : 1 })}>
      <ConditionArtwork id={item.id} title={item.title} icon={item.icon} size={60} tint={category.tint} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={[S.h3, { fontSize: 16 }]}>{item.title}</Text>
        <Text style={S.small}>{external ? "Trusted external learning & care tools" : item.readTime}</Text>
        {!external && <Text style={[S.small, { color: themeForeground("#74328F") }]}>Learn · Track · Plan</Text>}
      </View>
      <Icon name={state.saved.includes(item.id) ? "bookmark" : "chevron-forward"} size={19} />
    </Pressable>
  );

  return (
    <Page>
      <View style={{ marginHorizontal: -20, marginTop: -18, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 22, gap: 10,
        borderBottomLeftRadius: 34, borderBottomRightRadius: 34, backgroundColor: themeSurface(category.tint) }}>
        <View style={{ alignItems: "center" }}>
          <ConditionArtwork id={category.artworkKey} title={category.title} size={160} bare />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: themeBackground(C.white) }}>
            <Text style={[S.small, { fontFamily: "DMSans_600SemiBold", color: C.ink }]}>{loading ? "Loading guides…" : conditions.length + (conditions.length === 1 ? " published guide" : " published guides")}</Text>
          </View>
          <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: themeBackground(C.white) }}>
            <Text style={[S.small, { fontFamily: "DMSans_600SemiBold", color: C.ink }]}>{category.specialistRole}</Text>
          </View>
        </View>
        <Text style={[S.eyebrow, { color: themeForeground(category.accent) }]}>HEALTH CATEGORY</Text>
        <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 30, lineHeight: 36, color: C.ink }}>{category.title}</Text>
        <Txt>{category.conditions}</Txt>
      </View>

      {!!featured.beFast && (
        <Card onPress={() => n.navigate("Guide", { id: featured.beFast!.id })} label="Learn B.E. F.A.S.T."
          style={{ backgroundColor: "#8C2342", borderColor: "#8C2342", borderRadius: 24, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 11, letterSpacing: 1.6, color: "#FFD5DE" }}>STROKE AWARENESS · INTERACTIVE</Text>
            <Text style={{ fontFamily: "Lora_500Medium", fontSize: 22, lineHeight: 28, color: "#FFFFFF" }}>Learn B.E. F.A.S.T.</Text>
          </View>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: themeBackground(C.white), alignItems: "center", justifyContent: "center" }}>
            <Icon name="play" size={18} color="#8C2342" />
          </View>
        </Card>
      )}
      {!!featured.zones && (
        <Card onPress={() => n.navigate("Guide", { id: featured.zones!.id })} label="Open the action guide" style={{ borderRadius: 24, gap: 10 }}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {["#24986E", "#E3A72F", "#C83B3B"].map((color) => <View key={color} style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: color }} />)}
          </View>
          <Text style={S.h3}>Action guide: green, yellow and red zones</Text>
          <Text style={S.small}>{featured.zones.title}</Text>
        </Card>
      )}

      <Section title="Conditions" />
      {loading ? <Card><ActivityIndicator color={C.purple} /><Txt>Loading published guides…</Txt></Card> : <View style={{ gap: 10 }}>
        {conditions.map((guide) => tile(guide, false))}
        {topics.map((topic) => tile(topic, true))}
        {!conditions.length && !topics.length && <Card><Text style={S.h3}>Guides are on their way</Text><Txt>Guides appear here after clinical review and publication.</Txt></Card>}
      </View>}
      {Boolean(message) && <Card style={{ backgroundColor: themeSurface(C.redBg) }}><Text accessibilityRole="alert" style={S.body}>{message}</Text></Card>}

      <Card onPress={() => n.navigate("Specialist", { index: category.specialistIndex })} label={"Your specialist: " + specialist[0]}
        style={{ borderRadius: 24, backgroundColor: themeSurface(category.tint), flexDirection: "row", alignItems: "center", gap: 14 }}>
        <ConditionArtwork id={specialist[0]} title={specialist[1]} size={60} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[S.eyebrow, { color: themeForeground(category.accent) }]}>YOUR SPECIALIST</Text>
          <Text style={S.h3}>{category.specialistRole}</Text>
          <Text style={S.small}>{specialist[1]}</Text>
        </View>
        <Icon name="chevron-forward" size={19} />
      </Card>

      {references.length > 0 && <>
        <Section title="Trusted organizations" />
        <Card style={{ borderRadius: 22, paddingVertical: 6, gap: 0 }}>
          {references.slice(0, 5).map((item, index) => (
            <Pressable key={item.url} accessibilityRole="link" accessibilityLabel={"Open resource: " + item.label} onPress={() => void openReference(item.url)}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12,
                borderTopWidth: index ? 1 : 0, borderTopColor: themeBorder("#EEE8F0"), opacity: pressed ? 0.75 : 1 })}>
              <Text style={[S.body, { flex: 1, color: C.ink }]}>{item.label}</Text>
              <Icon name="open-outline" size={18} />
            </Pressable>
          ))}
        </Card>
      </>}

      <Row title="Ask EnVizion Assistant" subtitle="Explanations from published guides" icon="sparkles-outline" onPress={() => n.navigate("Assistant")} />
      <Row title="Doctor Visit Companion" subtitle="Prepare questions for your next appointment" icon="clipboard-outline" onPress={() => n.navigate("DoctorVisitCompanion")} />
      <Txt style={S.small}>Education and care organization do not replace an individualized care plan or emergency services.</Txt>
    </Page>
  );
}
