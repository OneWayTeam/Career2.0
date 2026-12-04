import React, { useMemo } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Building2, Compass, FileCheck2, ScrollText, Shield } from 'lucide-react-native';
import {
  AdminAiMonitorScreen,
  AdminAuditLogScreen,
  AdminContentDiagnosticsScreen,
  AdminOrgsUsersScreen,
  AdminOverviewScreen,
} from '@/features/admin';
import { NotificationsScreen, ProfileScreen, SettingsScreen } from '@/features/student';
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
  AdminAiStackParamList,
  AdminAuditStackParamList,
  AdminContentStackParamList,
  AdminOrgsStackParamList,
  AdminOverviewStackParamList,
  AdminTabParamList,
} from './types';

const OverviewStack = createNativeStackNavigator<AdminOverviewStackParamList>();
const OrgsStack = createNativeStackNavigator<AdminOrgsStackParamList>();
const ContentStack = createNativeStackNavigator<AdminContentStackParamList>();
const AiStack = createNativeStackNavigator<AdminAiStackParamList>();
const AuditStack = createNativeStackNavigator<AdminAuditStackParamList>();
const AdminTab = createBottomTabNavigator<AdminTabParamList>();

function AdminOverviewStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <OverviewStack.Navigator initialRouteName="Overview" screenOptions={options}>
      <OverviewStack.Screen name="Overview" component={AdminOverviewScreen} />
      <OverviewStack.Screen name="SystemAnalytics" component={AdminOverviewScreen} />
      <OverviewStack.Screen name="Users" component={AdminOrgsUsersScreen} />
      <OverviewStack.Screen name="Settings" component={SettingsScreen} />
      <OverviewStack.Screen name="Profile" component={ProfileScreen} />
      <OverviewStack.Screen name="Notifications" component={NotificationsScreen} />
    </OverviewStack.Navigator>
  );
}

function AdminOrgsStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <OrgsStack.Navigator initialRouteName="Organizations" screenOptions={options}>
      <OrgsStack.Screen name="Organizations" component={AdminOrgsUsersScreen} />
      <OrgsStack.Screen name="OrganizationDetail" component={AdminOrgsUsersScreen} />
      <OrgsStack.Screen name="ApproveOrganization" component={AdminOrgsUsersScreen} />
      <OrgsStack.Screen name="Settings" component={SettingsScreen} />
      <OrgsStack.Screen name="Profile" component={ProfileScreen} />
      <OrgsStack.Screen name="Notifications" component={NotificationsScreen} />
    </OrgsStack.Navigator>
  );
}

function AdminContentStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <ContentStack.Navigator initialRouteName="DiagnosticsConfig" screenOptions={options}>
      <ContentStack.Screen name="DiagnosticsConfig" component={AdminContentDiagnosticsScreen} />
      <ContentStack.Screen name="QuestionEditor" component={AdminContentDiagnosticsScreen} />
      <ContentStack.Screen name="ImportExport" component={AdminContentDiagnosticsScreen} />
      <ContentStack.Screen name="LegalDocs" component={AdminContentDiagnosticsScreen} />
      <ContentStack.Screen name="LegalVersionEditor" component={AdminContentDiagnosticsScreen} />
      <ContentStack.Screen name="ConsentRegistry" component={AdminContentDiagnosticsScreen} />
      <ContentStack.Screen name="Settings" component={SettingsScreen} />
      <ContentStack.Screen name="Profile" component={ProfileScreen} />
      <ContentStack.Screen name="Notifications" component={NotificationsScreen} />
    </ContentStack.Navigator>
  );
}

function AdminAiStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <AiStack.Navigator initialRouteName="AiMonitor" screenOptions={options}>
      <AiStack.Screen name="AiMonitor" component={AdminAiMonitorScreen} />
      <AiStack.Screen name="AiRequestDetail" component={AdminAiMonitorScreen} />
      <AiStack.Screen name="Settings" component={SettingsScreen} />
      <AiStack.Screen name="Profile" component={ProfileScreen} />
      <AiStack.Screen name="Notifications" component={NotificationsScreen} />
    </AiStack.Navigator>
  );
}

function AdminAuditStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <AuditStack.Navigator initialRouteName="AuditLogs" screenOptions={options}>
      <AuditStack.Screen name="AuditLogs" component={AdminAuditLogScreen} />
      <AuditStack.Screen name="Settings" component={SettingsScreen} />
      <AuditStack.Screen name="Profile" component={ProfileScreen} />
      <AuditStack.Screen name="Notifications" component={NotificationsScreen} />
    </AuditStack.Navigator>
  );
}

export function AdminNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const tabScreenOptions = useMemo(
    () => buildBottomTabScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <AdminTab.Navigator
      initialRouteName="AdminOverviewTab"
      screenOptions={tabScreenOptions}
      tabBar={(props) => <LiquidGlassTabBar {...props} />}
    >
      <AdminTab.Screen
        name="AdminOverviewTab"
        component={AdminOverviewStackNavigator}
        options={{
          title: ru.tabs.admin.overview,
          tabBarLabel: ru.tabs.admin.overview,
          tabBarButtonTestID: 'admin-tab-overview',
          tabBarIcon: ({ color, focused }) => (
            <Shield
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      <AdminTab.Screen
        name="AdminOrgsTab"
        component={AdminOrgsStackNavigator}
        options={{
          title: ru.tabs.admin.orgs,
          tabBarLabel: ru.tabs.admin.orgs,
          tabBarButtonTestID: 'admin-tab-orgs',
          tabBarIcon: ({ color, focused }) => (
            <Building2
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      <AdminTab.Screen
        name="AdminContentTab"
        component={AdminContentStackNavigator}
        options={{
          title: ru.tabs.admin.content,
          tabBarLabel: ru.tabs.admin.content,
          tabBarButtonTestID: 'admin-tab-content',
          tabBarIcon: ({ color, focused }) => (
            <FileCheck2
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      <AdminTab.Screen
        name="AdminAiTab"
        component={AdminAiStackNavigator}
        options={{
          title: ru.tabs.admin.ai,
          tabBarLabel: ru.tabs.admin.ai,
          tabBarButtonTestID: 'admin-tab-ai',
          tabBarIcon: ({ color, focused }) => (
            <Compass
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
      <AdminTab.Screen
        name="AdminAuditTab"
        component={AdminAuditStackNavigator}
        options={{
          title: ru.tabs.admin.audit,
          tabBarLabel: ru.tabs.admin.audit,
          tabBarButtonTestID: 'admin-tab-audit',
          tabBarIcon: ({ color, focused }) => (
            <ScrollText
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
          ),
        }}
      />
    </AdminTab.Navigator>
  );
}
