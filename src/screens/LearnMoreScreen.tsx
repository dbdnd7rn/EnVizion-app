import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootStack } from "../navigation";
import { loadPublishedGuides, type ClinicalContentRecord } from "../clinicalContent";
import { everydayTopics, featuredGuides } from "../learnPresentation";
import { Button, C, Card, Icon, Page, Row, S, Txt } from "../ui";
import { ChoiceRow } from "../components/LearnSteps";
import { themeBackground, themeBorder, themeIconSurface } from "../themeColors";
import { useNav } from "./MainScreens";

/** Everything in Learn that is not a condition: everyday topics, specialists, references and visit support. */
export function LearnMoreScreen({ route }: NativeStackScreenProps<RootStack, "LearnMore">) {
  const n = useNav();
  const [guides, setGuides] = useState<ClinicalContentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const topicId = route.params?.topic;

  useEffect(() => {
    let active = true;
    loadPublishedGuides()
      .then((records) => { if (active) setGuides(records); })
      .catch(() => { if (active) setMessage("We could not load the published guides. Please check your connection."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  if (topicId) {
    const topic = everydayTopics.find((item) => item.id === topicId);
    const matching = guides.filter((guide) => topic
      ? (guide.title + " " + guide.category + " " + guide.description + " " + guide.id).toLowerCase().includes(topic.term)
      : guide.category !== "Condition guide");
    return (
      <Page>
        <Title>{topic?.title ?? "Caregiver guides"}</Title>
        {loading && <ActivityIndicator color={C.purple} />}
        {matching.map((guide) => (
          <Row key={guide.id} title={guide.title} subtitle={guide.readTime} icon={guide.icon} onPress={() => n.navigate("Guide", { id: guide.id })} />
        ))}
        {!loading && !matching.length && <Card>
          <Text style={S.h3}>No guides here yet</Text>
          <Txt>{message || "Guides appear here after clinical review and publication."}</Txt>
        </Card>}
        {topic
          ? <Button title={topic.tool} icon={topic.icon} secondary={matching.length > 0} onPress={() => n.navigate(topic.route)} />
          : null}
      </Page>
    );
  }

  const featured = featuredGuides(guides);
  const caregiverGuides = guides.filter((guide) => guide.category !== "Condition guide").length;
  return (
    <Page>
      <Title>More topics</Title>
      {!!featured.beFast && <Row title="Spot a stroke: B.E. F.A.S.T." subtitle="Interactive guide" icon="flash-outline" onPress={() => n.navigate("Guide", { id: featured.beFast!.id, step: "Learn" })} />}
      {!!featured.zones && <Row title="Green, yellow and red zones" subtitle={featured.zones.title} icon="color-filter-outline" onPress={() => n.navigate("Guide", { id: featured.zones!.id, step: "Learn" })} />}
      <Text accessibilityRole="header" style={[S.h3, { fontSize: 17 }]}>Everyday care</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {everydayTopics.map((topic) => (
          <Pressable key={topic.id} accessibilityRole="button" accessibilityLabel={topic.title} onPress={() => n.push("LearnMore", { topic: topic.id })}
            style={({ pressed }) => ({ width: "48%", flexGrow: 1, minHeight: 104, justifyContent: "center", gap: 10, padding: 14, borderRadius: 22,
              borderWidth: 1, borderColor: themeBorder("#EEE8F0"), backgroundColor: themeBackground(C.white), opacity: pressed ? 0.75 : 1 })}>
            <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: themeIconSurface(topic.tint), alignItems: "center", justifyContent: "center" }}>
              <Icon name={topic.icon} size={21} />
            </View>
            <Text style={S.h3}>{topic.title}</Text>
          </Pressable>
        ))}
      </View>
      <Text accessibilityRole="header" style={[S.h3, { fontSize: 17 }]}>Help and support</Text>
      <Card style={{ paddingVertical: 6, paddingHorizontal: 16, gap: 0 }}>
        {caregiverGuides > 0 && <ChoiceRow title="Caregiver guides" hint={caregiverGuides + (caregiverGuides === 1 ? " guide" : " guides")} onPress={() => n.push("LearnMore", { topic: "caregiver-guides" })} />}
        <ChoiceRow title="Your care team" hint="What each specialist does" divider={caregiverGuides > 0} onPress={() => n.navigate("Specialists")} />
        <ChoiceRow title="Get ready for a visit" hint="Doctor Visit Companion" divider onPress={() => n.navigate("DoctorVisitCompanion")} />
        <ChoiceRow title="Trusted references" hint="Reliable medical websites" divider onPress={() => n.navigate("Resources")} />
        <ChoiceRow title="Ask the Assistant" hint="Get help understanding a topic" divider onPress={() => n.navigate("Assistant")} />
      </Card>
    </Page>
  );
}

function Title({ children }: { children: string }) {
  return <Text accessibilityRole="header" style={{ fontFamily: "Lora_500Medium", fontSize: 30, lineHeight: 37, color: C.ink }}>{children}</Text>;
}
