import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ThemeMode } from '@career-nav/design-tokens';
import { queryClient } from '@/services/api';
import { resetMockDatabase } from '@/services/mock';
import { preferencesStorage } from '@/storage/preferencesStorage';
import { secureStorage } from '@/storage/secureStorage';
import { useAuthStore } from '@/store';
import { THEME_STORAGE_KEY } from '@/theme';
import App from '../App';

async function resetFullState(): Promise<void> {
  await AsyncStorage.clear();
  await preferencesStorage.clearAll();
  await secureStorage.clearSession();
  queryClient.clear();
  resetMockDatabase();
  useAuthStore.setState({
    session: null,
    user: null,
    isHydrated: false,
    hasCompletedOnboarding: false,
    isLoading: false,
  });
}

describe('Full App Navigation & Multi-Role Integration Flows', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await resetFullState();
  });

  it.each<ThemeMode>(['light', 'dark'])(
    'completes Auth -> Student 5-tab navigation flow in %s theme',
    async (themeMode) => {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, themeMode);
      await preferencesStorage.setHasCompletedOnboarding(true);

      const screen = render(<App />);

      await waitFor(() => {
        expect(screen.getByTestId('welcome-screen')).toBeTruthy();
      });

      // Enter Student workspace via Demo Role button on WelcomeScreen
      fireEvent.press(screen.getByTestId('demo-role-student'));

      await waitFor(() => {
        expect(screen.getByTestId('student-dashboard-screen')).toBeTruthy();
      });

      // Verify all 5 Student tabs exist
      expect(screen.getByTestId('student-tab-roadmap')).toBeTruthy();
      expect(screen.getByTestId('student-tab-trials')).toBeTruthy();
      expect(screen.getByTestId('student-tab-catalog')).toBeTruthy();
      expect(screen.getByTestId('student-tab-assistant')).toBeTruthy();
      expect(screen.getByTestId('student-tab-more')).toBeTruthy();

      // Switch across all 5 tabs: Пробы -> Каталог -> Нави -> Ещё -> Маршрут
      fireEvent.press(screen.getByTestId('student-tab-trials'));
      await waitFor(() => {
        expect(screen.getByTestId('trials-list-screen')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('student-tab-catalog'));
      await waitFor(() => {
        expect(screen.getByTestId('specialties-screen')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('student-tab-assistant'));
      await waitFor(() => {
        expect(screen.getByTestId('ai-assistant-screen')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('student-tab-more'));
      await waitFor(() => {
        expect(screen.getByTestId('more-screen')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('student-tab-roadmap'));
      await waitFor(() => {
        expect(screen.getByTestId('student-dashboard-screen')).toBeTruthy();
      });
    },
  );

  it('switches roles across Parent (4 tabs), Organization (ORG_ADMIN vs TEACHER_REVIEWER), and Admin (5 tabs)', async () => {
    await preferencesStorage.setHasCompletedOnboarding(true);
    const screen = render(<App />);

    await waitFor(() => {
      expect(screen.getByTestId('welcome-screen')).toBeTruthy();
    });

    // 1. Parent (4 tabs: Главная, Прогресс, Согласия, Ещё)
    await act(async () => {
      await useAuthStore.getState().switchDemoRole('PARENT');
    });

    await waitFor(() => {
      expect(screen.getByTestId('parent-dashboard-screen')).toBeTruthy();
    });

    expect(screen.getByTestId('parent-tab-home')).toBeTruthy();
    expect(screen.getByTestId('parent-tab-progress')).toBeTruthy();
    expect(screen.getByTestId('parent-tab-consents')).toBeTruthy();
    expect(screen.getByTestId('parent-tab-more')).toBeTruthy();

    fireEvent.press(screen.getByTestId('parent-tab-progress'));
    await waitFor(() => {
      expect(screen.getByTestId('parent-progress-screen')).toBeTruthy();
    });

    fireEvent.press(screen.getByTestId('parent-tab-consents'));
    await waitFor(() => {
      expect(screen.getByTestId('parent-consents-screen')).toBeTruthy();
    });

    fireEvent.press(screen.getByTestId('parent-tab-more'));
    await waitFor(() => {
      expect(screen.getByTestId('parent-more-screen')).toBeTruthy();
    });

    // 2. Organization — ORG_ADMIN (4 role-scoped tabs including Analytics, Staff workspace)
    await act(async () => {
      await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'ORG_ADMIN');
    });

    await waitFor(() => {
      expect(screen.getByTestId('org-dashboard-screen')).toBeTruthy();
    });

    expect(screen.getByTestId('org-tab-dashboard')).toBeTruthy();
    expect(screen.getByTestId('org-tab-workspace')).toBeTruthy();
    expect(screen.getByTestId('org-tab-analytics')).toBeTruthy();
    expect(screen.getByTestId('org-tab-more')).toBeTruthy();

    fireEvent.press(screen.getByTestId('org-tab-workspace'));
    await waitFor(() => {
      expect(screen.getByTestId('org-staff-screen')).toBeTruthy();
    });

    // 3. Organization — TEACHER_REVIEWER (Analytics hidden; workspace opens Reviews queue)
    await act(async () => {
      await useAuthStore.getState().switchDemoRole('ORGANIZATION', 'TEACHER_REVIEWER');
    });

    await waitFor(() => {
      expect(screen.getByTestId('org-reviews-screen')).toBeTruthy();
    });

    expect(screen.getByTestId('org-tab-dashboard')).toBeTruthy();
    expect(screen.getByTestId('org-tab-workspace')).toBeTruthy();
    expect(screen.queryByTestId('org-tab-analytics')).toBeNull();
    expect(screen.getByTestId('org-tab-more')).toBeTruthy();

    fireEvent.press(screen.getByTestId('org-tab-dashboard'));
    await waitFor(() => {
      expect(screen.getByTestId('org-dashboard-screen')).toBeTruthy();
    });

    // 4. Platform Admin (5 tabs: Обзор, Организ., Контент, AI, Аудит)
    await act(async () => {
      await useAuthStore.getState().switchDemoRole('PLATFORM_ADMIN');
    });

    await waitFor(() => {
      expect(screen.getByTestId('admin-overview-screen')).toBeTruthy();
    });

    expect(screen.getByTestId('admin-tab-overview')).toBeTruthy();
    expect(screen.getByTestId('admin-tab-orgs')).toBeTruthy();
    expect(screen.getByTestId('admin-tab-content')).toBeTruthy();
    expect(screen.getByTestId('admin-tab-ai')).toBeTruthy();
    expect(screen.getByTestId('admin-tab-audit')).toBeTruthy();

    fireEvent.press(screen.getByTestId('admin-tab-audit'));
    await waitFor(() => {
      expect(screen.getByTestId('admin-audit-screen')).toBeTruthy();
    });
  });

  it('persists Light/Dark theme switch from Settings across full <App /> remount', async () => {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, 'light');
    await preferencesStorage.setHasCompletedOnboarding(true);
    await useAuthStore.getState().switchDemoRole('STUDENT');

    const firstRender = render(<App />);

    await waitFor(() => {
      expect(firstRender.getByTestId('student-tab-more')).toBeTruthy();
    });

    fireEvent.press(firstRender.getByTestId('student-tab-more'));
    await waitFor(() => {
      expect(firstRender.getByTestId('more-link-settings')).toBeTruthy();
    });

    fireEvent.press(firstRender.getByTestId('more-link-settings'));
    await waitFor(() => {
      expect(firstRender.getByTestId('settings-screen')).toBeTruthy();
    });

    expect(firstRender.getByText('Активна светлая')).toBeTruthy();

    // Switch to Dark theme in Settings
    fireEvent.press(firstRender.getByTestId('theme-option-dark'));

    await waitFor(() => {
      expect(firstRender.getByText('Активна тёмная')).toBeTruthy();
    });
    expect(await AsyncStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    firstRender.unmount();

    // Remount entire <App /> and verify Dark theme persisted
    await preferencesStorage.clearNavigationState();
    const secondRender = render(<App />);

    await waitFor(() => {
      expect(secondRender.getByTestId('student-tab-more')).toBeTruthy();
    });

    fireEvent.press(secondRender.getByTestId('student-tab-more'));
    await waitFor(() => {
      expect(secondRender.getByTestId('more-link-settings')).toBeTruthy();
    });

    fireEvent.press(secondRender.getByTestId('more-link-settings'));
    await waitFor(() => {
      expect(secondRender.getByTestId('settings-screen')).toBeTruthy();
    });

    await waitFor(() => {
      expect(secondRender.getByText('Активна тёмная')).toBeTruthy();
    });
  });
});
