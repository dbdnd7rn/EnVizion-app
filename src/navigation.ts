import type { NavigatorScreenParams } from "@react-navigation/native";
import type { TrackerKind } from "./domain";
import type { FocusId } from "./conditionJourney";
export type Tabs = {
  Home: undefined;
  Toolkit: undefined;
  Library: undefined;
  Support: undefined;
  FamilyHome: undefined;
  FamilyUpdates: undefined;
  FamilyChat: undefined;
  FamilyHelp: undefined;
  PatientHome: undefined;
  PatientCare: undefined;
  PatientTeam: undefined;
  PatientProfile: undefined;
};
/** The staff side has its own five tabs. Roles see only the ones they can use. */
export type StaffTabs = {
  StaffToday: undefined;
  StaffInbox: { section?: "messages" | "coaching" } | undefined;
  StaffPeople: undefined;
  StaffGuides: { filter?: "all" | "draft" | "clinical_review" | "approved" | "published" } | undefined;
  StaffMore: undefined;
};
export type RootStack = {
  Onboarding: undefined;
  FamilyAppointments: undefined;
  FamilyProfile: undefined;
  PatientDay: undefined;
  PatientMedications: undefined;
  PatientAppointments: undefined;
  PatientHealth: undefined;
  PatientHistory: undefined;
  Main: NavigatorScreenParams<Tabs> | undefined;
  Tracker: {
    kind: TrackerKind;
  };
  Medications: undefined;
  CarePlan: undefined;
  Summary: undefined;
  Insights: undefined;
  VitalsProgress: undefined;
  CareCalendar: undefined;
  CareDocuments: undefined;
  CareContacts: undefined;
  CareCommunicationLog: undefined;
  FamilyCommunication: undefined;
  CareTasks: undefined;
  CareShiftBoard: undefined;
  OnShiftCaregiver: undefined;
  CareSchedule: undefined;
  CareAnalytics: undefined;
  CareCoordinationInbox: undefined;
  CareContinuity: undefined;
  CareCoverageRequirements: undefined;
  WeeklyCoveragePlan: undefined;
  SmartCoveragePlanner: undefined;
  CoverageInsights: undefined;
  CoverageForecast: undefined;
  CareCoverageRequests:
    | {
        startsAt?: string;
        endsAt?: string;
      }
    | undefined;
  CarePacket: undefined;
  Assistant: { learningPrompt?: string } | undefined;
  Handoff: undefined;
  TeamConversation: undefined;
  Appointments: undefined;
  DoctorVisitCompanion: { learningQuestion?: string } | undefined;
  Transition: undefined;
  Specialists: undefined;
  Specialist: {
    index: number;
  };
  Guide: {
    id: string;
    /** Opens one step of a condition guide. Without it, the guide opens on its two-step overview. */
    step?: "Learn" | "Track";
  };
  LearnCategory: {
    focus: FocusId;
  };
  LearnMore: { topic?: string } | undefined;
  Coaching: undefined;
  Wellness: undefined;
  Emergency: undefined;
  Resources: undefined;
  Profile: undefined;
  PrivacyData: undefined;
  Plans: undefined;
  Accessibility: undefined;
  LaunchValidation: undefined;
  PilotFeedback: undefined;
  LaunchCenter: undefined;
  CareTeam: undefined;
  CareTeamChat: { conversationId?: string; careRecipientId?: string } | undefined;
  CareTeamActivity: undefined;
  CareTeamAccessReport: undefined;
  CareTeamSecurityReview: undefined;
  CareTeamSecurityRemediation: undefined;
  CareAccessRecertification: undefined;
  AdvocateHandover: undefined;
  Notifications: undefined;
  NotificationSettings: undefined;
  StaffWorkspace: NavigatorScreenParams<StaffTabs> | undefined;
  StaffInvite: undefined;
  PilotInvite: undefined;
  PilotParticipant: { userId: string };
  PilotFeedbackAdmin: undefined;
  ProgramDocuments: undefined;
  AppHealth: undefined;
  AdminActivity: undefined;
  SendNotification: undefined;
  PilotIntelligence: undefined;
  AccessGovernanceAdmin: undefined;
  ClinicalContentEditor: {
    contentId: string;
  };
  StaffSupportThread: {
    requestId: string;
  };
};
