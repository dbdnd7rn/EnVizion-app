import React, { createContext, useContext, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, StyleSheet, View, type ViewStyle } from "react-native";
import { useIsFocused, useLocale, useNavigationState, useTheme } from "@react-navigation/native";
import type { BottomTabNavigationOptions } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigatorProps } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tabIndicatorLayout } from "./tabIndicatorLayout";

export const ReducedMotion = createContext(true);
const useNativeDriver = Platform.OS !== "web";
const easeOut = Easing.out(Easing.cubic);
const tabDuration = 180;

type ContentProps = {
  children: React.ReactNode;
  value?: string | number;
  style?: ViewStyle;
};

// Only the animation restarts. Keep the actual form, scroll view and navigator mounted.
function ContentMotion({
  children, value, style, grow = false, active = true, enter = false, delay = 0,
}: ContentProps & { grow?: boolean; active?: boolean; enter?: boolean; delay?: number }) {
  const reduced = useContext(ReducedMotion);
  const [progress] = useState(() => new Animated.Value(enter && active && !reduced ? 0 : 1));
  const previous = useRef({ value, active: !enter && active });
  const view = useRef<View>(null);

  useLayoutEffect(() => {
    const changed = !previous.current.active || previous.current.value !== value;
    previous.current = { active, value };
    if (!active || reduced || !changed) {
      progress.setValue(1);
      return;
    }
    if (Platform.OS === "web") {
      // The browser runs this one itself, so it stays smooth while a page is still loading.
      const page = view.current as unknown as HTMLElement | null;
      const effect = page?.animate?.(
        grow ? [{ opacity: 0.28, transform: "scale(0.955)" }, { opacity: 1, transform: "scale(1)" }]
          : [{ opacity: 0 }, { opacity: 1 }],
        { duration: grow ? 260 : tabDuration, delay, easing: "cubic-bezier(0.215, 0.61, 0.355, 1)", fill: "backwards" },
      );
      return () => effect?.cancel();
    }
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: grow ? 260 : tabDuration,
      delay,
      easing: easeOut,
      useNativeDriver,
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [active, delay, grow, progress, reduced, value]);

  if (Platform.OS === "web") return <View ref={view} style={style}>{children}</View>;
  return (
    <Animated.View style={[style, grow ? {
      opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.28, 1] }),
      transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.955, 1] }) }],
    } : { opacity: progress }]}>
      {children}
    </Animated.View>
  );
}

export function PageGrow(props: ContentProps & { enter?: boolean }) {
  return <ContentMotion style={styles.page} {...props} grow />;
}

export function FadeIn(props: ContentProps & { delay?: number }) {
  return <ContentMotion {...props} enter />;
}

export function TabPanel(props: ContentProps) {
  return <ContentMotion style={styles.panel} {...props} />;
}

function NativePage({ children }: { children: React.ReactNode }) {
  const focused = useIsFocused();
  return <ContentMotion grow enter active={focused} style={styles.page}>{children}</ContentMotion>;
}

// The web stack swaps whole screens (including headers). Native retains the outgoing
// card during its own fade, so grow only the incoming screen there.
export const stackMotion: Pick<NativeStackNavigatorProps, "layout" | "screenLayout"> =
  Platform.OS === "web"
    ? { layout: ({ state, children }) => (
        <PageGrow enter value={state.routes[state.index].key}>{children}</PageGrow>
      ) }
    : { screenLayout: ({ children }) => <NativePage>{children}</NativePage> };

type IndicatorProps = {
  index: number;
  count: number;
  gap?: number;
  inset?: number;
  // For fixed-width items spaced with justifyContent="space-between".
  itemWidth?: number;
  style: ViewStyle;
};

export function TabIndicator({ index, count, gap = 0, inset = 0, itemWidth, style }: IndicatorProps) {
  const reduced = useContext(ReducedMotion);
  const { direction } = useLocale();
  const [width, setWidth] = useState(0);
  const [position] = useState(() => new Animated.Value(index));
  const layout = tabIndicatorLayout(width, count, gap, itemWidth,
    typeof style.width === "number" ? style.width : undefined);
  const stride = (layout?.stride ?? 0) * (direction === "rtl" ? -1 : 1);
  const translateX = useMemo(() => Animated.multiply(position, stride), [position, stride]);
  const measured = layout !== null;

  useLayoutEffect(() => {
    if (reduced || !measured) {
      position.setValue(index);
      return;
    }
    const animation = Animated.timing(position, {
      toValue: index, duration: tabDuration, easing: easeOut, useNativeDriver, isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [index, measured, position, reduced]);

  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      style={[StyleSheet.absoluteFill, { left: inset, right: inset }]}>
      {layout && (
        <Animated.View style={[{
          position: "absolute", start: layout.start, width: layout.width, transform: [{ translateX }],
        }, style]} />
      )}
    </View>
  );
}

function BottomIndicator() {
  const index = useNavigationState(state => state.index);
  const count = useNavigationState(state => state.routes.length);
  const { colors } = useTheme();
  const { left, right } = useSafeAreaInsets();
  return <TabIndicator index={index} count={count} inset={Math.max(left, right)}
    style={{ top: 0, width: 34, height: 3, borderRadius: 2, backgroundColor: colors.primary }} />;
}

export function useTabMotion(): BottomTabNavigationOptions {
  const reduced = useContext(ReducedMotion);
  return {
    animation: reduced ? "none" : "fade",
    tabBarBackground: () => <BottomIndicator />,
  };
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  panel: { gap: 20 },
});
