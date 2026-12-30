type Check<T> = { token: string; startedAt: number; settled: boolean; answer: Promise<T> };

/**
 * Reuse one "who is signed in" answer for requests that belong together.
 * Only a confirmed account is kept, only for the same access token, and only
 * briefly. A request that has gone quiet is not shared, so a retry can succeed.
 */
export function shareUserChecks<T extends { data: { user: unknown } }>(
  verify: () => Promise<T>,
  { keepMs = 60_000, joinMs = 4_000, now = Date.now } = {},
) {
  let last: Check<T> | null = null;

  function check(token: string | undefined): Promise<T> {
    if (!token) return verify();
    if (last?.token === token &&
      now() - last.startedAt < (last.settled ? keepMs : joinMs)) return last.answer;

    const current: Check<T> = { token, startedAt: now(), settled: false, answer: verify() };
    last = current;
    const drop = () => { if (last === current) last = null; };
    current.answer.then((result) => {
      if (result.data.user) current.settled = true;
      else drop();
    }, drop);
    return current.answer;
  }

  return { check, forget: () => { last = null; } };
}
