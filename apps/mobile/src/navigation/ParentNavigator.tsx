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
import { LiquidGlassTabBar } from './LiquidGlassTabBar';
import {
  TAB_ICON_ACTIVE_STROKE_WIDTH,
  TAB_ICON_INACTIVE_STROKE_WIDTH,
  TAB_ICON_SIZE,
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
      <HomeStack.Screen name="Notifications" component={NotificationsScreen} />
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
  const { theme, reduceMotion } = useTheme();
  const tabScreenOptions = useMemo(
    () => buildBottomTabScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <ParentTab.Navigator
      initialRouteName="ParentHomeTab"
      screenOptions={tabScreenOptions}
      tabBar={(props) => <LiquidGlassTabBar {...props} />}
    >
      <ParentTab.Screen
        name="ParentHomeTab"
        component={ParentHomeStackNavigator}
        options={{
          title: 'Главная',
          tabBarLabel: 'Главная',
          tabBarButtonTestID: 'parent-tab-home',
          tabBarIcon: ({ color, focused }) => (
            <Home
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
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
          tabBarIcon: ({ color, focused }) => (
            <TrendingUp
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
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
          tabBarIcon: ({ color, focused }) => (
            <ShieldCheck
              size={TAB_ICON_SIZE}
              color={color}
              strokeWidth={focused ? TAB_ICON_ACTIVE_STROKE_WIDTH : TAB_ICON_INACTIVE_STROKE_WIDTH}
            />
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
    </ParentTab.Navigator>
  );
}
