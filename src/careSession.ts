import type { CareProfile, CareSnapshot } from "./backend";
import type { CareInvitation } from "./careTeam";
import { withStartupTimeout } from "./startupTimeout.ts";

export type CareScope = Pick<CareProfile, "careRecipientId" | "accessRole">;

export function sameCareScope(previous: CareScope | null, next: CareScope) {
  return previous?.careRecipientId === next.careRecipientId && previous.accessRole === next.accessRole;
}

export class CareAccessDenied extends Error {}

/** One pass per verified session. An invitation takes precedence on entry.
 * On resume, an unchanged role and recipient can reuse the in-memory view
 * as soon as the access check finishes, while records continue to refresh. */
export async function readCareSession(options: {
  previous: CareScope | null;
  profile: () => Promise<CareProfile | null>;
  invitations?: () => Promise<CareInvitation[]>;
  records: (profile: CareProfile) => Promise<CareSnapshot>;
  onAccess: (same: boolean) => void;
  isCurrent: () => boolean;
}) {
  const [profile, invitations] = await withStartupTimeout(Promise.all([
    options.profile(),
    options.invitations?.() ?? [],
  ]), 10000, "We couldn't verify your care profile in time.");
  if (!options.isCurrent()) return null;

  const invite = invitations[0] ?? null;
  if (invite || !profile) return { invite, snapshot: null };

  options.onAccess(sameCareScope(options.previous, profile));
  const snapshot = await withStartupTimeout(
    options.records(profile), 15000, "We couldn't refresh your care records in time.",
  );
  if (!options.isCurrent()) return null;
  return { invite: null, snapshot };
}
