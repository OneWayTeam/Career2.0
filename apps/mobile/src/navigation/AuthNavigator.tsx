import React, { useMemo } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  ForgotPasswordScreen,
  LoginScreen,
  OnboardingScreen,
  ProfileSetupScreen,
  RegisterFormScreen,
  RegisterRoleScreen,
  SplashScreen,
  WelcomeScreen,
} from '@/features/auth';
import { useAuthStore } from '@/store';
import { useTheme } from '@/theme';
import { buildStackScreenOptions } from './tabBarOptions';
import type { AuthStackParamList } from './types';

const AuthStack = createNativeStackNavigator<AuthStackParamList>();

export function AuthNavigator(): React.ReactElement {
  const { theme, reduceMotion } = useTheme();
  const hasCompletedOnboarding = useAuthStore((state) => state.hasCompletedOnboarding);

  const screenOptions = useMemo(
    () => buildStackScreenOptions(theme, reduceMotion),
    [theme, reduceMotion],
  );

  return (
    <AuthStack.Navigator
      initialRouteName={hasCompletedOnboarding ? 'Welcome' : 'Onboarding'}
      screenOptions={screenOptions}
    >
      <AuthStack.Screen name="Splash" component={SplashScreen} />
      <AuthStack.Screen name="Onboarding" component={OnboardingScreen} />
      <AuthStack.Screen name="Welcome" component={WelcomeScreen} />
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="RegisterRole" component={RegisterRoleScreen} />
      <AuthStack.Screen name="RegisterForm" component={RegisterFormScreen} />
      <AuthStack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
      <AuthStack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
    </AuthStack.Navigator>
  );
}
