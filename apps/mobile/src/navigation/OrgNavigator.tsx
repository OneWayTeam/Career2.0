import React, { useMemo } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { hasPermission } from '@career-nav/domain';
import type { OrgSubRole } from '@career-nav/shared-types';
import {
  OrgAdmissionsScreen,
  OrgAnalyticsScreen,
  OrgCoursesScreen,
  OrgDashboardScreen,
  OrgGroupsStudentsScreen,
  OrgReviewDetailScreen,
  OrgReviewsScreen,
  OrgStaffScreen,
} from '@/features/organization';
import { NotificationsScreen, ProfileScreen, SettingsScreen } from '@/features/student';
import { ru } from '@/localization';
import { useAuthStore } from '@/store';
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
  OrgAnalyticsStackParamList,
  OrgDashboardStackParamList,
  OrgMoreStackParamList,
  OrgTabParamList,
  OrgWorkspaceStackParamList,
} from './types';

const DashboardStack = createNativeStackNavigator<OrgDashboardStackParamList>();
const WorkspaceStack = createNativeStackNavigator<OrgWorkspaceStackParamList>();
const AnalyticsStack = createNativeStackNavigator<OrgAnalyticsStackParamList>();
const MoreStack = createNativeStackNavigator<OrgMoreStackParamList>();
const OrgTab = createBottomTabNavigator<OrgTabParamList>();

export interface OrgWorkspaceTabConfig {
  initialRouteName: keyof OrgWorkspaceStackParamList;
  label: string;
  Icon: LucideIcon;
  showAnalyticsTab: boolean;
}

export function resolveOrgWorkspaceConfig(subRole: OrgSubRole): OrgWorkspaceTabConfig {
  const showAnalyticsTab = hasPermission('ORGANIZATION', subRole, 'org:read_admissions');

  const staffWorkspace: OrgWorkspaceTabConfig = {
    initialRouteName: 'Staff',
    label: ru.tabs.organization.staff,
    Icon: UserCog,
    showAnalyticsTab,
  };
  if (hasPermission('ORGANIZATION', subRole, 'org:manage_staff')) return staffWorkspace;

  if (hasPermission('ORGANIZATION', subRole, 'org:review_submissions')) {
    return {
      initialRouteName: 'Reviews',
      label: ru.tabs.organization.reviews,
      Icon: ClipboardCheck,
      showAnalyticsTab,
    };
  }

  if (hasPermission('ORGANIZATION', subRole, 'org:manage_courses')) {
    return {
      initialRouteName: 'Courses',
      label: ru.tabs.organization.courses,
      Icon: BookOpen,
      showAnalyticsTab,
    };
  }

  if (hasPermission('ORGANIZATION', subRole, 'org:manage_groups')) {
    return {
      initialRouteName: 'Groups',
      label: ru.tabs.organization.groups,
      Icon: Users,
      showAnalyticsTab,
    };
  }

  if (hasPermission('ORGANIZATION', subRole, 'org:manage_admissions')) {
    return {
      initialRouteName: 'Admissions',
      label: ru.tabs.organization.admissions,
      Icon: GraduationCap,
      showAnalyticsTab,
    };
  }

  return staffWorkspace;
}

function OrgReviewDetailRoute(): React.ReactElement {
  return <OrgReviewDetailScreen />;
}

function OrgDashboardStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <DashboardStack.Navigator initialRouteName="Dashboard" screenOptions={options}>
      <DashboardStack.Screen name="Dashboard" component={OrgDashboardScreen} />
      <DashboardStack.Screen name="PendingVerification" component={OrgDashboardScreen} />
    </DashboardStack.Navigator>
  );
}

function OrgWorkspaceStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const user = useAuthStore((state) => state.user);
  const activeSubRole: OrgSubRole = user?.activeOrgSubRole ?? user?.orgSubRoles[0] ?? 'ORG_ADMIN';
  const config = useMemo(() => resolveOrgWorkspaceConfig(activeSubRole), [activeSubRole]);
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <WorkspaceStack.Navigator
      key={`org-workspace-${activeSubRole}`}
      initialRouteName={config.initialRouteName}
      screenOptions={options}
    >
      <WorkspaceStack.Screen name="Staff" component={OrgStaffScreen} />
      <WorkspaceStack.Screen name="Groups" component={OrgGroupsStudentsScreen} />
      <WorkspaceStack.Screen name="Students" component={OrgGroupsStudentsScreen} />
      <WorkspaceStack.Screen name="Courses" component={OrgCoursesScreen} />
      <WorkspaceStack.Screen name="CourseEditor" component={OrgCoursesScreen} />
      <WorkspaceStack.Screen name="Reviews" component={OrgReviewsScreen} />
      <WorkspaceStack.Screen name="ReviewDetail" component={OrgReviewDetailRoute} />
      <WorkspaceStack.Screen name="Admissions" component={OrgAdmissionsScreen} />
      <WorkspaceStack.Screen name="EnrollmentReview" component={OrgAdmissionsScreen} />
      <WorkspaceStack.Screen name="PassingScores" component={OrgAdmissionsScreen} />
    </WorkspaceStack.Navigator>
  );
}

function OrgAnalyticsStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <AnalyticsStack.Navigator initialRouteName="OrgAnalytics" screenOptions={options}>
      <AnalyticsStack.Screen name="OrgAnalytics" component={OrgAnalyticsScreen} />
      <AnalyticsStack.Screen name="Reports" component={OrgAnalyticsScreen} />
      <AnalyticsStack.Screen name="Admissions" component={OrgAdmissionsScreen} />
      <AnalyticsStack.Screen name="PassingScores" component={OrgAdmissionsScreen} />
    </AnalyticsStack.Navigator>
  );
}

function OrgMoreStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <MoreStack.Navigator initialRouteName="Settings" screenOptions={options}>
      <MoreStack.Screen name="Settings" component={SettingsScreen} />
      <MoreStack.Screen name="Profile" component={ProfileScreen} />
      <MoreStack.Screen name="Notifications" component={NotificationsScreen} />
      <MoreStack.Screen name="Staff" component={OrgStaffScreen} />
    </MoreStack.Navigator>
  );
}

export function OrgNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const user = useAuthStore((state) => state.user);
  const activeSubRole: OrgSubRole = user?.activeOrgSubRole ?? user?.orgSubRoles[0] ?? 'ORG_ADMIN';
  const workspaceConfig = useMemo(() => resolveOrgWorkspaceConfig(activeSubRole), [activeSubRole]);
  const tabScreenOptions = useMemo(
    () => buildBottomTabScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );
  const WorkspaceIcon = workspaceConfig.Icon;

  return (
    <OrgTab.Navigator
      key={`org-tabs-${activeSubRole}`}
      initialRouteName="OrgDashboardTab"
      screenOptions={tabScreenOptions}
      tabBar={(props) => <LiquidGlassTabBar {...props} />}
    >
      <OrgTab.Screen
        name="OrgDashboardTab"
        component={OrgDashboardStackNavigator}
        options={{
          title: ru.tabs.organization.dashboard,
          tabBarLabel: ru.tabs.organization.dashboard,
          tabBarButtonTestID: 'org-tab-dashboard',
          tabBarIcon: ({ color, focused }) => (
            <LayoutDashboard
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      <OrgTab.Screen
        name="OrgWorkspaceTab"
        component={OrgWorkspaceStackNavigator}
        options={{
          title: workspaceConfig.label,
          tabBarLabel: workspaceConfig.label,
          tabBarButtonTestID: 'org-tab-workspace',
          tabBarIcon: ({ color, focused }) => (
            <WorkspaceIcon
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      {workspaceConfig.showAnalyticsTab ? (
        <OrgTab.Screen
          name="OrgAnalyticsTab"
          component={OrgAnalyticsStackNavigator}
          options={{
            title: ru.tabs.organization.analytics,
            tabBarLabel: ru.tabs.organization.analytics,
            tabBarButtonTestID: 'org-tab-analytics',
            tabBarIcon: ({ color, focused }) => (
              <BarChart3
                size={TAB_ICON_SIZE}
                color={color}
                strokeWidth={
                  focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH
                }
              />
            ),
          }}
        />
      ) : null}
      <OrgTab.Screen
        name="OrgMoreTab"
        component={OrgMoreStackNavigator}
        options={{
          title: ru.tabs.organization.more,
          tabBarLabel: ru.tabs.organization.more,
          tabBarButtonTestID: 'org-tab-more',
          popToTopOnBlur: true,
          tabBarIcon: ({ color, focused }) => (
            <Settings
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
    </OrgTab.Navigator>
  );
}
