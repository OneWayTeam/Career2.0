import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ThemeMode } from '@career-nav/design-tokens';
import { ToastProvider } from '@/components/ui';
import {
  ParentConsentsScreen,
  ParentDashboardScreen,
  ParentMoreScreen,
  ParentProgressScreen,
  ParentReportsScreen,
} from '@/features/parent';
import { repositories } from '@/services/api';
import {
  DEMO_ACCESS_CODE,
  DEMO_IDS,
  getMockDb,
  resetMockDatabase,
  setMockCurrentUser,
} from '@/services/mock';
import { preferencesStorage } from '@/storage/preferencesStorage';
import { useAppStore, useAuthStore } from '@/store';
import { ThemeProvider } from '@/theme';

function renderWithProviders(ui: React.ReactElement, initialMode: ThemeMode = 'light') {
  return render(
    <ThemeProvider initialMode={initialMode}>
      <ToastProvider>{ui}</ToastProvider>
    </ThemeProvider>,
  );
}

describe('Sprint 5 — Parent Experience', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
    await preferencesStorage.clearAll();
    resetMockDatabase();
    setMockCurrentUser(DEMO_IDS.PARENT_ELENA);
    useAppStore.setState({
      selectedChildId: null,
      unreadNotificationsCount: 0,
      isOfflineDemo: false,
    });
    await useAuthStore.getState().switchDemoRole('PARENT');
  });

  describe.each<ThemeMode>(['light', 'dark'])(
    'Light and Dark theme parity (%s mode)',
    (themeMode) => {
      it('renders all 5 Parent screens cleanly in %s theme', async () => {
        const dashboard = renderWithProviders(<ParentDashboardScreen />, themeMode);
        await waitFor(() => {
          expect(dashboard.getByTestId('parent-child-goal-card')).toBeTruthy();
        });
        expect(dashboard.getByTestId('parent-roadmap-ring')).toBeTruthy();
        expect(dashboard.getByTestId('parent-diagnostic-highlight')).toBeTruthy();
        expect(dashboard.getByTestId('parent-trials-summary')).toBeTruthy();
        dashboard.unmount();

        const progress = renderWithProviders(<ParentProgressScreen />, themeMode);
        await waitFor(() => {
          expect(progress.getByTestId('parent-progress-tabs')).toBeTruthy();
        });
        expect(progress.getByTestId('parent-progress-roadmap-panel')).toBeTruthy();

        fireEvent.press(progress.getByTestId('parent-progress-tabs-tab-diagnostics'));
        await waitFor(() => {
          expect(progress.getByTestId('parent-diagnostics-chart')).toBeTruthy();
        });

        fireEvent.press(progress.getByTestId('parent-progress-tabs-tab-trials'));
        await waitFor(() => {
          expect(progress.getByTestId('parent-progress-trials-panel')).toBeTruthy();
        });
        progress.unmount();

        const reports = renderWithProviders(<ParentReportsScreen />, themeMode);
        await waitFor(() => {
          expect(reports.getByTestId('parent-report-summary-card')).toBeTruthy();
        });
        fireEvent.press(reports.getByTestId('parent-share-report'));
        await waitFor(() => {
          expect(reports.getByTestId('parent-share-confirmed')).toBeTruthy();
        });
        reports.unmount();

        const consents = renderWithProviders(<ParentConsentsScreen />, themeMode);
        await waitFor(() => {
          expect(consents.getByTestId('parent-consents-summary')).toBeTruthy();
        });
        expect(consents.getByTestId('consent-card-cons_parent_minor')).toBeTruthy();
        consents.unmount();

        const more = renderWithProviders(<ParentMoreScreen />, themeMode);
        await waitFor(() => {
          expect(more.getByTestId('parent-more-reports')).toBeTruthy();
        });
        expect(more.getByTestId('parent-more-notifications')).toBeTruthy();
        expect(more.getByTestId('parent-more-settings')).toBeTruthy();
        expect(more.getByTestId('parent-role-switcher-open')).toBeTruthy();
        more.unmount();
      });
    },
  );

  it('renders resiliently without NavigationContainer or ToastProvider', async () => {
    const standalone = render(
      <ThemeProvider initialMode="light">
        <ParentReportsScreen />
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(standalone.getByTestId('parent-share-report')).toBeTruthy();
    });

    fireEvent.press(standalone.getByTestId('parent-share-report'));
    expect(standalone.getByTestId('parent-share-confirmed')).toBeTruthy();
    standalone.unmount();
  });

  it('switches selected child via chips and updates displayed child data', async () => {
    await repositories.parent.linkChildByCode('GUAP27');
    useAppStore.getState().setSelectedChildId(DEMO_IDS.STUDENT_ARTEM);

    const { getByTestId } = renderWithProviders(<ParentDashboardScreen />, 'light');

    await waitFor(() => {
      expect(getByTestId('parent-active-child-name').props.children).toBe('Артём Соколов');
    });
    expect(getByTestId('parent-active-child-goal').props.children).toBe(
      '09.03.04 Программная инженерия',
    );
    expect(getByTestId('parent-roadmap-ring').props.accessibilityValue.now).toBe(33);

    fireEvent.press(getByTestId(`parent-child-switcher-chip-${DEMO_IDS.STUDENT_DARYA}`));

    await waitFor(() => {
      expect(useAppStore.getState().selectedChildId).toBe(DEMO_IDS.STUDENT_DARYA);
      expect(getByTestId('parent-active-child-name').props.children).toBe('Дарья Морозова');
    });
    expect(getByTestId('parent-active-child-goal').props.children).toBe(
      '10.03.01 Информационная безопасность',
    );
    expect(getByTestId('parent-roadmap-ring').props.accessibilityValue.now).toBe(17);
  });

  it('toggles consents to sign optional consent and requires confirmation before revoking required 152-ФЗ consent', async () => {
    const { getByTestId, queryByTestId } = renderWithProviders(<ParentConsentsScreen />, 'dark');

    await waitFor(() => {
      expect(getByTestId('consent-switch-cons_parent_ai')).toBeTruthy();
    });

    expect(getByTestId('consent-switch-cons_parent_ai').props.accessibilityState.checked).toBe(
      false,
    );

    fireEvent.press(getByTestId('consent-switch-cons_parent_ai'));

    await waitFor(() => {
      expect(getByTestId('consent-switch-cons_parent_ai').props.accessibilityState.checked).toBe(
        true,
      );
    });

    const afterSign = await repositories.parent.listConsents();
    expect(afterSign.find((c) => c.id === 'cons_parent_ai')?.status).toBe('SIGNED');

    expect(getByTestId('consent-switch-cons_parent_minor').props.accessibilityState.checked).toBe(
      true,
    );
    fireEvent.press(getByTestId('consent-switch-cons_parent_minor'));

    await waitFor(() => {
      expect(getByTestId('consent-revoke-dialog')).toBeTruthy();
    });

    fireEvent.press(getByTestId('consent-revoke-cancel'));
    expect(getByTestId('consent-switch-cons_parent_minor').props.accessibilityState.checked).toBe(
      true,
    );

    fireEvent.press(getByTestId('consent-switch-cons_parent_minor'));
    await waitFor(() => {
      expect(getByTestId('consent-revoke-confirm')).toBeTruthy();
    });
    fireEvent.changeText(
      getByTestId('consent-revoke-reason'),
      'Временный отзыв на период смены школы',
    );
    fireEvent.press(getByTestId('consent-revoke-confirm'));

    await waitFor(() => {
      expect(getByTestId('consent-switch-cons_parent_minor').props.accessibilityState.checked).toBe(
        false,
      );
    });
    expect(queryByTestId('consent-revoke-dialog')).toBeNull();

    const afterWithdraw = await repositories.parent.listConsents();
    const minorConsent = afterWithdraw.find((c) => c.id === 'cons_parent_minor');
    expect(minorConsent?.status).toBe('WITHDRAWN');
    expect(minorConsent?.withdrawalReason).toBe('Временный отзыв на период смены школы');
  });

  it('validates and links a child via valid vs invalid access code in BottomSheet', async () => {
    const db = getMockDb();
    db.childLinks = [];
    db.parentProfiles[DEMO_IDS.PARENT_ELENA] = {
      userId: DEMO_IDS.PARENT_ELENA,
      linkedChildIds: [],
    };

    const { getByTestId, getByText } = renderWithProviders(<ParentDashboardScreen />, 'light');

    await waitFor(() => {
      expect(getByTestId('parent-dashboard-empty')).toBeTruthy();
    });

    fireEvent.press(getByTestId('parent-dashboard-empty-action'));

    await waitFor(() => {
      expect(getByTestId('dashboard-link-child-sheet')).toBeTruthy();
    });

    fireEvent.changeText(getByTestId('dashboard-link-child-sheet-input'), 'A1');
    fireEvent.press(getByTestId('dashboard-link-child-sheet-submit'));

    await waitFor(() => {
      expect(
        getByText('Код доступа должен содержать от 6 до 8 латинских букв и цифр'),
      ).toBeTruthy();
    });

    fireEvent.changeText(getByTestId('dashboard-link-child-sheet-input'), 'BAD999');
    fireEvent.press(getByTestId('dashboard-link-child-sheet-submit'));

    await waitFor(() => {
      expect(getByTestId('dashboard-link-child-sheet-error')).toBeTruthy();
      expect(getByText('Код доступа ребёнка не найден, отозван или истёк')).toBeTruthy();
    });

    fireEvent.changeText(getByTestId('dashboard-link-child-sheet-input'), DEMO_ACCESS_CODE);
    fireEvent.press(getByTestId('dashboard-link-child-sheet-submit'));

    await waitFor(() => {
      expect(getByTestId('parent-active-child-name').props.children).toBe('Артём Соколов');
    });
    expect(useAppStore.getState().selectedChildId).toBe(DEMO_IDS.STUDENT_ARTEM);
  });

  it('links a second child from ParentConsentsScreen and updates progress diagnostics state on switch', async () => {
    const consentsScreen = renderWithProviders(<ParentConsentsScreen />, 'light');

    await waitFor(() => {
      expect(consentsScreen.getByTestId('consents-link-child-cta')).toBeTruthy();
    });

    fireEvent.press(consentsScreen.getByTestId('consents-link-child-cta'));
    await waitFor(() => {
      expect(consentsScreen.getByTestId('consents-link-child-sheet-input')).toBeTruthy();
    });

    fireEvent.changeText(consentsScreen.getByTestId('consents-link-child-sheet-input'), 'guap27');
    fireEvent.press(consentsScreen.getByTestId('consents-link-child-sheet-submit'));

    await waitFor(() => {
      expect(useAppStore.getState().selectedChildId).toBe(DEMO_IDS.STUDENT_DARYA);
    });
    consentsScreen.unmount();

    const progressScreen = renderWithProviders(
      <ParentProgressScreen initialTab="diagnostics" />,
      'dark',
    );

    await waitFor(() => {
      expect(progressScreen.getByTestId('parent-diagnostics-empty')).toBeTruthy();
    });

    fireEvent.press(
      progressScreen.getByTestId(`progress-child-switcher-chip-${DEMO_IDS.STUDENT_ARTEM}`),
    );

    await waitFor(() => {
      expect(progressScreen.getByTestId('parent-diagnostics-chart')).toBeTruthy();
    });
    progressScreen.unmount();
  });
});
