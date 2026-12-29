import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";

/** Where the artwork is at a moment in the loop. `at` is milliseconds from the start. */
export type LoopFrame = { at: number; x?: number; y?: number; rotate?: number; scale?: number; opacity?: number };

const parts = ["x", "y", "rotate", "scale", "opacity"] as const;
const rest = { x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 };
const curves = {
  sine: { native: Easing.inOut(Easing.sin), css: "cubic-bezier(0.37, 0, 0.63, 1)" },
  cubic: { native: Easing.inOut(Easing.cubic), css: "cubic-bezier(0.65, 0, 0.35, 1)" },
};

/** Drift to a position and back again. */
export const drift = (duration: number, to: Omit<LoopFrame, "at">): LoopFrame[] =>
  [{ at: 0 }, { at: duration, ...to }, { at: duration * 2 }];

function pose(frame: LoopFrame): ViewStyle {
  return {
    transform: [
      { translateX: frame.x ?? 0 }, { translateY: frame.y ?? 0 },
      { rotate: `${frame.rotate ?? 0}deg` }, { scale: frame.scale ?? 1 },
    ],
    ...(frame.opacity === undefined ? {} : { opacity: frame.opacity }),
  };
}

type Props = Omit<ViewProps, "style"> & {
  frames: LoopFrame[];
  moving: boolean;
  curve?: keyof typeof curves;
  style?: StyleProp<ViewStyle>;
};

/**
 * Decorative movement that repeats for as long as the page is open. The browser
 * or the phone's graphics thread plays it, so it costs taps and scrolling
 * nothing. Never drive one of these from JavaScript on the web: it redraws the
 * page 60 times a second, even while the page is hidden behind another one.
 */
function WebLoop({ frames, moving, curve = "sine", style, ...view }: Props) {
  const ref = useRef<View>(null);
  const key = JSON.stringify(frames);
  useEffect(() => {
    if (!moving) return;
    const all = JSON.parse(key) as LoopFrame[];
    const duration = all[all.length - 1].at;
    const effect = (ref.current as unknown as HTMLElement | null)?.animate?.(all.map((frame) => ({
      offset: frame.at / duration,
      easing: curves[curve].css,
      transform: `translate(${frame.x ?? 0}px, ${frame.y ?? 0}px) rotate(${frame.rotate ?? 0}deg) scale(${frame.scale ?? 1})`,
      ...(frame.opacity === undefined ? {} : { opacity: frame.opacity }),
    })), { duration, iterations: Infinity });
    return () => effect?.cancel();
  }, [curve, key, moving]);
  return <View {...view} ref={ref} style={[style, pose(frames[0])]} />;
}

function NativeLoop({ frames, moving, curve = "sine", style, ...view }: Props) {
  const [clock] = useState(() => new Animated.Value(0));
  const key = JSON.stringify(frames);
  const duration = frames[frames.length - 1].at;

  useEffect(() => {
    clock.setValue(0);
    if (!moving) return;
    const loop = Animated.loop(Animated.timing(clock, {
      toValue: 1, duration, easing: Easing.linear, useNativeDriver: true, isInteraction: false,
    }));
    loop.start();
    return () => loop.stop();
  }, [clock, duration, key, moving]);

  const animated = useMemo(() => {
    const all = JSON.parse(key) as LoopFrame[];
    const inputRange: number[] = [0];
    const values = Object.fromEntries(parts.map((part) => [part, [all[0][part] ?? rest[part]]])) as Record<typeof parts[number], number[]>;
    for (let index = 1; index < all.length; index++) {
      const from = all[index - 1], to = all[index];
      if (to.at === from.at) continue;
      for (let step = 1; step <= 10; step++) {
        const eased = curves[curve].native(step / 10);
        inputRange.push((from.at + (to.at - from.at) * step / 10) / all[all.length - 1].at);
        for (const part of parts) {
          const start = from[part] ?? rest[part];
          values[part].push(start + ((to[part] ?? rest[part]) - start) * eased);
        }
      }
    }
    const along = (part: typeof parts[number]) => clock.interpolate({ inputRange, outputRange: values[part] });
    return {
      transform: [
        { translateX: along("x") }, { translateY: along("y") },
        { rotate: clock.interpolate({ inputRange, outputRange: values.rotate.map((turn) => `${turn}deg`) }) },
        { scale: along("scale") },
      ],
      ...(all.some((frame) => frame.opacity !== undefined) ? { opacity: along("opacity") } : {}),
    };
  }, [clock, curve, key]);

  return <Animated.View {...view} style={[style, animated]} />;
}

export const LoopMotion = Platform.OS === "web" ? WebLoop : NativeLoop;
