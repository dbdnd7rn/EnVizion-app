import { lazyScreen } from "./lazyScreen";

// Each file below becomes its own download on the web. Keep screens out of App.tsx's
// ordinary imports, or everyone downloads them before the app can open.
export const ProfileDashboardScreen = lazyScreen(() => import("./screens/ProfileDashboardScreen"), "ProfileDashboardScreen");

const patientExperience = () => import("./screens/PatientExperience");
export const PatientHomeScreen = lazyScreen(patientExperience, "PatientHomeScreen");
export const PatientCareHubScreen = lazyScreen(patientExperience, "PatientCareHubScreen");
export const PatientDayScreen = lazyScreen(patientExperience, "PatientDayScreen");
export const PatientMedicationsScreen = lazyScreen(patientExperience, "PatientMedicationsScreen");
export const PatientAppointmentsScreen = lazyScreen(patientExperience, "PatientAppointmentsScreen");
export const PatientHealthScreen = lazyScreen(patientExperience, "PatientHealthScreen");
export const PatientTeamScreen = lazyScreen(patientExperience, "PatientTeamScreen");
export const PatientHistoryScreen = lazyScreen(patientExperience, "PatientHistoryScreen");
export const PatientProfileScreen = lazyScreen(patientExperience, "PatientProfileScreen");

const familyExperience = () => import("./screens/FamilyExperience");
export const FamilyHomeScreen = lazyScreen(familyExperience, "FamilyHomeScreen");
export const FamilyUpdatesScreen = lazyScreen(familyExperience, "FamilyUpdatesScreen");
export const FamilyChatScreen = lazyScreen(familyExperience, "FamilyChatScreen");
export const FamilyAppointmentsScreen = lazyScreen(familyExperience, "FamilyAppointmentsScreen");
export const FamilyHelpScreen = lazyScreen(familyExperience, "FamilyHelpScreen");

export const FamilyProfileScreen = lazyScreen(() => import("./screens/FamilyProfileScreen"), "FamilyProfileScreen");
export const SummaryScreen = lazyScreen(() => import("./screens/SummaryScreen"), "SummaryScreen");
export const CareInsightsScreen = lazyScreen(() => import("./screens/CareInsightsScreen"), "CareInsightsScreen");
export const VitalsProgressScreen = lazyScreen(() => import("./screens/VitalsProgressScreen"), "VitalsProgressScreen");
export const CareCalendarScreen = lazyScreen(() => import("./screens/CareCalendarScreen"), "CareCalendarScreen");
export const CareDocumentsScreen = lazyScreen(() => import("./screens/CareDocumentsScreen"), "CareDocumentsScreen");
export const CareContactsScreen = lazyScreen(() => import("./screens/CareContactsScreen"), "CareContactsScreen");
export const CareCommunicationLogScreen = lazyScreen(() => import("./screens/CareCommunicationLogScreen"), "CareCommunicationLogScreen");
export const FamilyCommunicationScreen = lazyScreen(() => import("./screens/FamilyCommunicationScreen"), "FamilyCommunicationScreen");
export const EmergencyCenterScreen = lazyScreen(() => import("./screens/EmergencyCenterScreen"), "EmergencyCenterScreen");
export const CareTasksScreen = lazyScreen(() => import("./screens/CareTasksScreen"), "CareTasksScreen");
export const DoctorVisitCompanionScreen = lazyScreen(() => import("./screens/DoctorVisitCompanionScreen"), "DoctorVisitCompanionScreen");
export const CareShiftBoardScreen = lazyScreen(() => import("./screens/CareShiftBoardScreen"), "CareShiftBoardScreen");
export const OnShiftCaregiverScreen = lazyScreen(() => import("./screens/OnShiftCaregiverScreen"), "OnShiftCaregiverScreen");
export const CareScheduleScreen = lazyScreen(() => import("./screens/CareScheduleScreen"), "CareScheduleScreen");
export const CareAnalyticsScreen = lazyScreen(() => import("./screens/CareAnalyticsScreen"), "CareAnalyticsScreen");
export const CareCoordinationInboxScreen = lazyScreen(() => import("./screens/CareCoordinationInboxScreen"), "CareCoordinationInboxScreen");
export const CareContinuityScreen = lazyScreen(() => import("./screens/CareContinuityScreen"), "CareContinuityScreen");
export const CareCoverageRequestsScreen = lazyScreen(() => import("./screens/CareCoverageRequestsScreen"), "CareCoverageRequestsScreen");
export const CoverageInsightsScreen = lazyScreen(() => import("./screens/CoverageInsightsScreen"), "CoverageInsightsScreen");
export const CoverageForecastScreen = lazyScreen(() => import("./screens/CoverageForecastScreen"), "CoverageForecastScreen");
export const SmartCoveragePlannerScreen = lazyScreen(() => import("./screens/SmartCoveragePlannerScreen"), "SmartCoveragePlannerScreen");
export const WeeklyCoveragePlanScreen = lazyScreen(() => import("./screens/WeeklyCoveragePlanScreen"), "WeeklyCoveragePlanScreen");
export const CareCoverageRequirementsScreen = lazyScreen(() => import("./screens/CareCoverageRequirementsScreen"), "CareCoverageRequirementsScreen");
export const CarePacketScreen = lazyScreen(() => import("./screens/CarePacketScreen"), "CarePacketScreen");
export const CarePlanScreen = lazyScreen(() => import("./screens/CarePlanScreen"), "CarePlanScreen");
export const MedicationManagementScreen = lazyScreen(() => import("./screens/MedicationManagementScreen"), "MedicationManagementScreen");
export const HospitalToHomeScreen = lazyScreen(() => import("./screens/HospitalToHomeScreen"), "HospitalToHomeScreen");

const conversationScreens = () => import("./screens/ConversationScreens");
export const HandoffScreen = lazyScreen(conversationScreens, "HandoffScreen");
export const TeamConversationScreen = lazyScreen(conversationScreens, "TeamConversationScreen");

export const EnVizionAIScreen = lazyScreen(() => import("./screens/EnVizionAIScreen"), "EnVizionAIScreen");
export const NotificationsScreen = lazyScreen(() => import("./screens/NotificationsScreen"), "NotificationsScreen");
export const NotificationSettingsScreen = lazyScreen(() => import("./screens/NotificationSettingsScreen"), "NotificationSettingsScreen");
export const CareTeamScreen = lazyScreen(() => import("./screens/CareTeamScreen"), "CareTeamScreen");
export const CareTeamChatScreen = lazyScreen(() => import("./screens/CareTeamChatScreen"), "CareTeamChatScreen");
export const CareTeamActivityScreen = lazyScreen(() => import("./screens/CareTeamActivityScreen"), "CareTeamActivityScreen");
export const CareTeamAccessReportScreen = lazyScreen(() => import("./screens/CareTeamAccessReportScreen"), "CareTeamAccessReportScreen");
export const CareTeamSecurityReviewScreen = lazyScreen(() => import("./screens/CareTeamSecurityReviewScreen"), "CareTeamSecurityReviewScreen");
export const CareTeamSecurityRemediationScreen = lazyScreen(() => import("./screens/CareTeamSecurityRemediationScreen"), "CareTeamSecurityRemediationScreen");
export const AdvocateHandoverScreen = lazyScreen(() => import("./screens/AdvocateHandoverScreen"), "AdvocateHandoverScreen");
export const CareAccessRecertificationScreen = lazyScreen(() => import("./screens/CareAccessRecertificationScreen"), "CareAccessRecertificationScreen");
export const PrivacyDataScreen = lazyScreen(() => import("./screens/PrivacyDataScreen"), "PrivacyDataScreen");
export const PlansScreen = lazyScreen(() => import("./screens/PlansScreen"), "PlansScreen");
export const AccessibilityScreen = lazyScreen(() => import("./screens/AccessibilityScreen"), "AccessibilityScreen");
export const LaunchValidationScreen = lazyScreen(() => import("./screens/LaunchValidationScreen"), "LaunchValidationScreen");
export const PilotFeedbackScreen = lazyScreen(() => import("./screens/PilotFeedbackScreen"), "PilotFeedbackScreen");
export const LaunchCenterScreen = lazyScreen(() => import("./screens/LaunchCenterScreen"), "LaunchCenterScreen");

export const SendNotificationScreen = lazyScreen(() => import("./screens/SendNotificationScreen"), "SendNotificationScreen");

const pilotAdminScreens = () => import("./screens/PilotAdminScreen");
export const AdminActivityScreen = lazyScreen(pilotAdminScreens, "AdminActivityScreen");
export const AppHealthScreen = lazyScreen(pilotAdminScreens, "AppHealthScreen");
export const PilotAdminScreen = lazyScreen(pilotAdminScreens, "PilotAdminScreen");
export const PilotFeedbackAdminScreen = lazyScreen(pilotAdminScreens, "PilotFeedbackAdminScreen");
export const PilotInviteScreen = lazyScreen(pilotAdminScreens, "PilotInviteScreen");
export const PilotParticipantScreen = lazyScreen(pilotAdminScreens, "PilotParticipantScreen");
export const ProgramDocumentsScreen = lazyScreen(pilotAdminScreens, "ProgramDocumentsScreen");

export const PilotIntelligenceScreen = lazyScreen(() => import("./screens/PilotIntelligenceScreen"), "PilotIntelligenceScreen");
export const AccessGovernanceAdminScreen = lazyScreen(() => import("./screens/AccessGovernanceAdminScreen"), "AccessGovernanceAdminScreen");

const staffScreens = () => import("./screens/StaffScreens");
export const StaffInboxScreen = lazyScreen(staffScreens, "StaffInboxScreen");
export const StaffMoreScreen = lazyScreen(staffScreens, "StaffMoreScreen");
export const StaffSupportThreadScreen = lazyScreen(staffScreens, "StaffSupportThreadScreen");
export const StaffWorkspaceScreen = lazyScreen(staffScreens, "StaffWorkspaceScreen");

export const StaffInviteScreen = lazyScreen(() => import("./screens/StaffManagementScreen"), "StaffInviteScreen");

const staffClinicalContentScreens = () => import("./screens/StaffClinicalContentScreens");
export const ClinicalContentEditorScreen = lazyScreen(staffClinicalContentScreens, "ClinicalContentEditorScreen");
export const StaffClinicalContentScreen = lazyScreen(staffClinicalContentScreens, "StaffClinicalContentScreen");

const mainScreens = () => import("./screens/MainScreens");
export const HomeScreen = lazyScreen(mainScreens, "HomeScreen");
export const ToolkitScreen = lazyScreen(mainScreens, "ToolkitScreen");
export const LibraryScreen = lazyScreen(mainScreens, "LibraryScreen");
export const SupportScreen = lazyScreen(mainScreens, "SupportScreen");

const careScreens = () => import("./screens/CareScreens");
export const TrackerScreen = lazyScreen(careScreens, "TrackerScreen");
export const AppointmentScreen = lazyScreen(careScreens, "AppointmentScreen");

const supportScreens = () => import("./screens/SupportScreens");
export const OnboardingScreen = lazyScreen(supportScreens, "OnboardingScreen");
export const GuideScreen = lazyScreen(supportScreens, "GuideScreen");
export const CoachingScreen = lazyScreen(supportScreens, "CoachingScreen");
export const ResourcesScreen = lazyScreen(supportScreens, "ResourcesScreen");

export const WellnessScreen = lazyScreen(() => import("./screens/WellnessScreen"), "WellnessScreen");
export const LearnCategoryScreen = lazyScreen(() => import("./screens/LearnCategoryScreen"), "LearnCategoryScreen");

const doctorScreens = () => import("./screens/DoctorScreens");
export const SpecialistScreen = lazyScreen(doctorScreens, "SpecialistScreen");
export const SpecialistsScreen = lazyScreen(doctorScreens, "SpecialistsScreen");

export const LearnMoreScreen = lazyScreen(() => import("./screens/LearnMoreScreen"), "LearnMoreScreen");

const shared = [NotificationsScreen, CareTeamChatScreen, NotificationSettingsScreen, AccessibilityScreen, PrivacyDataScreen];

/** The first page a person sees, then the rest in the order people usually open them.
 *  Emergency comes straight after Home, so it is there even if the connection drops. */
export function screensFor(role: "owner" | "caregiver" | "patient" | "viewer" | "staff") {
  if (role === "staff") {
    return [StaffWorkspaceScreen, PilotAdminScreen, StaffClinicalContentScreen, StaffInviteScreen,
      PilotIntelligenceScreen, AccessGovernanceAdminScreen, LaunchCenterScreen, NotificationsScreen, NotificationSettingsScreen, SendNotificationScreen];
  }
  if (role === "patient") return [PatientHomeScreen, EnVizionAIScreen, ...shared];
  if (role === "viewer") return [FamilyHomeScreen, FamilyProfileScreen, ...shared, PilotFeedbackScreen];
  return [HomeScreen, EmergencyCenterScreen, MedicationManagementScreen, CareTasksScreen, CareCalendarScreen, TrackerScreen, EnVizionAIScreen,
    ProfileDashboardScreen, NotificationsScreen, CareTeamChatScreen, CareTeamScreen, GuideScreen, SummaryScreen, CarePlanScreen,
    CareDocumentsScreen, CareContactsScreen, VitalsProgressScreen, WellnessScreen, LearnCategoryScreen,
    LearnMoreScreen, SpecialistsScreen, HospitalToHomeScreen, DoctorVisitCompanionScreen, CareInsightsScreen, CarePacketScreen,
    CareScheduleScreen, CareShiftBoardScreen, OnShiftCaregiverScreen, CareCoordinationInboxScreen, CareContinuityScreen,
    CareAnalyticsScreen, CareCommunicationLogScreen, FamilyCommunicationScreen, CareCoverageRequestsScreen,
    CareCoverageRequirementsScreen, WeeklyCoveragePlanScreen, SmartCoveragePlannerScreen, CoverageInsightsScreen,
    CoverageForecastScreen, HandoffScreen, AdvocateHandoverScreen, CareAccessRecertificationScreen, CareTeamActivityScreen,
    CareTeamAccessReportScreen, CareTeamSecurityReviewScreen, CareTeamSecurityRemediationScreen, PlansScreen,
    NotificationSettingsScreen, AccessibilityScreen, PrivacyDataScreen, LaunchValidationScreen, PilotFeedbackScreen];
}
