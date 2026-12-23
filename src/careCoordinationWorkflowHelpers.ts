import type { CoordinationConflict } from "./careCoordinationConflicts";
import type {
  CoordinationResolution,
  CoordinationResolutionStatus,
} from "./careCoordinationWorkflow";

export function effectiveCoordinationStatus(
  resolution: CoordinationResolution | null | undefined,
  now = new Date(),
): CoordinationResolutionStatus {
  if (!resolution) return "open";
  if (
    resolution.status === "snoozed" &&
    resolution.snoozedUntil &&
    new Date(resolution.snoozedUntil).getTime() <= now.getTime()
  ) {
    return "open";
  }
  return resolution.status;
}

export function resolutionMap(
  resolutions: CoordinationResolution[],
) {
  return new Map(resolutions.map((row) => [row.conflictKey, row]));
}

export function currentActionableConflicts(
  conflicts: CoordinationConflict[],
  resolutions: CoordinationResolution[],
  now = new Date(),
) {
  const map = resolutionMap(resolutions);
  return conflicts.filter(
    (conflict) =>
      effectiveCoordinationStatus(map.get(conflict.id), now) === "open",
  );
}

export function currentSnoozedConflicts(
  conflicts: CoordinationConflict[],
  resolutions: CoordinationResolution[],
  now = new Date(),
) {
  const map = resolutionMap(resolutions);
  return conflicts.filter(
    (conflict) =>
      effectiveCoordinationStatus(map.get(conflict.id), now) === "snoozed",
  );
}

export function currentResolvedConflicts(
  conflicts: CoordinationConflict[],
  resolutions: CoordinationResolution[],
) {
  const map = resolutionMap(resolutions);
  return conflicts.filter(
    (conflict) => map.get(conflict.id)?.status === "resolved",
  );
}

export function coordinationHandlingLabel(
  resolution: CoordinationResolution | null | undefined,
  caregiverName: (userId: string | null) => string,
) {
  if (!resolution?.assignedTo) return "No one is on it yet";
  return `${caregiverName(resolution.assignedTo)} ${caregiverName(resolution.assignedTo) === "You" ? "are" : "is"} on it`;
}

export function coordinationHistoryActionLabel(action: string) {
  if (action === "tracking_started") return "The app noticed this";
  if (action === "assigned") return "Given";
  if (action === "unassigned") return "No one is on it now";
  if (action === "snoozed") return "Set aside";
  if (action === "resolved") return "Sorted out";
  if (action === "reopened") return "Opened again";
  return action;
}
