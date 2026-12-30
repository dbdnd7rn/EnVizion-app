import type { ZoneId } from "./learnPresentation";

/** The green, yellow and red used by the Learn action guides and the Emergency help page. */
export const zoneStyle: Record<ZoneId, { name: string; icon: string; bg: string; border: string; pill: string; pillText: string; text: string }> = {
  green: { name: "GREEN ZONE", icon: "checkmark-circle", bg: "#E6F4EC", border: "#C2E3D0", pill: "#1E8A62", pillText: "#FFFFFF", text: "#1E3D30" },
  yellow: { name: "YELLOW ZONE", icon: "call", bg: "#FDF3DC", border: "#F1D693", pill: "#E3A72F", pillText: "#3A2A0E", text: "#4A3510" },
  red: { name: "RED ZONE", icon: "alert-circle", bg: "#FBE2E2", border: "#EFAAAA", pill: "#B82E2E", pillText: "#FFFFFF", text: "#5E1717" },
};
