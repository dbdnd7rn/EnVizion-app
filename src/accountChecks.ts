import { HomeScreen } from "./appScreens";
import { loadPilotConsentState } from "./pilot";
import { getStaffMembership } from "./staff";
import { warmStartup } from "./startupPrefetch";

/** Start the staff and consent checks together. The gates that use them still decide what opens. */
export function warmAccountChecks(userId: string) {
  void HomeScreen.preload().catch(() => {});
  warmStartup("staff:" + userId, () => getStaffMembership(userId, false));
  warmStartup("consent:" + userId, () => loadPilotConsentState(userId));
}
