import React, { useMemo, useRef, useState } from "react";
import { Keyboard, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useAppearance } from "../appearance";
import { themeBackground, themeBorder, themeForeground, themeIconSurface, themeSurface } from "../themeColors";
import {
  groupLearnResults, highlightTitle, learnSearchSuggestions, searchLearnHelp, type LearnSearchItem,
} from "../learnSearch";
import { Button, C, Icon, S } from "../ui";
import { ConditionArtwork } from "./ConditionArtwork";

type Props = {
  index: LearnSearchItem[];
  savedIds: string[];
  loading: boolean;
  message: string;
  onRetry: () => void;
  onOpen: (item: LearnSearchItem) => void;
  onAssistant: (question: string) => void;
  onEmergency: () => void;
  onClose: () => void;
};

/** Full-screen Learn search. The bar stays in place while results scroll beneath it. */
export function LearnSearch({ index, savedIds, loading, message, onRetry, onOpen, onAssistant, onEmergency, onClose }: Props) {
  useAppearance();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInput>(null);
  const typed = query.trim();
  const { items, exact, emergency, everyday } = useMemo(() => searchLearnHelp(index, typed), [index, typed]);
  const conditions = index.filter((item) => item.kind === "condition");

  function choose(term: string) {
    setQuery(term);
    Keyboard.dismiss();
  }

  const suggestions = (
    <View style={{ gap: 10 }}>
      <Text accessibilityRole="header" style={[S.h3, { fontSize: 15 }]}>Try searching for</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {learnSearchSuggestions.map((term) => (
          <Pressable key={term} accessibilityRole="button" accessibilityLabel={"Search " + term} onPress={() => choose(term)}
            style={({ pressed }) => ({ minHeight: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: "center",
              backgroundColor: themeSurface("#F3ECF9"), opacity: pressed ? 0.7 : 1 })}>
            <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 15, color: C.purple }}>{term}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  const group = (title: string, list: LearnSearchItem[]) => (
    <View key={title} style={{ gap: 10 }}>
      <Text accessibilityRole="header" style={[S.h3, { fontSize: 15 }]}>{title}</Text>
      <View style={[S.card, { paddingVertical: 4, paddingHorizontal: 14, gap: 0 }]}>
        {list.map((item, position) => (
          <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={"Open " + item.title + (item.subtitle ? ". " + item.subtitle : "")}
            onPress={() => { Keyboard.dismiss(); onOpen(item); }}
            style={({ pressed }) => ({ minHeight: 68, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10,
              borderTopWidth: position ? 1 : 0, borderTopColor: C.line, opacity: pressed ? 0.65 : 1 })}>
            {item.kind === "condition" || item.kind === "guide"
              ? <ConditionArtwork id={item.id} title={item.title} icon={item.icon} size={46} />
              : <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: themeIconSurface(item.tint ?? "#F3ECF9"), alignItems: "center", justifyContent: "center" }}>
                  <Icon name={item.icon} size={21} />
                </View>}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={S.h3}>
                {highlightTitle(item.title, typed).map((part, place) => (
                  <Text key={place} style={part.hit ? { fontFamily: "DMSans_700Bold", color: C.purple } : undefined}>{part.text}</Text>
                ))}
              </Text>
              {Boolean(item.subtitle) && <Text style={[S.body, { fontSize: 13, lineHeight: 19, color: themeForeground("#6C6A80") }]}>{item.subtitle}</Text>}
            </View>
            {savedIds.includes(item.id) && (item.kind === "condition" || item.kind === "guide") && <Icon name="bookmark" size={16} />}
            <Icon name="chevron-forward" size={17} color={themeForeground("#857F96")} />
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <View style={{ width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: 20, paddingTop: 14, paddingBottom: 12, flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1, minWidth: 0, minHeight: 52, borderRadius: 26, borderWidth: 1.5, paddingLeft: 16, flexDirection: "row", alignItems: "center", gap: 10,
          borderColor: focused ? C.purple : themeBorder("#E4DAEE"), backgroundColor: themeBackground("#FFFFFF") }}>
          <Icon name="search-outline" size={20} />
          <TextInput ref={input} autoFocus accessibilityLabel="Search Learn" placeholder="Try “forgetting” or “cough”"
            placeholderTextColor={C.muted} value={query} onChangeText={setQuery}
            autoCapitalize="none" autoCorrect={false} returnKeyType="search" onSubmitEditing={() => Keyboard.dismiss()}
            onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
            style={{
              flex: 1, minWidth: 0, minHeight: 49, padding: 0, fontFamily: "DMSans_400Regular", color: C.ink,
              // iPhone browsers zoom the whole page into any field smaller than 16.
              fontSize: 16,
              // The rounded bar shows focus, so hide the browser's square outline.
              ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {}),
            }} />
          {query
            ? <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => { setQuery(""); input.current?.focus(); }}
                style={({ pressed }) => ({ width: 44, minHeight: 49, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
                <Icon name="close-circle" size={20} color={themeForeground("#857F96")} />
              </Pressable>
            : <View style={{ width: 6 }} />}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Close search" onPress={onClose}
          style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontFamily: "DMSans_600SemiBold", fontSize: 16, color: C.purple }}>Cancel</Text>
        </Pressable>
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 42 }}
        automaticallyAdjustKeyboardInsets keyboardDismissMode="on-drag" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View style={{ width: "100%", maxWidth: 440, alignSelf: "center", gap: 22 }}>
          {!typed && suggestions}
          {!typed && group("All conditions", conditions)}

          {Boolean(typed) && Boolean(emergency) && <View accessibilityLiveRegion="assertive"
            style={[S.card, { gap: 12, backgroundColor: themeSurface(C.redBg), borderColor: themeBorder("#E9A9A9") }]}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Icon name="alert-circle" size={22} color={C.rose} />
              <Text style={[S.body, { flex: 1, color: C.ink }]}>{emergency}</Text>
            </View>
            <Button title="Get emergency help" icon="call-outline" onPress={() => { Keyboard.dismiss(); onEmergency(); }} />
          </View>}

          {Boolean(typed) && !(emergency && !items.length) && <Text accessibilityLiveRegion="polite" style={[S.body, { color: themeForeground("#6C6A80") }]}>
            {!items.length ? (loading ? "Searching…" : "No results")
              : everyday ? "Guides that talk about this. They can’t tell you the cause."
              : exact ? items.length + (items.length === 1 ? " result" : " results")
              : "No exact match. These are the closest."}
          </Text>}
          {Boolean(typed) && groupLearnResults(items).map((section) => group(section.title, section.items))}

          {Boolean(typed) && !items.length && !loading && !emergency && <>
            <View style={[S.card, { alignItems: "center", paddingVertical: 26 }]}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: themeIconSurface("#F3ECF9"), alignItems: "center", justifyContent: "center" }}>
                <Icon name="search-outline" size={25} />
              </View>
              <Text style={[S.h3, { fontSize: 18, lineHeight: 25, textAlign: "center" }]}>Nothing found for “{typed}”</Text>
              <Text style={[S.body, { textAlign: "center" }]}>Try another word, or ask your question instead.</Text>
              <Button title="Ask EnVizion AI" secondary icon="sparkles-outline" onPress={() => onAssistant(typed)} />
            </View>
            {suggestions}
          </>}

          {Boolean(message) && <View style={[S.card, { backgroundColor: themeSurface(C.redBg) }]}>
            <Text accessibilityRole="alert" style={[S.body, { color: C.ink }]}>{message}</Text>
            <Button title="Try again" secondary onPress={onRetry} />
          </View>}
        </View>
      </ScrollView>
    </View>
  );
}
