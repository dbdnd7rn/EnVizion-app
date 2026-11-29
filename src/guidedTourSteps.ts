
export type TourStep = { target: string; title: string; body: string; tab?: string };
const tab = (name: string, title: string, body: string): TourStep => ({ target: "tab:" + name, tab: name, title, body });
export const CARE_TOUR: readonly TourStep[] = [
  tab("Home", "Your care journey", "See today's care priorities, updates and appointments."),
  { target: "home-notifications", tab: "Home", title: "Stay informed", body: "Open your notifications to see important care updates." },
  tab("Toolkit", "Your care tools", "Find care plans, medicines, vital signs and other tools in one place."),
  tab("Library", "Learn at your pace", "Explore practical caregiving guidance and helpful resources."),
  tab("Support", "Find support", "Connect with support resources for your caregiving journey."),
  { target: "support-assistant", tab: "Support", title: "Meet your assistant", body: "Ask about the toolkit, prepare reminders and organise notes. Not for clinical decisions." },
];
export const PATIENT_TOUR: readonly TourStep[] = [
  tab("PatientHome", "Your home", "See your day and important care information."),
  tab("PatientCare", "My care", "Find your care plan, medicines, appointments and health information."),
  tab("PatientTeam", "Your care team", "See the people supporting your care and available communication tools."),
  tab("PatientProfile", "Your profile", "Manage your account, display preferences and privacy."),
];
export const FAMILY_TOUR: readonly TourStep[] = [
  tab("FamilyHome", "Your care circle", "See shared information about your loved one's care."),
  tab("FamilyUpdates", "Shared updates", "Read updates your care team has made available to you."),
  tab("FamilyChat", "Stay connected", "Use care team messaging when your access allows it."),
  tab("FamilyHelp", "Offer a little help", "Offer practical support for the care team to review."),
];
export const STAFF_TOUR: readonly TourStep[] = [
  { target: "staff-notifications", title: "Stay informed", body: "Open notifications for important workspace updates." },
  { target: "staff-operations", title: "Live operations", body: "Review open support requests and other activity available to your role." },
  { target: "staff-quick-access", title: "Quick access", body: "Find the workspace tools permitted for your staff role." },
];
export type TourRect = { x: number; y: number; width: number; height: number };
export function visibleTourRect(rect: TourRect, width: number, height: number): TourRect | null {
  if (![rect.x, rect.y, rect.width, rect.height, width, height].every(Number.isFinite) || rect.width <= 0 || rect.height <= 0 || width <= 0 || height <= 0) return null;
  const x = Math.max(0, rect.x - 6), y = Math.max(0, rect.y - 6);
  const right = Math.min(width, rect.x + rect.width + 6), bottom = Math.min(height, rect.y + rect.height + 6);
  if (right <= x || bottom <= y || rect.x < 0 || rect.y < 0 || rect.x + rect.width > width || rect.y + rect.height > height) return null;
  return { x, y, width: right - x, height: bottom - y };
}
