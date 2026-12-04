import React, { useMemo } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  createNativeStackNavigator,
  type NativeStackNavigationOptions,
  type NativeStackScreenProps,
} from '@react-navigation/native-stack';
import { BookOpen, Briefcase, Compass, Home, LayoutGrid } from 'lucide-react-native';
import { AiAssistantScreen } from '@/features/assistant';
import {
  AdmissionAnalyticsScreen,
  AdmissionCalculatorScreen,
  CareerAnalyticsScreen,
  SpecialtiesListScreen,
  SpecialtyDetailScreen,
  SpecialtyMatchingScreen,
  VacanciesListScreen,
  VacancyDetailScreen,
} from '@/features/career';
import {
  DiagnosticResultsScreen,
  DiagnosticRunnerScreen,
  DiagnosticsHubScreen,
  SkillsProfileScreen,
} from '@/features/diagnostics';
import {
  AssignmentScreen,
  CourseDetailScreen,
  CoursesCatalogScreen,
  LessonScreen,
  TrialDetailScreen,
  TrialsListScreen,
} from '@/features/education';
import {
  AchievementsScreen,
  CareerRoadmapScreen,
  MoreScreen,
  NotificationsScreen,
  ProfileScreen,
  SettingsScreen,
  StudentDashboardScreen,
} from '@/features/student';
import { ru } from '@/localization';
import { useTheme } from '@/theme';
import { LiquidGlassTabBar } from './LiquidGlassTabBar';
import {
  TAB_ICON_ACTIVE_STROKE_WIDTH,
  TAB_ICON_INACTIVE_STROKE_WIDTH,
  TAB_ICON_SIZE,
  buildBottomTabScreenOptions,
  buildStackScreenOptions,
} from './tabBarOptions';
import type {
  StudentAssistantStackParamList,
  StudentCatalogStackParamList,
  StudentMoreStackParamList,
  StudentRoadmapStackParamList,
  StudentTabParamList,
  StudentTrialsStackParamList,
} from './types';

const RoadmapStack = createNativeStackNavigator<StudentRoadmapStackParamList>();
const TrialsStack = createNativeStackNavigator<StudentTrialsStackParamList>();
const CatalogStack = createNativeStackNavigator<StudentCatalogStackParamList>();
const AssistantStack = createNativeStackNavigator<StudentAssistantStackParamList>();
const MoreStack = createNativeStackNavigator<StudentMoreStackParamList>();
const StudentTab = createBottomTabNavigator<StudentTabParamList>();

function DiagnosticsHubRoute(): React.ReactElement {
  return <DiagnosticsHubScreen />;
}

function DiagnosticRunnerRoute(
  props: NativeStackScreenProps<StudentRoadmapStackParamList, 'DiagnosticRunner'>,
): React.ReactElement {
  return <DiagnosticRunnerScreen route={{ params: props.route.params }} />;
}

function DiagnosticResultsRoute(
  props: NativeStackScreenProps<StudentRoadmapStackParamList, 'DiagnosticResults'>,
): React.ReactElement {
  return <DiagnosticResultsScreen route={{ params: props.route.params }} />;
}

function TrialsDiagnosticRunnerRoute(
  props: NativeStackScreenProps<StudentTrialsStackParamList, 'DiagnosticRunner'>,
): React.ReactElement {
  return <DiagnosticRunnerScreen route={{ params: props.route.params }} />;
}

function TrialsDiagnosticResultsRoute(
  props: NativeStackScreenProps<StudentTrialsStackParamList, 'DiagnosticResults'>,
): React.ReactElement {
  return <DiagnosticResultsScreen route={{ params: props.route.params }} />;
}

function SkillsProfileRoute(): React.ReactElement {
  return <SkillsProfileScreen />;
}

function CatalogSpecialtyMatchingRoute(): React.ReactElement {
  return <SpecialtyMatchingScreen />;
}

function CatalogCareerAnalyticsRoute(): React.ReactElement {
  return <CareerAnalyticsScreen />;
}

function CatalogVacanciesRoute(): React.ReactElement {
  return <VacanciesListScreen />;
}

function CatalogVacancyDetailRoute(
  props: NativeStackScreenProps<StudentCatalogStackParamList, 'VacancyDetail'>,
): React.ReactElement {
  return <VacancyDetailScreen vacancyId={props.route.params?.vacancyId} />;
}

function TrialsListRoute(
  props: NativeStackScreenProps<StudentTrialsStackParamList, 'Trials'>,
): React.ReactElement {
  return <TrialsListScreen route={{ params: props.route.params }} />;
}

function TrialDetailRoute(
  props: NativeStackScreenProps<StudentTrialsStackParamList, 'TrialDetail'>,
): React.ReactElement {
  return <TrialDetailScreen route={{ params: props.route.params }} />;
}

function CoursesCatalogRoute(): React.ReactElement {
  return <CoursesCatalogScreen />;
}

function CourseDetailRoute(
  props: NativeStackScreenProps<StudentTrialsStackParamList, 'CourseDetail'>,
): React.ReactElement {
  return <CourseDetailScreen route={{ params: props.route.params }} />;
}

function LessonRoute(
  props: NativeStackScreenProps<StudentTrialsStackParamList, 'Lesson'>,
): React.ReactElement {
  return <LessonScreen route={{ params: props.route.params }} />;
}

function AssignmentRoute(
  props: NativeStackScreenProps<StudentTrialsStackParamList, 'Assignment'>,
): React.ReactElement {
  return <AssignmentScreen route={{ params: props.route.params }} />;
}

function StudentRoadmapStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <RoadmapStack.Navigator initialRouteName="Dashboard" screenOptions={options}>
      <RoadmapStack.Screen name="Dashboard" component={StudentDashboardScreen} />
      <RoadmapStack.Screen name="Roadmap" component={CareerRoadmapScreen} />
      <RoadmapStack.Screen name="RoadmapNodeDetail" component={CareerRoadmapScreen} />
      <RoadmapStack.Screen name="Diagnostics" component={DiagnosticsHubRoute} />
      <RoadmapStack.Screen name="DiagnosticRunner" component={DiagnosticRunnerRoute} />
      <RoadmapStack.Screen name="DiagnosticResults" component={DiagnosticResultsRoute} />
      <RoadmapStack.Screen name="Skills" component={SkillsProfileRoute} />
      <RoadmapStack.Screen name="SoftSkills" component={SkillsProfileRoute} />
      <RoadmapStack.Screen name="Achievements" component={AchievementsScreen} />
      <RoadmapStack.Screen name="Notifications" component={NotificationsScreen} />
      <RoadmapStack.Screen name="Profile" component={ProfileScreen} />
      <RoadmapStack.Screen name="Settings" component={SettingsScreen} />
    </RoadmapStack.Navigator>
  );
}

function StudentTrialsStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );
  const hubOptions = useMemo<NativeStackNavigationOptions>(
    () => ({
      animation: reduceMotion ? 'none' : 'fade',
      animationDuration: reduceMotion ? 0 : 150,
      gestureEnabled: true,
    }),
    [reduceMotion],
  );

  return (
    <TrialsStack.Navigator initialRouteName="Trials" screenOptions={options}>
      <TrialsStack.Screen name="Trials" component={TrialsListRoute} options={hubOptions} />
      <TrialsStack.Screen name="TrialDetail" component={TrialDetailRoute} />
      <TrialsStack.Screen name="Courses" component={CoursesCatalogRoute} options={hubOptions} />
      <TrialsStack.Screen name="CourseDetail" component={CourseDetailRoute} />
      <TrialsStack.Screen name="Lesson" component={LessonRoute} />
      <TrialsStack.Screen name="Assignment" component={AssignmentRoute} />
      <TrialsStack.Screen name="Diagnostics" component={DiagnosticsHubRoute} options={hubOptions} />
      <TrialsStack.Screen name="DiagnosticRunner" component={TrialsDiagnosticRunnerRoute} />
      <TrialsStack.Screen name="DiagnosticResults" component={TrialsDiagnosticResultsRoute} />
      <TrialsStack.Screen name="Skills" component={SkillsProfileRoute} options={hubOptions} />
    </TrialsStack.Navigator>
  );
}

function StudentCatalogStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );
  const hubOptions = useMemo<NativeStackNavigationOptions>(
    () => ({
      animation: reduceMotion ? 'none' : 'fade',
      animationDuration: reduceMotion ? 0 : 150,
      gestureEnabled: true,
    }),
    [reduceMotion],
  );

  return (
    <CatalogStack.Navigator initialRouteName="Specialties" screenOptions={options}>
      <CatalogStack.Screen
        name="Specialties"
        component={SpecialtiesListScreen}
        options={hubOptions}
      />
      <CatalogStack.Screen name="SpecialtyDetail" component={SpecialtyDetailScreen} />
      <CatalogStack.Screen
        name="SpecialtyCompare"
        component={SpecialtyMatchingScreen}
        options={hubOptions}
      />
      <CatalogStack.Screen
        name="SpecialtyMatching"
        component={CatalogSpecialtyMatchingRoute}
        options={hubOptions}
      />
      <CatalogStack.Screen
        name="AdmissionCalculator"
        component={AdmissionCalculatorScreen}
        options={hubOptions}
      />
      <CatalogStack.Screen
        name="AdmissionAnalytics"
        component={AdmissionAnalyticsScreen}
        options={hubOptions}
      />
      <CatalogStack.Screen
        name="CareerAnalytics"
        component={CatalogCareerAnalyticsRoute}
        options={hubOptions}
      />
      <CatalogStack.Screen
        name="Vacancies"
        component={CatalogVacanciesRoute}
        options={hubOptions}
      />
      <CatalogStack.Screen name="VacancyDetail" component={CatalogVacancyDetailRoute} />
    </CatalogStack.Navigator>
  );
}

function StudentAssistantStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <AssistantStack.Navigator initialRouteName="AiAssistant" screenOptions={options}>
      <AssistantStack.Screen name="AiAssistant" component={AiAssistantScreen} />
    </AssistantStack.Navigator>
  );
}

function StudentMoreStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <MoreStack.Navigator initialRouteName="MoreMenu" screenOptions={options}>
      <MoreStack.Screen name="MoreMenu" component={MoreScreen} />
      <MoreStack.Screen name="CareerAnalytics" component={CareerAnalyticsScreen} />
      <MoreStack.Screen name="Vacancies" component={VacanciesListScreen} />
      <MoreStack.Screen name="VacancyDetail" component={VacancyDetailScreen} />
      <MoreStack.Screen name="Achievements" component={AchievementsScreen} />
      <MoreStack.Screen name="Notifications" component={NotificationsScreen} />
      <MoreStack.Screen name="Profile" component={ProfileScreen} />
      <MoreStack.Screen name="Settings" component={SettingsScreen} />
    </MoreStack.Navigator>
  );
}

export function StudentNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const tabScreenOptions = useMemo(
    () => buildBottomTabScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <StudentTab.Navigator
      initialRouteName="RoadmapTab"
      screenOptions={tabScreenOptions}
      tabBar={(props) => <LiquidGlassTabBar {...props} />}
    >
      <StudentTab.Screen
        name="RoadmapTab"
        component={StudentRoadmapStackNavigator}
        options={{
          title: ru.tabs.student.roadmap,
          tabBarLabel: ru.tabs.student.roadmap,
          tabBarButtonTestID: 'student-tab-roadmap',
          tabBarIcon: ({ color, focused }) => (
            <Home
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      <StudentTab.Screen
        name="TrialsTab"
        component={StudentTrialsStackNavigator}
        options={{
          title: ru.tabs.student.trials,
          tabBarLabel: ru.tabs.student.trials,
          tabBarButtonTestID: 'student-tab-trials',
          tabBarIcon: ({ color, focused }) => (
            <BookOpen
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      <StudentTab.Screen
        name="CatalogTab"
        component={StudentCatalogStackNavigator}
        options={{
          title: ru.tabs.student.catalog,
          tabBarLabel: ru.tabs.student.catalog,
          tabBarButtonTestID: 'student-tab-catalog',
          tabBarIcon: ({ color, focused }) => (
            <Briefcase
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      <StudentTab.Screen
        name="AssistantTab"
        component={StudentAssistantStackNavigator}
        options={{
          title: ru.tabs.student.assistant,
          tabBarLabel: ru.tabs.student.assistant,
          tabBarButtonTestID: 'student-tab-assistant',
          tabBarIcon: ({ color, focused }) => (
            <Compass
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      <StudentTab.Screen
        name="MoreTab"
        component={StudentMoreStackNavigator}
        options={{
          title: ru.tabs.student.more,
          tabBarLabel: ru.tabs.student.more,
          tabBarButtonTestID: 'student-tab-more',
          popToTopOnBlur: true,
          tabBarIcon: ({ color, focused }) => (
            <LayoutGrid
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
    </StudentTab.Navigator>
  );
}
