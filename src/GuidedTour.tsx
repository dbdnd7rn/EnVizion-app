
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ViewProps } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useIsFocused } from "@react-navigation/native";
import { getFeatureGuide, featureTarget } from "./featureTourCatalog";
import { BottomTabBar, type BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useAuth } from "./auth";
import { CARE_TOUR, FAMILY_TOUR, PATIENT_TOUR, visibleTourRect, type TourStep, type TourRect } from "./guidedTourSteps";

type AnchorRef = React.RefObject<View | null>;
type TourContextValue = { anchors: Map<string, AnchorRef>; request: number; replay: () => void };
const TourContext = createContext<TourContextValue | null>(null);
export function GuidedTourProvider({ children }: { children: React.ReactNode }) {
  const anchors = useRef(new Map<string, AnchorRef>()).current;
  const [request, setRequest] = useState(0);
  const replay = useCallback(() => setRequest(value => value + 1), []);
  const value = useMemo(() => ({ anchors, request, replay }), [anchors, request, replay]);
  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}
export function TourAnchor({ id, children, ...props }: ViewProps & { id: string }) {
  const context = useContext(TourContext);
  const ref = useRef<View>(null);
  const anchors = context?.anchors;
  useEffect(() => {
    if (!anchors) return;
    anchors.set(id, ref);
    return () => { if (anchors.get(id) === ref) anchors.delete(id); };
  }, [anchors, id]);
  return <View {...props} ref={ref} collapsable={false}>{children}</View>;
}
export function TourReplayButton({ onOpen }: { onOpen?: () => void }) {
  const context = useContext(TourContext);
  if (!context) return null;
  return <Pressable accessibilityRole="button" accessibilityLabel="Take an app tour"
    onPress={() => { onOpen?.(); context.replay(); }} style={styles.replay}>
    <Text style={styles.replayText}>Take an app tour</Text>
    <Text style={styles.replayText}>→</Text>
  </Pressable>;
}
type Phase = "hidden" | "welcome" | "steps" | "done";
export function GuidedTour({ role, steps, enabled = true, navigateTab, manualRequest, featureName, scrollTarget, onClose }: {
  role: string; steps: readonly TourStep[]; enabled?: boolean; navigateTab?: (tab: string) => void;
  manualRequest?: number; featureName?: string; scrollTarget?: (target: View) => void; onClose?: () => void;
}) {
  const context = useContext(TourContext);
  const { user } = useAuth();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [phase, setPhase] = useState<Phase>("hidden");
  const [index, setIndex] = useState(0);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  const [rect, setRect] = useState<TourRect | null>(null);
  const [cardHeight, setCardHeight] = useState(0);
  const [showTick, setShowTick] = useState(0);
  const surface = useRef<View>(null);
  const handledRequest = useRef(0);
  const remembered = useRef(new Set<string>());
  const key = user?.id ? "envizion.guided-tour.v1:" + user.id + ":" + role : null;
  const step = steps[index];
  const active = enabled && !!context && !!key && phase !== "hidden";
  const request = manualRequest ?? context?.request ?? 0;
  const anchors = context?.anchors;
  const navigateRef = useRef(navigateTab);
  navigateRef.current = navigateTab;
  useEffect(() => {
    setPhase("hidden"); setIndex(0); setRect(null); setCardHeight(0);
  }, [key]);
  useEffect(() => {
    if (!key || !enabled || !context || manualRequest !== undefined) return;
    let alive = true;
    if (!remembered.current.has(key)) {
      void AsyncStorage.getItem(key).then(value => {
        if (!alive) return;
        if (value) remembered.current.add(key);
        else { remembered.current.add(key); setPhase("welcome"); }
      }).catch(() => {
        if (alive) { remembered.current.add(key); setPhase("welcome"); }
      });
    }
    return () => { alive = false; };
  }, [key, enabled, !!context, manualRequest !== undefined]);
  useEffect(() => {
    if (!enabled || !key || request === 0 || request === handledRequest.current) return;
    handledRequest.current = request;
    remembered.current.add(key);
    setIndex(0); setRect(null); setCardHeight(0); setPhase(manualRequest === undefined ? "welcome" : "steps");
  }, [enabled, key, request, manualRequest]);
  const close = useCallback((status: "skipped" | "completed") => {
    setPhase("hidden");
    onClose?.();
    if (key) { remembered.current.add(key); void AsyncStorage.setItem(key, status).catch(() => {}); }
  }, [key, onClose]);
  useEffect(() => {
    if (!active || phase !== "steps" || !step) return;
    setRect(null); setCardHeight(0);
    if (step.tab) navigateRef.current?.(step.tab);
    let alive = true;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout>;
    const measure = () => {
      if (!alive) return;
      attempts += 1;
      const target = anchors?.get(step.target)?.current;
      if (target && surface.current && bounds.width && bounds.height) {
        surface.current.measureInWindow((ox, oy) => {
          target.measureInWindow((x, y, width, height) => {
            if (!alive) return;
            const next = visibleTourRect({ x: x - ox, y: y - oy, width, height }, bounds.width, bounds.height);
            setRect(next);
            if (!next && attempts === 2) scrollTarget?.(target);
          });
        });
      }
      if (attempts < 8) timer = setTimeout(measure, 180);
    };
    timer = setTimeout(measure, 80);
    return () => { alive = false; clearTimeout(timer); };
  }, [active, phase, step, anchors, bounds.width, bounds.height, windowWidth, windowHeight, showTick, scrollTarget]);
  useEffect(() => {
    if (active && phase === "steps" && step) AccessibilityInfo.announceForAccessibility("Step " + (index + 1) + " of " + steps.length + ". " + step.title + ". " + step.body);
  }, [active, phase, step, index, steps.length]);
  if (!active) return null;
  const w = bounds.width || windowWidth, h = bounds.height || windowHeight;
  const cardWidth = Math.min(360, Math.max(0, w - 32));
  const margin = Math.min(48, Math.max(16, h * 0.055));
  const actualCardHeight = cardHeight || 240;
  const above = !!rect && rect.y >= actualCardHeight + margin + 15;
  const below = !!rect && rect.y + rect.height + actualCardHeight + margin + 15 <= h;
  const anchored = phase === "steps" && !!rect && (above || below);
  const left = anchored && rect ? Math.max(16, Math.min(w - cardWidth - 16, rect.x + rect.width / 2 - cardWidth / 2)) : (w - cardWidth) / 2;
  const top = anchored && rect ? (above ? rect.y - actualCardHeight - 13 : rect.y + rect.height + 13) : Math.max(margin, (h - actualCardHeight) / 2);
  const arrowLeft = rect ? Math.max(12, Math.min(cardWidth - 24, rect.x + rect.width / 2 - left - 9)) : 0;
  const shade = "rgba(9,10,12,0.73)";
  return <Modal visible={active} transparent animationType="none" statusBarTranslucent navigationBarTranslucent
    onShow={() => setShowTick(value => value + 1)} onRequestClose={() => close("skipped")}>
    <View ref={surface} collapsable={false} style={styles.surface} accessibilityViewIsModal
      importantForAccessibility="yes" onLayout={event => { const { width, height } = event.nativeEvent.layout; setBounds(old => old.width === width && old.height === height ? old : { width, height }); }}>
      {phase === "steps" && rect ? <>
        <View pointerEvents="none" style={[styles.shade, { top: 0, left: 0, right: 0, height: rect.y, backgroundColor: shade }]} />
        <View pointerEvents="none" style={[styles.shade, { top: rect.y, left: 0, width: rect.x, height: rect.height, backgroundColor: shade }]} />
        <View pointerEvents="none" style={[styles.shade, { top: rect.y, left: rect.x + rect.width, right: 0, height: rect.height, backgroundColor: shade }]} />
        <View pointerEvents="none" style={[styles.shade, { top: rect.y + rect.height, left: 0, right: 0, bottom: 0, backgroundColor: shade }]} />
        <View pointerEvents="none" style={[styles.shade, { left: rect.x, top: rect.y, width: rect.width, height: rect.height, borderColor: "#FFFFFF", borderWidth: 2, borderRadius: 13 }]} />
      </> : <View pointerEvents="none" style={[{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }, { backgroundColor: shade }]} />}
      <View style={[styles.card, { left, top, width: cardWidth, maxHeight: Math.max(100, h - margin * 2) }]}
        onLayout={event => setCardHeight(event.nativeEvent.layout.height)}>
        {anchored && <View pointerEvents="none" style={[styles.arrow, { left: arrowLeft, ...(above ? { bottom: -7 } : { top: -7 }) }]} />}
        <ScrollView bounces={false} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.cardContent}>
          <Text style={styles.kicker}>{phase === "steps" ? (featureName ? featureName.toUpperCase() : "QUICK TOUR") + " · " + (index + 1) + " / " + steps.length : "ENVIZION LIFE"}</Text>
          <Text accessibilityRole="header" style={styles.title}>{phase === "welcome" ? "Find your way around." : phase === "done" ? "You're ready to go." : step?.title}</Text>
          <Text style={styles.body}>{phase === "welcome" ? "Take a short guided tour of your care tools. You can skip it and return whenever you like." : phase === "done" ? (featureName ? "You can reopen this guide whenever you need it." : "Explore at your own pace. You can take the tour again from your profile or support area.") : step?.body}</Text>
          {phase === "steps" && <View accessibilityLabel={"Step " + (index + 1) + " of " + steps.length} style={styles.progress}>
            {steps.map((_, i) => <View key={i} style={[styles.segment, { backgroundColor: i <= index ? "#FFFFFF" : "#5D5D60" }]} />)}
          </View>}
          <View style={styles.actions}>
            {phase !== "done" && <Pressable accessibilityRole="button" onPress={() => close("skipped")} style={styles.secondary}><Text style={styles.secondaryText}>{phase === "welcome" ? "Maybe later" : "Skip"}</Text></Pressable>}
            {phase === "steps" && index > 0 && <Pressable accessibilityRole="button" onPress={() => setIndex(i => i - 1)} style={styles.secondary}><Text style={styles.secondaryText}>Back</Text></Pressable>}
            <Pressable accessibilityRole="button" style={styles.primary} onPress={() => {
              if (phase === "welcome") { setIndex(0); setPhase("steps"); }
              else if (phase === "done") close("completed");
              else if (index >= steps.length - 1) { if (key) void AsyncStorage.setItem(key, "completed").catch(() => {}); setRect(null); setPhase("done"); }
              else setIndex(i => i + 1);
            }}><Text style={styles.primaryText}>{phase === "welcome" ? "Start tour" : phase === "done" ? "Explore app" : index === steps.length - 1 ? "Finish" : "Next →"}</Text></Pressable>
          </View>
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
export function GuidedTabBar({ enabled, ...props }: BottomTabBarProps & { enabled: boolean }) {
  const first = props.state.routes[0]?.name;
  const role = first === "PatientHome" ? "patient" : first === "FamilyHome" ? "family" : "caregiver";
  const steps = role === "patient" ? PATIENT_TOUR : role === "family" ? FAMILY_TOUR : CARE_TOUR;
  return <>
    <BottomTabBar {...props} />
    <GuidedTour role={role} enabled={enabled} steps={steps} navigateTab={name => {
      if (props.state.routes.some(route => route.name === name)) props.navigation.navigate(name);
    }} />
  </>;
}
const styles = StyleSheet.create({
  surface: { flex: 1 },
  shade: { position: "absolute" },
  card: { position: "absolute", backgroundColor: "#27292D", borderWidth: 1, borderColor: "#53565B", borderRadius: 23, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  cardContent: { padding: 19, gap: 12 },
  arrow: { position: "absolute", width: 18, height: 18, backgroundColor: "#27292D", transform: [{ rotate: "45deg" }] },
  kicker: { color: "#D0D0D3", fontSize: 11, letterSpacing: 1.4, fontFamily: "DMSans_700Bold" },
  title: { color: "#FFFFFF", fontSize: 23, fontFamily: "DMSans_700Bold" },
  body: { color: "#E4E4E7", fontSize: 15, lineHeight: 22, fontFamily: "DMSans_400Regular" },
  progress: { flexDirection: "row", gap: 4 },
  segment: { flex: 1, height: 3, borderRadius: 3 },
  actions: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end", gap: 7 },
  secondary: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
  secondaryText: { color: "#E4E4E7", fontFamily: "DMSans_600SemiBold", fontSize: 14 },
  primary: { minHeight: 44, justifyContent: "center", alignItems: "center", backgroundColor: "#F6F6F6", paddingHorizontal: 17, borderRadius: 15 },
  primaryText: { color: "#222327", fontFamily: "DMSans_700Bold", fontSize: 14 },
  replay: { minHeight: 48, borderRadius: 16, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: "#34363A", borderWidth: 1, borderColor: "#5B5E63" },
  replayText: { color: "#FFFFFF", fontSize: 14, fontFamily: "DMSans_600SemiBold" },
});

type FeatureScope = { route: string; scroll: React.RefObject<((target: View) => void) | null> };
const FeatureScopeContext = createContext<FeatureScope | null>(null);
export function useFeatureScope() { return useContext(FeatureScopeContext); }
export function useFeatureAnchor(label: string) {
  const scope = useFeatureScope();
  const context = useContext(TourContext);
  const ref = useRef<View>(null);
  const anchors = context?.anchors;
  const route = scope?.route;
  const id = route && getFeatureGuide(route)?.steps.some(step => step.target === label) ? featureTarget(route, label) : null;
  useEffect(() => {
    if (!id || !anchors) return;
    anchors.set(id, ref);
    return () => { if (anchors.get(id) === ref) anchors.delete(id); };
  }, [id, anchors]);
  return id ? ref : undefined;
}
export function FeatureTarget({ label, children, ...props }: ViewProps & { label: string }) {
  const ref = useFeatureAnchor(label);
  if (!ref) return <>{children}</>;
  return <View {...props} ref={ref} collapsable={false}>{children}</View>;
}
export function ContextualGuideScreen({ route, children }: { route: string; children: React.ReactNode }) {
  const guide = getFeatureGuide(route);
  const { user } = useAuth();
  const context = useContext(TourContext);
  const focused = useIsFocused();
  const [request, setRequest] = useState(0);
  const [seen, setSeen] = useState(true);
  const scroll = useRef<((target: View) => void) | null>(null);
  const scope = useMemo(() => ({ route, scroll }), [route]);
  const steps = useMemo(() => guide?.steps.map(step => ({...step, target: featureTarget(route, step.target)})) ?? [], [route, guide]);
  const role = "feature:" + route;
  const key = user?.id ? "envizion.guided-tour.v1:" + user.id + ":" + role : null;
  useEffect(() => {
    let alive = true;
    setSeen(true);
    if (key && guide) void AsyncStorage.getItem(key).then(value => { if (alive) setSeen(!!value); }).catch(() => {});
    return () => { alive = false; };
  }, [key, guide]);
  const scrollTarget = useCallback((target: View) => scroll.current?.(target), []);
  const onClose = useCallback(() => setSeen(true), []);
  if (!guide || !context || !user) return <>{children}</>;
  return <FeatureScopeContext.Provider value={scope}>
    <View style={{ flex: 1 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={"Quick guide: " + guide.title}
        accessibilityHint="Optional; opens a step-by-step feature guide"
        onPress={() => setRequest(value => value + 1)}
        style={{ minHeight: 44, paddingHorizontal: 18, paddingVertical: 7, backgroundColor: "#34363A", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text style={{ flex: 1, color: "#FFFFFF", fontFamily: "DMSans_600SemiBold", fontSize: 13 }}>{seen ? "Quick guide" : "New here? Quick guide"}</Text>
        <Text style={{ color: "#E4E4E7", fontSize: 13 }}>Learn →</Text>
      </Pressable>
      <View style={{ flex: 1 }}>{children}</View>
      <GuidedTour role={role} steps={steps} enabled={focused} manualRequest={request} featureName={guide.title} scrollTarget={scrollTarget} onClose={onClose} />
    </View>
  </FeatureScopeContext.Provider>;
}
