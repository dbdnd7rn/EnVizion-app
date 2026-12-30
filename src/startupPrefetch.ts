/** Checks started ahead of the screen that needs them. Each answer is used once. */
const started = new Map<string, { at: number; answer: Promise<unknown> }>();
const FRESH_MS = 10_000;

const fresh = (key: string) => {
  const entry = started.get(key);
  return entry && Date.now() - entry.at < FRESH_MS ? entry : null;
};

export function warmStartup<T>(key: string, load: () => Promise<T>) {
  if (fresh(key)) return;
  const answer = load();
  // The screen that takes this answer handles the failure.
  answer.catch(() => {});
  started.set(key, { at: Date.now(), answer });
}

export function takeStartup<T>(key: string, load: () => Promise<T>): Promise<T> {
  const entry = fresh(key);
  started.delete(key);
  // An early attempt that failed gets one ordinary try before anyone sees an error.
  return entry ? (entry.answer as Promise<T>).catch(load) : load();
}
