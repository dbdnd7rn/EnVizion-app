import type { RootStack, StaffTabs, Tabs } from "./navigation";

type RouteName = keyof RootStack | keyof Tabs | keyof StaffTabs;

/**
 * Pages that hide Android's own Back, Home and Recents buttons. Each one already has its own way
 * around: a tab bar, a message box or a back arrow. Swiping up from the bottom edge brings the
 * phone's buttons back for a moment.
 *
 * Every page not listed keeps them. Emergency must stay off this list, so that someone in a hurry
 * can leave for the phone or another app without having to know about the swipe.
 */
const fullScreenPages: ReadonlySet<string> = new Set<RouteName>([
  // Pages with a tab bar, where the phone's buttons made a second row under it.
  "Main", "Home", "Toolkit", "Library", "Support",
  "FamilyHome", "FamilyUpdates", "FamilyChat", "FamilyHelp",
  "PatientHome", "PatientCare", "PatientTeam", "PatientProfile",
  "StaffWorkspace", "StaffToday", "StaffInbox", "StaffPeople", "StaffGuides", "StaffMore",
  // Conversations, where the message box belongs at the bottom.
  "Assistant", "CareTeamChat", "TeamConversation", "StaffSupportThread",
  // Reading and learning.
  "Guide", "LearnCategory", "LearnMore", "Specialists", "Specialist", "Resources", "Wellness",
  // Getting started.
  "Onboarding",
]);

/** No route means the opening, sign-in or consent pages, which come before any navigation. */
export function hidesPhoneNavigation(route: string | null, screenReader: boolean) {
  // Someone who can't see the screen should not have to discover a hidden bar.
  if (screenReader) return false;
  return route === null || fullScreenPages.has(route);
}
