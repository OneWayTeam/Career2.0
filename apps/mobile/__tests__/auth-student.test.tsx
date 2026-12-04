import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ThemeMode } from '@career-nav/design-tokens';
import { ToastProvider } from '@/components/ui';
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
import {
  AchievementsScreen,
  CareerRoadmapScreen,
  MoreScreen,
  NotificationsScreen,
  ProfileScreen,
  SettingsScreen,
  StudentDashboardScreen,
} from '@/features/student';
import {
  DEMO_ACCESS_CODE,
  DEMO_IDS,
  DEMO_PASSWORD,
  resetMockDatabase,
  setMockCurrentUser,
} from '@/services/mock';
import { preferencesStorage } from '@/storage/preferencesStorage';
import { useAuthStore } from '@/store';
import { THEME_STORAGE_KEY, ThemeProvider } from '@/theme';

function renderWithProviders(ui: React.ReactElement, initialMode: ThemeMode = 'light') {
  return render(
    <ThemeProvider initialMode={initialMode}>
      <ToastProvider>{ui}</ToastProvider>
    </ThemeProvider>,
  );
}

describe('Auth & Student Core Experience', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    await preferencesStorage.clearAll();
    resetMockDatabase();
    setMockCurrentUser(DEMO_IDS.STUDENT_ARTEM);
    useAuthStore.setState({
      session: null,
      user: null,
      isHydrated: true,
      hasCompletedOnboarding: false,
      isLoading: false,
    });
  });

  describe.each<ThemeMode>(['light', 'dark'])(
    'Light and Dark theme parity (%s mode)',
    (themeMode) => {
      it('renders Auth stack screens cleanly in %s theme', async () => {
        const welcome = renderWithProviders(<WelcomeScreen />, themeMode);
        expect(welcome.getByTestId('welcome-login')).toBeTruthy();
        expect(welcome.getByTestId('welcome-register')).toBeTruthy();
        expect(welcome.getByText('Маршрут от школы до карьеры в ГУАП')).toBeTruthy();
        welcome.unmount();

        const onboarding = renderWithProviders(<OnboardingScreen />, themeMode);
        expect(onboarding.getByTestId('onboarding-counter')).toBeTruthy();
        expect(onboarding.getByText('Карьерный маршрут')).toBeTruthy();
        fireEvent.press(onboarding.getByTestId('onboarding-next'));
        expect(onboarding.getByText('Диагностика и профпробы')).toBeTruthy();
        onboarding.unmount();

        const rolePicker = renderWithProviders(<RegisterRoleScreen />, themeMode);
        expect(rolePicker.getByTestId('register-role-STUDENT')).toBeTruthy();
        expect(rolePicker.getByTestId('register-role-PARENT')).toBeTruthy();
        expect(rolePicker.getByTestId('register-role-ORGANIZATION')).toBeTruthy();
        rolePicker.unmount();

        const forgot = renderWithProviders(<ForgotPasswordScreen />, themeMode);
        expect(forgot.getByTestId('forgot-password-email')).toBeTruthy();
        expect(forgot.getByTestId('forgot-password-submit')).toBeTruthy();
        forgot.unmount();

        const setup = renderWithProviders(<ProfileSetupScreen />, themeMode);
        expect(setup.getByTestId('profile-setup-interests')).toBeTruthy();
        expect(setup.getByTestId('profile-setup-save')).toBeTruthy();
        setup.unmount();

        const splash = renderWithProviders(<SplashScreen />, themeMode);
        expect(splash.getByTestId('splash-loader')).toBeTruthy();
        await waitFor(() => {
          expect(useAuthStore.getState().isHydrated).toBe(true);
        });
        splash.unmount();
      });

      it('renders Student Core screens cleanly in %s theme', async () => {
        await useAuthStore.getState().switchDemoRole('STUDENT');

        const dashboard = renderWithProviders(<StudentDashboardScreen />, themeMode);
        await waitFor(() => {
          expect(dashboard.getByTestId('dashboard-goal-card')).toBeTruthy();
        });
        expect(dashboard.getByTestId('dashboard-roadmap-ring')).toBeTruthy();
        expect(dashboard.getByTestId('dashboard-stat-xp')).toBeTruthy();
        dashboard.unmount();

        const achievements = renderWithProviders(<AchievementsScreen />, themeMode);
        await waitFor(() => {
          expect(achievements.getByTestId('achievements-filter')).toBeTruthy();
        });
        achievements.unmount();

        const notifications = renderWithProviders(<NotificationsScreen />, themeMode);
        await waitFor(() => {
          expect(notifications.getByTestId('notifications-filter')).toBeTruthy();
        });
        notifications.unmount();

        const profile = renderWithProviders(<ProfileScreen />, themeMode);
        await waitFor(() => {
          expect(profile.getByTestId('access-code-card')).toBeTruthy();
        });
        expect(profile.getByTestId('access-code-value').props.children).toBe(DEMO_ACCESS_CODE);
        profile.unmount();

        const more = renderWithProviders(<MoreScreen />, themeMode);
        await waitFor(() => {
          expect(more.getByTestId('more-link-profile')).toBeTruthy();
        });
        more.unmount();
      });
    },
  );

  it('validates Login form fields and completes a successful login flow', async () => {
    const { getByTestId, getByText } = renderWithProviders(<LoginScreen />, 'light');

    fireEvent.press(getByTestId('login-submit'));

    await waitFor(() => {
      expect(getByText('Введите электронную почту')).toBeTruthy();
      expect(getByText('Введите пароль')).toBeTruthy();
    });
    expect(useAuthStore.getState().session).toBeNull();

    fireEvent.changeText(getByTestId('login-email'), 'artem.sokolov@guap.ru');
    fireEvent.changeText(getByTestId('login-password'), 'WrongPass999');
    fireEvent.press(getByTestId('login-submit'));

    await waitFor(() => {
      expect(getByTestId('login-error')).toBeTruthy();
    });
    expect(useAuthStore.getState().session).toBeNull();

    fireEvent.changeText(getByTestId('login-password'), DEMO_PASSWORD);
    fireEvent.press(getByTestId('login-submit'));

    await waitFor(() => {
      expect(useAuthStore.getState().user?.email).toBe('artem.sokolov@guap.ru');
      expect(useAuthStore.getState().user?.role).toBe('STUDENT');
      expect(useAuthStore.getState().session).not.toBeNull();
    });
  });

  it('requires a valid child access code (GUAP26) during Parent registration', async () => {
    const { getByTestId, getByText } = renderWithProviders(
      <RegisterFormScreen roleOverride="PARENT" />,
      'dark',
    );

    fireEvent.changeText(getByTestId('register-fullName'), 'Андрей Соколов');
    fireEvent.changeText(getByTestId('register-email'), 'andrey.sokolov@guap.ru');
    fireEvent.changeText(getByTestId('register-password'), 'ParentPass1');
    fireEvent.changeText(getByTestId('register-confirmPassword'), 'ParentPass1');
    fireEvent.changeText(getByTestId('register-childAccessCode'), '12');
    fireEvent.press(getByTestId('register-privacy'));
    fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => {
      expect(
        getByText('Код доступа должен содержать от 6 до 8 латинских букв и цифр'),
      ).toBeTruthy();
    });
    expect(useAuthStore.getState().session).toBeNull();

    fireEvent.changeText(getByTestId('register-childAccessCode'), 'WRONG1');
    fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => {
      expect(getByTestId('register-error')).toBeTruthy();
      expect(getByText('Код доступа ребёнка не найден, отозван или истёк')).toBeTruthy();
    });
    expect(useAuthStore.getState().session).toBeNull();

    fireEvent.changeText(getByTestId('register-childAccessCode'), DEMO_ACCESS_CODE);
    fireEvent.press(getByTestId('register-submit'));

    await waitFor(() => {
      expect(useAuthStore.getState().user?.role).toBe('PARENT');
      expect(useAuthStore.getState().user?.email).toBe('andrey.sokolov@guap.ru');
    });
  });

  it('switches theme between dark and light in SettingsScreen and persists choice', async () => {
    await useAuthStore.getState().switchDemoRole('STUDENT');

    const { getByTestId, getByText } = render(
      <ThemeProvider>
        <ToastProvider>
          <SettingsScreen />
        </ToastProvider>
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('theme-tabs')).toBeTruthy();
    });

    fireEvent.press(getByTestId('theme-tabs-tab-dark'));

    await waitFor(() => {
      expect(getByText('Активна тёмная')).toBeTruthy();
    });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, 'dark');

    fireEvent.press(getByTestId('theme-tabs-tab-light'));

    await waitFor(() => {
      expect(getByText('Активна светлая')).toBeTruthy();
    });
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, 'light');
  });

  it('toggles CareerRoadmap stage completion and updates live progress bar', async () => {
    await useAuthStore.getState().switchDemoRole('STUDENT');

    const { getByTestId, getByText } = renderWithProviders(<CareerRoadmapScreen />, 'light');

    await waitFor(() => {
      expect(getByTestId('roadmap-progress')).toBeTruthy();
    });

    expect(getByTestId('roadmap-progress').props.accessibilityValue.now).toBe(33);
    expect(getByText('Выполнено 2 из 6')).toBeTruthy();

    fireEvent.press(getByTestId('roadmap-stage-step_3'));
    await waitFor(() => {
      expect(getByTestId('roadmap-open-step_3')).toBeTruthy();
    });

    fireEvent.press(getByTestId('roadmap-toggle-step_3'));

    await waitFor(() => {
      expect(getByTestId('roadmap-progress').props.accessibilityValue.now).toBe(50);
      expect(getByText('Выполнено 3 из 6')).toBeTruthy();
    });

    fireEvent.press(getByTestId('roadmap-toggle-step_3'));

    await waitFor(() => {
      expect(getByTestId('roadmap-progress').props.accessibilityValue.now).toBe(33);
      expect(getByText('Выполнено 2 из 6')).toBeTruthy();
    });
  });
});
