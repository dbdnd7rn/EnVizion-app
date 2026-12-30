import { useCallback, useEffect, useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useAuth } from "./auth";
import { readPlaces, type LearnPlaces } from "./learnProgress";

// Kept on this device and separate for each account, so two people sharing a phone never see each other's place.
const keyFor = (userId: string) => "envizion.learn-progress.v1." + userId;
type Snapshot = { userId?: string; ready: boolean; places: LearnPlaces };
let snapshot: Snapshot = { ready: false, places: {} };
const listeners = new Set<() => void>();
const publish = (next: Snapshot) => { snapshot = next; listeners.forEach((listener) => listener()); };
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };
const nothing: LearnPlaces = {};
// Serialize writes so a slower page save cannot undo Finish or Start over.
let writing = Promise.resolve();

export function useLearnProgress() {
  const userId = useAuth().user?.id;
  const current = useSyncExternalStore(subscribe, () => snapshot, () => snapshot);
  useEffect(() => {
    if (!userId || snapshot.userId === userId) return;
    publish({ userId, ready: false, places: {} });
    // Learn still opens, on page 1, when storage is blocked.
    void writing.then(() => AsyncStorage.getItem(keyFor(userId))).catch(() => null).then((raw) => {
      if (snapshot.userId === userId && !snapshot.ready) publish({ userId, ready: true, places: readPlaces(raw) });
    });
  }, [userId]);

  const update = useCallback((change: (places: LearnPlaces) => LearnPlaces) => {
    if (!userId || snapshot.userId !== userId || !snapshot.ready) return;
    const places = change(snapshot.places);
    publish({ userId, ready: true, places });
    writing = writing.then(() => Object.keys(places).length
      ? AsyncStorage.setItem(keyFor(userId), JSON.stringify(places))
      : AsyncStorage.removeItem(keyFor(userId))).catch(() => {});
  }, [userId]);

  const mine = !!userId && current.userId === userId;
  return { ready: !userId || (mine && current.ready), places: mine ? current.places : nothing, update };
}
