import { StartupTimeout } from "./startupTimeout.ts";

/** Long enough to answer a message, take a call or pick a photo. */
export const SHORT_BREAK_MS = 30 * 60_000;

/**
 * Consent and care access are checked on every return to the app. After a short
 * break the open page stays up while that happens. After a long one it waits
 * behind the logo. Time only counts as "in use" once a check has passed, so
 * staying offline cannot stretch a break.
 */
export function trackBreaks(now = Date.now) {
  let confirmed = false;
  let mustWait = true;
  let lastUsed: number | null = null;
  return {
    /** Begins a check. Says whether the open page may stay up meanwhile. */
    start(quietly: boolean) {
      confirmed = false;
      if (!quietly) mustWait = true;
      return !mustWait;
    },
    passed() { confirmed = true; mustWait = false; },
    refused() { mustWait = true; },
    unsure() { confirmed = false; },
    inUse() { if (confirmed) lastUsed = now(); },
    wasShort() {
      const away = lastUsed === null ? -1 : now() - lastUsed;
      return away >= 0 && away < SHORT_BREAK_MS;
    },
  };
}

/** `since` is the last check the page had to wait for. Any later one ran behind the open page. */
export type AccessCheck = { id: number; since: number };

/** Care access must have been confirmed since the page last had to wait. */
export function pageMayShow(confirmed: number | null, check: AccessCheck | null) {
  return check !== null && confirmed !== null && confirmed >= check.since;
}

/** True only when no answer came back. Anything the server did say, even an error, is an answer. */
export function neverAnswered(error: unknown) {
  if (error instanceof StartupTimeout) return true;
  if (typeof error !== "object" || error === null) return false;
  const { name, code } = error as { name?: unknown; code?: unknown };
  // Account checks name this failure. Database reads report it with an empty code.
  return name === "AuthRetryableFetchError" || code === "";
}
