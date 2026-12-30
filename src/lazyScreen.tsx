import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";
import { C, Button, S } from "./ui";

type Screen = React.ComponentType<any> & { preload: () => Promise<void> };

function Waiting() {
  const [slow, setSlow] = useState(false);
  // Most screens are already here. Only show a spinner when one is really taking time.
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 250);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Opening this page"
      style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.paper }}>
      {slow && <ActivityIndicator color={C.purple} />}
    </View>
  );
}

function CouldNotOpen({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 28, gap: 14, backgroundColor: C.paper }}>
      <Text accessibilityRole="alert" style={S.body}>
        This page couldn't open. Check your connection, then try again.
      </Text>
      <Button title="Try again" onPress={onRetry} />
    </View>
  );
}

type ScreenFile = { module: unknown; pending: Promise<void> | null };
const files = new Map<unknown, ScreenFile>();

// Several screens can live in one file. They share its loader, so they are ready together.
function fileFor(load: unknown): ScreenFile {
  let file = files.get(load);
  if (!file) files.set(load, file = { module: null, pending: null });
  return file;
}

/**
 * A screen whose code is downloaded separately, so opening the app does not
 * wait for every page in it. Once loaded it renders at once, with no flash.
 */
export function lazyScreen<Module, Name extends keyof Module & string>(
  load: () => Promise<Module>, name: Name,
): Screen {
  const file = fileFor(load);
  const preload = () => file.pending ??= load().catch(load).then(
    (module) => { file.module = module; },
    (error) => { file.pending = null; throw error; },
  );

  function LazyScreen(props: object) {
    const [ready, setReady] = useState(file.module !== null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
      if (ready || failed) return;
      let active = true;
      preload().then(() => { if (active) setReady(true); }, () => { if (active) setFailed(true); });
      return () => { active = false; };
    }, [ready, failed]);

    if (file.module) {
      const Loaded = (file.module as Module)[name] as React.ComponentType<any>;
      return <Loaded {...props} />;
    }
    // After a new release the old page files are gone, so the web has to reload to find the new ones.
    if (failed) return <CouldNotOpen onRetry={() => Platform.OS === "web" ? window.location.reload() : setFailed(false)} />;
    return <Waiting />;
  }
  LazyScreen.displayName = name;
  LazyScreen.preload = preload;
  return LazyScreen;
}

/** Fetch screens one at a time while the person is reading, so the next tap opens straight away. */
export function preloadScreens(screens: Screen[]) {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  const next = (index: number) => {
    if (stopped || index >= screens.length) return;
    const go = () => {
      if (stopped) return;
      void screens[index].preload().catch(() => {}).then(() => { timer = setTimeout(() => next(index + 1), 30); });
    };
    if (typeof requestIdleCallback === "function") requestIdleCallback(go, { timeout: 1500 });
    else timer = setTimeout(go, 50);
  };
  next(0);
  return () => { stopped = true; clearTimeout(timer); };
}
