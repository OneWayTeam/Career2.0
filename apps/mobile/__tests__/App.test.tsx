import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ThemeMode } from '@career-nav/design-tokens';
import { ErrorBoundary } from '@/app/ErrorBoundary';
import { resetMockDatabase } from '@/services/mock';
import { queryClient } from '@/services/api';
import { preferencesStorage } from '@/storage/preferencesStorage';
import { secureStorage } from '@/storage/secureStorage';
import { useAuthStore } from '@/store';
import { THEME_STORAGE_KEY, ThemeProvider } from '@/theme';
import App from '../App';

async function resetAppState(): Promise<void> {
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

describe('App boot and ErrorBoundary', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await resetAppState();
  });

  it.each<ThemeMode>(['light', 'dark'])(
    'boots full <App /> cleanly into Onboarding in %s theme when onboarding is not completed',
    async (themeMode) => {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, themeMode);

      const screen = render(<App />);

      await waitFor(() => {
        expect(screen.getByTestId('onboarding-screen')).toBeTruthy();
      });

      fireEvent.press(screen.getByTestId('onboarding-skip'));

      await waitFor(() => {
        expect(screen.getByTestId('welcome-screen')).toBeTruthy();
      });
    },
  );

  it.each<ThemeMode>(['light', 'dark'])(
    'boots full <App /> directly into Welcome in %s theme when onboarding was already completed',
    async (themeMode) => {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, themeMode);
      await preferencesStorage.setHasCompletedOnboarding(true);

      const screen = render(<App />);

      await waitFor(() => {
        expect(screen.getByTestId('welcome-screen')).toBeTruthy();
      });
      expect(screen.getByTestId('welcome-login')).toBeTruthy();
      expect(screen.getByTestId('demo-role-student')).toBeTruthy();
    },
  );

  it('catches render errors in ErrorBoundary and recovers on reset', () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    let shouldThrow = true;

    function ThrowingChild(): React.ReactElement {
      if (shouldThrow) {
        throw new Error('Тестовый сбой экрана');
      }
      return <React.Fragment />;
    }

    const onReset = jest.fn(() => {
      shouldThrow = false;
    });

    const screen = render(
      <ThemeProvider initialMode="light">
        <ErrorBoundary onReset={onReset}>
          <ThrowingChild />
        </ErrorBoundary>
      </ThemeProvider>,
    );

    expect(screen.getByTestId('app-error-boundary')).toBeTruthy();
    expect(screen.getByText('Произошла непредвиденная ошибка')).toBeTruthy();

    fireEvent.press(screen.getByTestId('app-error-boundary-state-action'));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('app-error-boundary')).toBeNull();
    consoleErrorSpy.mockRestore();
  });
});
