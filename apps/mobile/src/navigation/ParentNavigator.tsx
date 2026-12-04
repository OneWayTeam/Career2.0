import React, { useMemo } from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Home, LayoutGrid, ShieldCheck, TrendingUp } from 'lucide-react-native';
import {
  ParentConsentsScreen,
  ParentDashboardScreen,
  ParentMoreScreen,
  ParentProgressScreen,
  ParentReportsScreen,
} from '@/features/parent';
import { NotificationsScreen, ProfileScreen, SettingsScreen } from '@/features/student';
import { ru } from '@/localization';
import { useTheme } from '@/theme';
import {
  TAB_ICON_SIZE,
  TAB_ICON_STROKE_WIDTH,
  buildBottomTabScreenOptions,
  buildStackScreenOptions,
} from './tabBarOptions';
import type {
  ParentConsentsStackParamList,
  ParentHomeStackParamList,
  ParentMoreStackParamList,
  ParentProgressStackParamList,
  ParentTabParamList,
} from './types';

const HomeStack = createNativeStackNavigator<ParentHomeStackParamList>();
const ProgressStack = createNativeStackNavigator<ParentProgressStackParamList>();
const ConsentsStack = createNativeStackNavigator<ParentConsentsStackParamList>();
const MoreStack = createNativeStackNavigator<ParentMoreStackParamList>();
const ParentTab = createBottomTabNavigator<ParentTabParamList>();

function ParentProgressDefaultRoute(): React.ReactElement {
  return <ParentProgressScreen initialTab="roadmap" />;
}

function ParentDiagnosticsRoute(): React.ReactElement {
  return <ParentProgressScreen initialTab="diagnostics" />;
}

function ParentTrialsRoute(): React.ReactElement {
  return <ParentProgressScreen initialTab="trials" />;
}

function ParentHomeStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <HomeStack.Navigator initialRouteName="Dashboard" screenOptions={options}>
      <HomeStack.Screen name="Dashboard" component={ParentDashboardScreen} />
      <HomeStack.Screen name="ChildDetail" component={ParentDashboardScreen} />
      <HomeStack.Screen name="AddChild" component={ParentDashboardScreen} />
      <HomeStack.Screen name="Recommendations" component={ParentReportsScreen} />
    </HomeStack.Navigator>
  );
}

function ParentProgressStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <ProgressStack.Navigator initialRouteName="Progress" screenOptions={options}>
      <ProgressStack.Screen name="Progress" component={ParentProgressDefaultRoute} />
      <ProgressStack.Screen name="Diagnostics" component={ParentDiagnosticsRoute} />
      <ProgressStack.Screen name="Trials" component={ParentTrialsRoute} />
      <ProgressStack.Screen name="Reports" component={ParentReportsScreen} />
    </ProgressStack.Navigator>
  );
}

function ParentConsentsStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <ConsentsStack.Navigator initialRouteName="Consents" screenOptions={options}>
      <ConsentsStack.Screen name="Consents" component={ParentConsentsScreen} />
      <ConsentsStack.Screen name="SignConsent" component={ParentConsentsScreen} />
      <ConsentsStack.Screen name="WithdrawConsent" component={ParentConsentsScreen} />
    </ConsentsStack.Navigator>
  );
}

function ParentMoreStackNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const options = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <MoreStack.Navigator initialRouteName="MoreMenu" screenOptions={options}>
      <MoreStack.Screen name="MoreMenu" component={ParentMoreScreen} />
      <MoreStack.Screen name="Notifications" component={NotificationsScreen} />
      <MoreStack.Screen name="Settings" component={SettingsScreen} />
      <MoreStack.Screen name="Profile" component={ProfileScreen} />
    </MoreStack.Navigator>
  );
}

export function ParentNavigator(): React.ReactElement {
  const { theme } = useTheme();
  const tabScreenOptions = useMemo(() => buildBottomTabScreenOptions(theme), [theme]);

  return (
    <ParentTab.Navigator initialRouteName="ParentHomeTab" screenOptions={tabScreenOptions}>
      <ParentTab.Screen
        name="ParentHomeTab"
        component={ParentHomeStackNavigator}
        options={{
          title: 'Главная',
          tabBarLabel: 'Главная',
          tabBarButtonTestID: 'parent-tab-home',
          tabBarIcon: ({ color }) => (
            <Home size={TAB_ICON_SIZE} color={color} strokeWidth={TAB_ICON_STROKE_WIDTH} />
          ),
        }}
      />
      <ParentTab.Screen
        name="ParentProgressTab"
        component={ParentProgressStackNavigator}
        options={{
          title: ru.tabs.parent.progress,
          tabBarLabel: ru.tabs.parent.progress,
          tabBarButtonTestID: 'parent-tab-progress',
          tabBarIcon: ({ color }) => (
            <TrendingUp size={TAB_ICON_SIZE} color={color} strokeWidth={TAB_ICON_STROKE_WIDTH} />
          ),
        }}
      />
      <ParentTab.Screen
        name="ParentConsentsTab"
        component={ParentConsentsStackNavigator}
        options={{
          title: ru.tabs.parent.consents,
          tabBarLabel: ru.tabs.parent.consents,
          tabBarButtonTestID: 'parent-tab-consents',
          tabBarIcon: ({ color }) => (
            <ShieldCheck size={TAB_ICON_SIZE} color={color} strokeWidth={TAB_ICON_STROKE_WIDTH} />
          ),
        }}
      />
      <ParentTab.Screen
        name="ParentMoreTab"
        component={ParentMoreStackNavigator}
        options={{
          title: ru.tabs.parent.more,
          tabBarLabel: ru.tabs.parent.more,
          tabBarButtonTestID: 'parent-tab-more',
          tabBarIcon: ({ color }) => (
            <LayoutGrid size={TAB_ICON_SIZE} color={color} strokeWidth={TAB_ICON_STROKE_WIDTH} />
          ),
        }}
      />
    </ParentTab.Navigator>
  );
}
