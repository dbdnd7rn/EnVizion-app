import React, { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { NavigationContainer, DefaultTheme, DarkTheme } from "@react-navigation/native";
import { AppearanceProvider, themedScreen, useAppearance } from "./src/appearance";
import { themeAction, themeForeground } from "./src/themeColors";
import { ReducedMotion, stackMotion, useTabMotion } from "./src/navigationMotion";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBarTint } from "./src/statusBarTint";
import {
  useFonts,
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from "@expo-google-fonts/dm-sans";
import { Lora_500Medium, Lora_600SemiBold } from "@expo-google-fonts/lora";
import { AUTH_WIDE_MIN_WIDTH, AuthProvider, AuthScreen, PasswordRecoveryScreen, useAuth } from "./src/auth";
import { WideStage } from "./src/wideStage";
import { withStartupTimeout } from "./src/startupTimeout";
import { StartupMark } from "./src/WorkspaceCover";
import { CareProvider, useCare } from "./src/store";
import { ProfileAvatarProvider } from "./src/profileAvatar";
import { ProfileDashboardScreen } from "./src/screens/ProfileDashboardScreen";
import {
  PatientHomeScreen, PatientCareHubScreen, PatientDayScreen, PatientMedicationsScreen,
  PatientAppointmentsScreen, PatientHealthScreen, PatientTeamScreen,
  PatientHistoryScreen, PatientProfileScreen,
} from "./src/screens/PatientExperience";
import { CarePresenceProvider } from "./src/CarePresenceProvider";
import {FamilyHomeScreen,FamilyUpdatesScreen,FamilyChatScreen,FamilyAppointmentsScreen,FamilyHelpScreen} from "./src/screens/FamilyExperience";
import { FamilyProfileScreen } from "./src/screens/FamilyProfileScreen";
import { SummaryScreen } from "./src/screens/SummaryScreen";
import { CareInsightsScreen } from "./src/screens/CareInsightsScreen";
import { VitalsProgressScreen } from "./src/screens/VitalsProgressScreen";
import { CareCalendarScreen } from "./src/screens/CareCalendarScreen";
import { CareDocumentsScreen } from "./src/screens/CareDocumentsScreen";
import { CareContactsScreen } from "./src/screens/CareContactsScreen";
import { CareCommunicationLogScreen } from "./src/screens/CareCommunicationLogScreen";
import { FamilyCommunicationScreen } from "./src/screens/FamilyCommunicationScreen";
import { EmergencyCenterScreen } from "./src/screens/EmergencyCenterScreen";
import { CareTasksScreen } from "./src/screens/CareTasksScreen";
import { DoctorVisitCompanionScreen } from "./src/screens/DoctorVisitCompanionScreen";
import { CareShiftBoardScreen } from "./src/screens/CareShiftBoardScreen";
import { OnShiftCaregiverScreen } from "./src/screens/OnShiftCaregiverScreen";
import { CareScheduleScreen } from "./src/screens/CareScheduleScreen";
import { CareAnalyticsScreen } from "./src/screens/CareAnalyticsScreen";
import { CareCoordinationInboxScreen } from "./src/screens/CareCoordinationInboxScreen";
import { CareContinuityScreen } from "./src/screens/CareContinuityScreen";
import { CareCoverageRequestsScreen } from "./src/screens/CareCoverageRequestsScreen";
import { CoverageInsightsScreen } from "./src/screens/CoverageInsightsScreen";
import { CoverageForecastScreen } from "./src/screens/CoverageForecastScreen";
import { SmartCoveragePlannerScreen } from "./src/screens/SmartCoveragePlannerScreen";
import { WeeklyCoveragePlanScreen } from "./src/screens/WeeklyCoveragePlanScreen";
import { CareCoverageRequirementsScreen } from "./src/screens/CareCoverageRequirementsScreen";
import { CarePacketScreen } from "./src/screens/CarePacketScreen";
import { CarePlanScreen } from "./src/screens/CarePlanScreen";
import { MedicationManagementScreen } from "./src/screens/MedicationManagementScreen";
import { HospitalToHomeScreen } from "./src/screens/HospitalToHomeScreen";
import {
  HandoffScreen,
  TeamConversationScreen,
} from "./src/screens/ConversationScreens";
import { EnVizionAIScreen } from "./src/screens/EnVizionAIScreen";
import type { RootStack, StaffTabs, Tabs } from "./src/navigation";
import { C, Icon } from "./src/ui";
import { ConfirmHost } from "./src/confirmAction";
import { NotificationsProvider } from "./src/notifications";
import { NotificationsScreen } from "./src/screens/NotificationsScreen";
import { NotificationSettingsScreen } from "./src/screens/NotificationSettingsScreen";
import { CareTeamScreen } from "./src/screens/CareTeamScreen";
import { CareTeamChatScreen } from "./src/screens/CareTeamChatScreen";
import { CareTeamActivityScreen } from "./src/screens/CareTeamActivityScreen";
import { CareTeamAccessReportScreen } from "./src/screens/CareTeamAccessReportScreen";
import { CareTeamSecurityReviewScreen } from "./src/screens/CareTeamSecurityReviewScreen";
import { CareTeamSecurityRemediationScreen } from "./src/screens/CareTeamSecurityRemediationScreen";
import { AdvocateHandoverScreen } from "./src/screens/AdvocateHandoverScreen";
import { CareAccessRecertificationScreen } from "./src/screens/CareAccessRecertificationScreen";
import { PrivacyDataScreen } from "./src/screens/PrivacyDataScreen";
import { PlansScreen } from "./src/screens/PlansScreen";
import { billingReturnPending } from "./src/billing";
import { AccessibilityScreen } from "./src/screens/AccessibilityScreen";
import { LaunchValidationScreen } from "./src/screens/LaunchValidationScreen";
import { PilotFeedbackScreen } from "./src/screens/PilotFeedbackScreen";
import { LaunchCenterScreen } from "./src/screens/LaunchCenterScreen";
import { PilotConsentGate } from "./src/PilotConsentGate";
import {
  AdminActivityScreen, AppHealthScreen, PilotAdminScreen, PilotFeedbackAdminScreen,
  PilotInviteScreen, PilotParticipantScreen, ProgramDocumentsScreen,
} from "./src/screens/PilotAdminScreen";
import { PilotIntelligenceScreen } from "./src/screens/PilotIntelligenceScreen";
import { AccessGovernanceAdminScreen } from "./src/screens/AccessGovernanceAdminScreen";
import { getStaffMembership, type StaffMembership } from "./src/staff";
import {
  StaffInboxScreen,
  StaffMoreScreen,
  StaffSupportThreadScreen,
  StaffWorkspaceScreen,
} from "./src/screens/StaffScreens";
import { StaffInviteScreen } from "./src/screens/StaffManagementScreen";
import {
  ClinicalContentEditorScreen,
  StaffClinicalContentScreen,
} from "./src/screens/StaffClinicalContentScreens";
import {
  HomeScreen,
  ToolkitScreen,
  LibraryScreen,
  SupportScreen,
} from "./src/screens/MainScreens";
import {
  TrackerScreen,
  AppointmentScreen,
} from "./src/screens/CareScreens";
import {
  OnboardingScreen,
  GuideScreen,
  CoachingScreen,
  ResourcesScreen,
} from "./src/screens/SupportScreens";
import { WellnessScreen } from "./src/screens/WellnessScreen";
import { LearnCategoryScreen } from "./src/screens/LearnCategoryScreen";
import { mainTabBarStyle, mainTabIcon, mainTabInactiveColor, mainTabLabelStyle } from "./src/components/MainTabBar";
import { SpecialistScreen, SpecialistsScreen } from "./src/screens/DoctorScreens";
import { LearnMoreScreen } from "./src/screens/LearnMoreScreen";

const Stack = createNativeStackNavigator<RootStack>();
const StaffStack = createNativeStackNavigator<RootStack>();
const Tab = createBottomTabNavigator<Tabs>();
const StaffTab = createBottomTabNavigator<StaffTabs>();
const StaffAccess = React.createContext<StaffMembership["role"]>("support");

function PatientTabs() {
  const motion = useTabMotion();
  const { dark } = useAppearance();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...motion,
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: dark ? "#D5B1ED" : "#70338F",
        tabBarInactiveTintColor: dark ? "#AAA0BA" : "#81758B",
        tabBarStyle: {
          backgroundColor: dark ? "#292231" : "#FFFDFF",
          borderTopColor: dark ? "#43354F" : "#E9E0F0",
          borderTopWidth: 1, height: 76, paddingTop: 7, paddingBottom: 11,
          shadowColor: dark ? "#000000" : "#655079", shadowOpacity: 0.055,
          shadowRadius: 14, shadowOffset: { width: 0, height: -4 }, elevation: 5,
        },
        tabBarItemStyle: { paddingVertical: 1 },
        tabBarLabelStyle: { fontFamily: "DMSans_600SemiBold", fontSize: 10.5, marginTop: 1 },
        tabBarIcon: ({ color, focused }) => <View style={{
          width: 40, height: 32, borderRadius: 17, justifyContent: "center", alignItems: "center",
        }}>
          <Icon
            name={({
              PatientHome: focused ? "home" : "home-outline",
              PatientCare: focused ? "grid" : "grid-outline",
              PatientTeam: focused ? "people" : "people-outline",
              PatientProfile: focused ? "person" : "person-outline",
            } as Record<string, string>)[route.name] || "ellipse-outline"}
            color={color} size={21}/>
        </View>,
      })}>
      <Tab.Screen name="PatientHome" component={themedScreen(PatientHomeScreen)} options={{ tabBarLabel: "Home" }}/>
      <Tab.Screen name="PatientCare" component={themedScreen(PatientCareHubScreen)} options={{ tabBarLabel: "My Care" }}/>
      <Tab.Screen name="PatientTeam" component={themedScreen(PatientTeamScreen)} options={{ tabBarLabel: "Care Team" }}/>
      <Tab.Screen name="PatientProfile" component={themedScreen(PatientProfileScreen)} options={{ tabBarLabel: "Profile" }}/>
    </Tab.Navigator>
  );
}

/** Same bottom navigation, fonts and theme as the main caregiver experience, with only family-authorized tools. */
function FamilyTabs(){
  const motion = useTabMotion();
  const {dark}=useAppearance();
  return <Tab.Navigator screenOptions={({route})=>({
    ...motion,
    headerShown:false,
    tabBarHideOnKeyboard:true,
    tabBarActiveTintColor:C.purple,
    tabBarInactiveTintColor:dark?"#ACA3BB":"#8A8494",
    tabBarStyle:{
      backgroundColor:dark?"#24202D":"#FFFFFF",
      borderTopWidth:1,
      borderTopColor:dark?"#403749":"#F0E9F1",
      height:78,paddingTop:8,paddingBottom:12,
      shadowColor:dark?"#000000":"#2E2135",
      shadowOpacity:0.035,shadowRadius:12,shadowOffset:{width:0,height:-3},elevation:5,
    },
    tabBarItemStyle:{paddingVertical:2},
    tabBarLabelStyle:{fontFamily:"DMSans_600SemiBold",fontSize:10,marginTop:2},
    tabBarIcon:({color,focused})=><Icon
      name={({
        FamilyHome:focused?"home":"home-outline",
        FamilyUpdates:focused?"grid":"grid-outline",
        FamilyChat:focused?"chatbubbles":"chatbubbles-outline",
        FamilyHelp:focused?"heart":"heart-outline",
      } as Record<string,string>)[route.name]||"ellipse-outline"}
      color={color} size={23}/>,
  })}>
    <Tab.Screen name="FamilyHome" component={themedScreen(FamilyHomeScreen)} options={{tabBarLabel:"Home"}}/>
    <Tab.Screen name="FamilyUpdates" component={themedScreen(FamilyUpdatesScreen)} options={{tabBarLabel:"Updates"}}/>
    <Tab.Screen name="FamilyChat" component={themedScreen(FamilyChatScreen)} options={{tabBarLabel:"Chat"}}/>
    <Tab.Screen name="FamilyHelp" component={themedScreen(FamilyHelpScreen)} options={{tabBarLabel:"Help"}}/>
  </Tab.Navigator>;
}

function MainTabs() {
  const motion = useTabMotion();
  const { dark } = useAppearance();
  const { state } = useCare();
  if (state.accessRole === "patient") return <PatientTabs />;
  if (state.accessRole === "viewer") return <FamilyTabs />;
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        ...motion,
        headerShown: false,
        tabBarActiveTintColor: C.purple,
        tabBarInactiveTintColor: mainTabInactiveColor(dark),
        tabBarHideOnKeyboard: true,
        tabBarStyle: mainTabBarStyle(dark),
        tabBarItemStyle: {
          paddingVertical: 2,
        },
        tabBarLabelStyle: mainTabLabelStyle,
        tabBarIcon: ({ color, focused }) => (
          <Icon name={mainTabIcon(route.name, focused)} color={color} size={23} />
        ),
      })}
    >
      <Tab.Screen
        name="Home"
        component={themedScreen(HomeScreen)}
        options={{ tabBarLabel: "Home" }}
      />
      <Tab.Screen
        name="Toolkit"
        component={themedScreen(ToolkitScreen)}
        options={{ tabBarLabel: "Care" }}
      />
      <Tab.Screen
        name="Library"
        component={themedScreen(LibraryScreen)}
        options={{ tabBarLabel: "Learn" }}
      />
      <Tab.Screen
        name="Support"
        component={themedScreen(SupportScreen)}
        options={{ tabBarLabel: "Support" }}
      />
    </Tab.Navigator>
  );
}

function useReducedMotion(): boolean | null {
  // A null setting prevents a reduced-motion user from seeing a stray first frame.
  const [reduced, setReduced] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((value) => {
        if (active) setReduced(value);
      })
      .catch(() => {
        if (active) setReduced(true);
      });

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReduced,
    );

    return () => {
      active = false;
      subscription?.remove();
    };
  }, []);

  return reduced;
}

function SignedInApp() {
  return (
    <NotificationsProvider>
      <CareProvider>
        <CarePresenceProvider>
          <SignedInNavigation />
        </CarePresenceProvider>
      </CareProvider>
    </NotificationsProvider>
  );
}

function WebBackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onPress}
      style={({ pressed }) => ({ width: 48, height: 48, marginLeft: 6, borderRadius: 24, alignItems: "center", justifyContent: "center", opacity: pressed ? 0.6 : 1 })}>
      <Icon name="arrow-back" size={26} color={C.purple} />
    </Pressable>
  );
}

function SignedInNavigation() {
  const reducedMotion = React.useContext(ReducedMotion);
  const { dark } = useAppearance();
  const { state, initialInvite, openHandover, syncStatus, refresh } = useCare();
  const workspace = state.careRecipientId
    ? state.careRecipientId + "/" + state.accessRole
    : initialInvite?.careRecipientId ?? "onboarding";
  return (
    <>
      {syncStatus === "stale" && (
        <Pressable accessibilityRole="button" onPress={() => void refresh()}
          style={{ padding: 12, backgroundColor: C.lavender }}>
          <Text accessibilityLiveRegion="polite" style={{ color: C.deep, textAlign: "center" }}>
            Showing the last synced records. Tap to retry.
          </Text>
        </Pressable>
      )}
      <NavigationContainer key={workspace}
        initialState={openHandover ? { index: 1, routes: [{ name: "Main" }, { name: "AdvocateHandover" }] }
          // Coming back from Stripe reloads the web app, so reopen the page they left.
          : billingReturnPending() && (state.accessRole === "owner" || state.accessRole === "caregiver")
            ? { index: 2, routes: [{ name: "Main" }, { name: "Profile" }, { name: "Plans" }] } : undefined}
        theme={{
          ...(dark ? DarkTheme : DefaultTheme),
          colors: {
            ...(dark ? DarkTheme.colors : DefaultTheme.colors),
            background: C.paper,
            primary: C.purple,
            card: C.paper,
            text: C.ink,
            border: C.line,
          },
        }}
      >
        <Stack.Navigator
          {...stackMotion}
          initialRouteName={state.hydrated ? "Main" : "Onboarding"}
          screenOptions={({ navigation }) => ({
            headerStyle: { backgroundColor: C.paper },
            headerShadowVisible: false,
            headerTintColor: C.purple,
            headerTitleStyle: {
              fontFamily: "DMSans_600SemiBold",
              fontSize: 15,
            },
            headerBackTitle: "Back",
            contentStyle: { backgroundColor: C.paper },
            animation: reducedMotion ? "none" : "fade",
            // Phones draw their own back button. The browser's one is too small to tap comfortably.
            ...(Platform.OS === "web" ? { headerLeft: ({ canGoBack }: { canGoBack?: boolean }) =>
              canGoBack ? <WebBackButton onPress={navigation.goBack} /> : null } : {}),
          })}
        >
          <Stack.Screen
            name="Onboarding"
            component={themedScreen(OnboardingScreen)}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Main"
            component={themedScreen(MainTabs)}
            options={{ headerShown: false }}
          />
          {state.accessRole === "owner" || state.accessRole === "caregiver" ? (
            <>
          <Stack.Screen
            name="Tracker"
            component={themedScreen(TrackerScreen)}
            options={{ headerShown: false }}
          />
          <Stack.Screen name="VitalsProgress" component={themedScreen(VitalsProgressScreen)} options={{ headerShown: false }} />
          <Stack.Screen
            name="Insights"
            component={themedScreen(CareInsightsScreen)}
            options={{ title: "Care timeline & insights" }}
          />
          <Stack.Screen
            name="CareCalendar"
            component={themedScreen(CareCalendarScreen)}
            options={{ title: "Care calendar" }}
          />
          <Stack.Screen
            name="CareDocuments"
            component={themedScreen(CareDocumentsScreen)}
            options={{ title: "Care Document Vault" }}
          />
          <Stack.Screen
            name="CareContacts"
            component={themedScreen(CareContactsScreen)}
            options={{ title: "Care contacts & providers" }}
          />
          <Stack.Screen
            name="CareCommunicationLog"
            component={themedScreen(CareCommunicationLogScreen)}
            options={{ title: "Calls and messages" }}
          />
          <Stack.Screen
            name="FamilyCommunication"
            component={themedScreen(FamilyCommunicationScreen)}
            options={{ title: "Family updates" }}
          />
          <Stack.Screen
            name="CareTasks"
            component={themedScreen(CareTasksScreen)}
            options={{ title: "Care tasks" }}
          />
          <Stack.Screen
            name="CareShiftBoard"
            component={themedScreen(CareShiftBoardScreen)}
            options={{ title: "Today’s shifts" }}
          />
          <Stack.Screen
            name="OnShiftCaregiver"
            component={themedScreen(OnShiftCaregiverScreen)}
            options={{ title: "My shift" }}
          />
          <Stack.Screen
            name="CareSchedule"
            component={themedScreen(CareScheduleScreen)}
            options={{ title: "Schedule" }}
          />
          <Stack.Screen
            name="CareAnalytics"
            component={themedScreen(CareAnalyticsScreen)}
            options={{ title: "How the week went" }}
          />
          <Stack.Screen
            name="CareCoordinationInbox"
            component={themedScreen(CareCoordinationInboxScreen)}
            options={{ title: "Things to sort out" }}
          />
          <Stack.Screen
            name="CareContinuity"
            component={themedScreen(CareContinuityScreen)}
            options={{ title: "Who is here now" }}
          />
          <Stack.Screen
            name="CareCoverageRequirements"
            component={themedScreen(CareCoverageRequirementsScreen)}
            options={{ title: "Times that need someone" }}
          />
          <Stack.Screen
            name="WeeklyCoveragePlan"
            component={themedScreen(WeeklyCoveragePlanScreen)}
            options={{ title: "Weekly plan" }}
          />
          <Stack.Screen
            name="SmartCoveragePlanner"
            component={themedScreen(SmartCoveragePlannerScreen)}
            options={{ title: "Find someone" }}
          />
          <Stack.Screen
            name="CoverageInsights"
            component={themedScreen(CoverageInsightsScreen)}
            options={{ title: "Caregiver coverage insights" }}
          />
          <Stack.Screen
            name="CoverageForecast"
            component={themedScreen(CoverageForecastScreen)}
            options={{ title: "Proactive coverage forecast" }}
          />
          <Stack.Screen
            name="CareCoverageRequests"
            component={themedScreen(CareCoverageRequestsScreen)}
            options={{ title: "Ask for help" }}
          />
          <Stack.Screen
            name="CarePacket"
            component={themedScreen(CarePacketScreen)}
            options={{ title: "Care packet & printable summary" }}
          />
          <Stack.Screen
            name="Assistant"
            component={themedScreen(EnVizionAIScreen)}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Handoff"
            component={themedScreen(HandoffScreen)}
            options={{ title: "Talk to our team" }}
          />
          <Stack.Screen
            name="TeamConversation"
            component={themedScreen(TeamConversationScreen)}
            options={{ title: "Team conversation" }}
          />
          <Stack.Screen
            name="CarePlan"
            component={themedScreen(CarePlanScreen)}
            options={{ title: "Daily care plan", headerShown: false }}
          />
          <Stack.Screen
            name="Medications"
            component={themedScreen(MedicationManagementScreen)}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Summary"
            component={themedScreen(SummaryScreen)}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Appointments"
            component={themedScreen(AppointmentScreen)}
            options={{ title: "Appointment prep" }}
          />
          <Stack.Screen
            name="DoctorVisitCompanion"
            component={themedScreen(DoctorVisitCompanionScreen)}
            options={{ title: "Doctor Visit Companion" }}
          />
          <Stack.Screen
            name="Transition"
            component={themedScreen(HospitalToHomeScreen)}
            options={{ title: "Hospital to home" }}
          />
          <Stack.Screen
            name="Emergency"
            component={themedScreen(EmergencyCenterScreen)}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Guide"
            component={themedScreen(GuideScreen)}
            options={{ title: "Your guide" }}
          />
          <Stack.Screen
            name="LearnCategory"
            component={themedScreen(LearnCategoryScreen)}
            options={{ title: "Learn" }}
          />
          <Stack.Screen
            name="LearnMore"
            component={themedScreen(LearnMoreScreen)}
            options={{ title: "Learn" }}
          />
          <Stack.Screen
            name="Specialists"
            component={themedScreen(SpecialistsScreen)}
            options={{ title: "Doctors" }}
          />
          <Stack.Screen
            name="Specialist"
            component={themedScreen(SpecialistScreen)}
            options={{ title: "Doctors" }}
          />
          <Stack.Screen
            name="Coaching"
            component={themedScreen(CoachingScreen)}
            options={{ title: "Advocate coaching" }}
          />
          <Stack.Screen
            name="Wellness"
            component={themedScreen(WellnessScreen)}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="Resources"
            component={themedScreen(ResourcesScreen)}
            options={{ title: "Trusted websites" }}
          />
          <Stack.Screen
            name="Profile"
            component={themedScreen(ProfileDashboardScreen)}
            options={{ title: "Your profile" }}
          />
          <Stack.Screen
            name="PrivacyData"
            component={themedScreen(PrivacyDataScreen)}
            options={{ title: "Account, privacy & data" }}
          />
          <Stack.Screen
            name="Plans"
            component={themedScreen(PlansScreen)}
            options={{ title: "Plans & billing" }}
          />
          <Stack.Screen
            name="Accessibility"
            component={themedScreen(AccessibilityScreen)}
            options={{ title: "Accessibility & display" }}
          />
          <Stack.Screen
            name="LaunchValidation"
            component={themedScreen(LaunchValidationScreen)}
            options={{ title: "Pilot launch validation" }}
          />
          <Stack.Screen
            name="PilotFeedback"
            component={themedScreen(PilotFeedbackScreen)}
            options={{ title: "Pilot feedback" }}
          />
          <Stack.Screen
            name="CareTeamChat"
            component={themedScreen(CareTeamChatScreen)}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="CareTeam"
            component={themedScreen(CareTeamScreen)}
            options={{ title: "Care team & sharing", headerShown: false }}
          />
          <Stack.Screen
            name="CareTeamActivity"
            component={themedScreen(CareTeamActivityScreen)}
            options={{ title: "Care team activity" }}
          />
          <Stack.Screen
            name="CareTeamAccessReport"
            component={themedScreen(CareTeamAccessReportScreen)}
            options={{ title: "Care team access report" }}
          />
          <Stack.Screen
            name="CareTeamSecurityReview"
            component={themedScreen(CareTeamSecurityReviewScreen)}
            options={{ title: "Care team security review" }}
          />
          <Stack.Screen
            name="CareTeamSecurityRemediation"
            component={themedScreen(CareTeamSecurityRemediationScreen)}
            options={{ title: "Security remediation" }}
          />
          <Stack.Screen name="AdvocateHandover" component={themedScreen(AdvocateHandoverScreen)} options={{ title: "Primary Advocate handover", headerShown: false }} />
          <Stack.Screen
            name="CareAccessRecertification"
            component={themedScreen(CareAccessRecertificationScreen)}
            options={{ title: "90-day access review", headerShown: false }}
          />
          <Stack.Screen
            name="Notifications"
            component={themedScreen(NotificationsScreen)}
            options={{ title: "Notifications", headerShown: false }}
          />
          <Stack.Screen
            name="NotificationSettings"
            component={themedScreen(NotificationSettingsScreen)}
            options={{ title: "Notification preferences" }}
          />
            </>
          ) : state.accessRole === "patient" ? (
            <>
              <Stack.Screen name="PatientDay" component={themedScreen(PatientDayScreen)} options={{ title: "My Day" }}/>
              <Stack.Screen name="PatientMedications" component={themedScreen(PatientMedicationsScreen)} options={{ title: "My Medications" }}/>
              <Stack.Screen name="PatientAppointments" component={themedScreen(PatientAppointmentsScreen)} options={{ title: "My Appointments" }}/>
              <Stack.Screen name="PatientHealth" component={themedScreen(PatientHealthScreen)} options={{ title: "My Health" }}/>
              <Stack.Screen name="PatientHistory" component={themedScreen(PatientHistoryScreen)} options={{ title: "My Care History" }}/>
              <Stack.Screen name="CareTeamChat" component={themedScreen(CareTeamChatScreen)} options={{ headerShown: false }}/>
              <Stack.Screen name="Assistant" component={themedScreen(EnVizionAIScreen)} options={{ headerShown: false }}/>
              <Stack.Screen name="PrivacyData" component={themedScreen(PrivacyDataScreen)} options={{ title: "Privacy & care sharing" }}/>
              <Stack.Screen name="Accessibility" component={themedScreen(AccessibilityScreen)} options={{ title: "Accessibility & display" }}/>
              <Stack.Screen name="Notifications" component={themedScreen(NotificationsScreen)} options={{ title: "Notifications", headerShown: false }}/>
              <Stack.Screen name="NotificationSettings" component={themedScreen(NotificationSettingsScreen)} options={{ title: "Notification preferences" }}/>
            </>
          ) : (
            <>
              <Stack.Screen name="FamilyAppointments" component={themedScreen(FamilyAppointmentsScreen)}
                options={{title:"Shared appointments",headerShown:false}}/>
              <Stack.Screen name="CareTeamChat" component={themedScreen(CareTeamChatScreen)}
                options={{headerShown:false}}/>
              <Stack.Screen name="FamilyProfile" component={themedScreen(FamilyProfileScreen)}
                options={{title:"Your profile"}}/>
              <Stack.Screen name="PrivacyData" component={themedScreen(PrivacyDataScreen)}
                options={{title:"Account, privacy & data"}}/>
              <Stack.Screen name="Accessibility" component={themedScreen(AccessibilityScreen)}
                options={{title:"Accessibility & display"}}/>
              <Stack.Screen name="Notifications" component={themedScreen(NotificationsScreen)}
                options={{title:"Notifications",headerShown:false}}/>
              <Stack.Screen name="NotificationSettings" component={themedScreen(NotificationSettingsScreen)}
                options={{title:"Notification preferences"}}/>
              <Stack.Screen name="PilotFeedback" component={themedScreen(PilotFeedbackScreen)}
                options={{title:"Pilot feedback"}}/>
            </>
          )}
        </Stack.Navigator>
        </NavigationContainer>
    </>
  );
}

class StaffWorkspaceErrorBoundary extends React.Component<
  { children: React.ReactNode; onSignOut: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <View
        style={{
          flex: 1,
          paddingHorizontal: 25,
          justifyContent: "center",
          gap: 15,
          backgroundColor: C.paper,
        }}
      >
        <Icon name="alert-circle-outline" size={32} color={C.purple} />
        <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 25, color: C.ink }}>
          The staff workspace couldn't open
        </Text>
        <Text style={{
          fontFamily: "DMSans_400Regular",
          fontSize: 14, lineHeight: 22, color: C.muted,
        }}>
          The dashboard encountered an unexpected display error. Your account and care records
          have not been changed. Try reopening the workspace, or sign out safely.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Try reopening the staff workspace"
          onPress={() => this.setState({ failed: false })}
          style={({ pressed }) => ({
            borderRadius: 23,
            minHeight: 50,
            backgroundColor: themeAction(C.purple),
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={{ fontFamily: "DMSans_700Bold", color: themeForeground("#FFFFFF"), fontSize: 14 }}>
            Try opening again
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out of staff workspace"
          onPress={this.props.onSignOut}
          style={{ minHeight: 46, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ fontFamily: "DMSans_600SemiBold", color: C.purple }}>
            Sign out
          </Text>
        </Pressable>
      </View>
    );
  }
}

const staffTabIcons: Record<keyof StaffTabs, string> = {
  StaffToday: "sunny", StaffInbox: "chatbubbles", StaffPeople: "people", StaffGuides: "book", StaffMore: "menu",
};

/** Same bar as the caregiver app. Support sees three tabs, advocates four, admins five. */
function StaffWorkspaceTabs() {
  const motion = useTabMotion();
  const { dark } = useAppearance();
  const role = React.useContext(StaffAccess);
  return (
    <StaffTab.Navigator
      screenOptions={({ route }) => ({
        ...motion,
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: C.purple,
        tabBarInactiveTintColor: mainTabInactiveColor(dark),
        tabBarStyle: mainTabBarStyle(dark),
        tabBarItemStyle: { paddingVertical: 2 },
        tabBarLabelStyle: { ...mainTabLabelStyle, fontSize: 11 },
        tabBarIcon: ({ color, focused }) => (
          <Icon name={staffTabIcons[route.name] + (focused ? "" : "-outline")} color={color} size={23} />
        ),
      })}
    >
      <StaffTab.Screen name="StaffToday" component={themedScreen(StaffWorkspaceScreen)} options={{ tabBarLabel: "Today" }} />
      <StaffTab.Screen name="StaffInbox" component={themedScreen(StaffInboxScreen)} options={{ tabBarLabel: "Inbox" }} />
      {role === "admin" && <StaffTab.Screen name="StaffPeople" component={themedScreen(PilotAdminScreen)} options={{ tabBarLabel: "People" }} />}
      {role !== "support" && <StaffTab.Screen name="StaffGuides" component={themedScreen(StaffClinicalContentScreen)} options={{ tabBarLabel: "Guides" }} />}
      <StaffTab.Screen name="StaffMore" component={themedScreen(StaffMoreScreen)} options={{ tabBarLabel: "More" }} />
    </StaffTab.Navigator>
  );
}

function StaffSignedInApp({ role }: { role: StaffMembership["role"] }) {
  const reducedMotion = React.useContext(ReducedMotion);
  const { dark } = useAppearance();
  const { signOut } = useAuth();
  return (
    <StaffWorkspaceErrorBoundary onSignOut={() => void signOut()}>
      <StaffAccess.Provider value={role}>
      <ProfileAvatarProvider>
        <NotificationsProvider>
      <NavigationContainer
      theme={{
          ...(dark ? DarkTheme : DefaultTheme),
          colors: {
            ...(dark ? DarkTheme.colors : DefaultTheme.colors),
          background: C.paper,
          primary: C.purple,
          card: C.paper,
          text: C.ink,
          border: C.line,
        },
      }}
    >
      <StaffStack.Navigator
        {...stackMotion}
        initialRouteName="StaffWorkspace"
        screenOptions={{
          headerStyle: { backgroundColor: C.paper },
          headerShadowVisible: false,
          headerTintColor: C.purple,
          headerTitleStyle: {
            fontFamily: "DMSans_600SemiBold",
            fontSize: 15,
          },
          headerBackTitle: "Back",
          contentStyle: { backgroundColor: C.paper },
          animation: reducedMotion ? "none" : "fade",
        }}
      >
        <StaffStack.Screen name="StaffWorkspace" component={themedScreen(StaffWorkspaceTabs)} options={{ headerShown: false }} />
        <StaffStack.Screen name="StaffSupportThread" component={themedScreen(StaffSupportThreadScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="StaffInvite" component={themedScreen(StaffInviteScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="PilotInvite" component={themedScreen(PilotInviteScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="PilotParticipant" component={themedScreen(PilotParticipantScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="PilotIntelligence" component={themedScreen(PilotIntelligenceScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="LaunchCenter" component={themedScreen(LaunchCenterScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="PilotFeedbackAdmin" component={themedScreen(PilotFeedbackAdminScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="ProgramDocuments" component={themedScreen(ProgramDocumentsScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="AppHealth" component={themedScreen(AppHealthScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="AccessGovernanceAdmin" component={themedScreen(AccessGovernanceAdminScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="AdminActivity" component={themedScreen(AdminActivityScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen name="ClinicalContentEditor" component={themedScreen(ClinicalContentEditorScreen)} options={{ headerShown: false }} />
        <StaffStack.Screen
          name="Notifications"
          component={themedScreen(NotificationsScreen)}
          options={{ title: "Notifications", headerShown: false }}
        />
        <StaffStack.Screen
          name="NotificationSettings"
          component={themedScreen(NotificationSettingsScreen)}
          options={{ title: "Notification preferences" }}
        />
      </StaffStack.Navigator>
    </NavigationContainer>
        </NotificationsProvider>
      </ProfileAvatarProvider>
      </StaffAccess.Provider>
    </StaffWorkspaceErrorBoundary>
  );
}

function AuthGate() {
  const { session, loading, recoveryMode, startupError, retryStartup, signOut } = useAuth();
  const [staff, setStaff] = useState<StaffMembership | null>(null);
  const [verifiedAccount, setVerifiedAccount] = useState<string | null>(null);
  const [staffError, setStaffError] = useState("");
  const [staffRetry, setStaffRetry] = useState(0);

  useEffect(() => {
    let active = true;

    if (!session) {
      setStaff(null);
      setStaffError("");
      setVerifiedAccount(null);
      return () => {
        active = false;
      };
    }

    setVerifiedAccount(null);
    setStaffError("");

    withStartupTimeout(
      getStaffMembership(session.user.id, false),
      9000,
      "Workspace verification is taking longer than expected.",
    )
      .then((membership) => {
        if (!active) return;
        setStaff(membership);
      })
      .catch((error) => {
        if (!active) return;
        setStaff(null);
        setStaffError(
          error instanceof Error
            ? error.message
            : "We could not verify your workspace access. Check your connection and try again.",
        );
      })
      .finally(() => {
        if (active) setVerifiedAccount(session.user.id);
      });

    return () => {
      active = false;
    };
  }, [session?.user.id, staffRetry]);

  if (loading) return <StartupMark />;

  if (startupError) {
    return (
      <View
        style={{
          flex: 1,
          padding: 28,
          justifyContent: "center",
          backgroundColor: C.paper,
          gap: 14,
        }}
      >
        <Icon name="cloud-offline-outline" size={32} color={C.purple} />
        <Text style={{ fontFamily: "DMSans_700Bold", fontSize: 23, color: C.ink }}>
          We couldn't finish opening your account.
        </Text>
        <Text accessibilityRole="alert" style={{ fontSize: 14, lineHeight: 21, color: C.muted }}>
          {startupError} Check your connection, then try again. Your care records have not been changed.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry account loading"
          onPress={retryStartup}
          style={({ pressed }) => ({
            minHeight: 52,
            borderRadius: 26,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: themeAction(C.purple),
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={{ color: themeForeground("#FFFFFF"), fontFamily: "DMSans_700Bold" }}>
            Try again
          </Text>
        </Pressable>
      </View>
    );
  }

  if (session && recoveryMode) return <PasswordRecoveryScreen />;
  if (!session) return <AuthScreen />;
  if (verifiedAccount !== session.user.id) return <StartupMark />;

  if (staffError) {
    return (
      <View
        style={{
          flex: 1,
          padding: 28,
          justifyContent: "center",
          backgroundColor: C.paper,
          gap: 14,
        }}
      >
        <Text
          style={{
            fontFamily: "DMSans_700Bold",
            fontSize: 24,
            color: C.ink,
          }}
        >
          Workspace verification failed
        </Text>
        <Text
          style={{
            fontFamily: "DMSans_400Regular",
            fontSize: 14,
            lineHeight: 22,
            color: C.muted,
          }}
        >
          {staffError}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry workspace verification"
          onPress={() => setStaffRetry((attempt) => attempt + 1)}
          style={({ pressed }) => ({
            minHeight: 52,
            borderRadius: 26,
            backgroundColor: themeAction(C.purple),
            alignItems: "center",
            justifyContent: "center",
            opacity: pressed ? 0.8 : 1,
          })}
        >
          <Text style={{ color: themeForeground("#FFFFFF"), fontFamily: "DMSans_700Bold" }}>
            Try again
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          onPress={() => void signOut()}
          style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ color: C.purple, fontFamily: "DMSans_600SemiBold" }}>
            Sign out
          </Text>
        </Pressable>
      </View>
    );
  }

  if (staff) return <StaffSignedInApp key={session.user.id} role={staff.role} />;

  return (
    <ProfileAvatarProvider key={session.user.id}>
      <PilotConsentGate>
        <SignedInApp />
      </PilotConsentGate>
    </ProfileAvatarProvider>
  );
}

function AppShell() {
  const { dark, ready } = useAppearance();
  const { width } = useWindowDimensions();
  const { session, loading, startupError } = useAuth();
  const [wideStage, setWideStage] = useState(false);
  const fullWidth = (session ? wideStage : !loading && !startupError) && width >= AUTH_WIDE_MIN_WIDTH;
  const reducedMotion = useReducedMotion();
  const [fontsTimedOut, setFontsTimedOut] = useState(false);
  const [loaded, error] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    Lora_500Medium,
    Lora_600SemiBold,
  });

  useEffect(() => {
    if (loaded || error) return;
    const timeout = setTimeout(() => setFontsTimedOut(true), 8000);
    return () => clearTimeout(timeout);
  }, [loaded, error]);

  const fontsReady = loaded || Boolean(error) || fontsTimedOut;

  if (!fontsReady || !ready) return <StartupMark />;

  return (
    <SafeAreaProvider>
      <View
        style={{ flex: 1, backgroundColor: dark ? "#17151F" : "#EDE5EF", alignItems: "center" }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: fullWidth ? undefined : 480,
            flex: 1,
            backgroundColor: C.paper,
            ...(Platform.OS === "web"
              ? { boxShadow: dark ? "0 0 65px #00000055" : "0 0 80px #59306818" }
              : {}),
          }}
        >
          <SafeAreaView style={{ flex: 1 }} edges={["top", "bottom"]}>
            <ReducedMotion.Provider value={reducedMotion ?? true}>
              <WideStage.Provider value={setWideStage}>
                <AuthGate />
              </WideStage.Provider>
              <ConfirmHost />
            </ReducedMotion.Provider>
          </SafeAreaView>
        </View>
      </View>
      <StatusBarTint dark={dark} />
    </SafeAreaProvider>
  );
}

export default function App() {
  return <AppearanceProvider><AuthProvider><AppShell /></AuthProvider></AppearanceProvider>;
}
