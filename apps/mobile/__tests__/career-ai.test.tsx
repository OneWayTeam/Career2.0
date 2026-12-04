import React from 'react';
import { Keyboard } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { darkColors, lightColors, type ThemeMode } from '@career-nav/design-tokens';
import { ToastProvider } from '@/components/ui';
import { AiAssistantScreen } from '@/features/assistant';
import {
  matchLocalNavigationScript,
  normalizeNaviQuery,
} from '@/features/assistant/naviLocalRouter';
import {
  AdmissionAnalyticsScreen,
  AdmissionCalculatorScreen,
  CareerAnalyticsScreen,
  resetCareerStore,
  SpecialtiesListScreen,
  SpecialtyDetailScreen,
  SpecialtyMatchingScreen,
  useCareerStore,
  VacanciesListScreen,
  VacancyDetailScreen,
} from '@/features/career';
import { repositories, resetRepositoriesToMock } from '@/services/api';
import { resetMockDatabase } from '@/services/mock';
import { useAppStore } from '@/store';
import { ThemeProvider } from '@/theme';

function renderWithProviders(ui: React.ReactElement, mode: ThemeMode = 'light') {
  return render(
    <ThemeProvider initialMode={mode}>
      <ToastProvider>{ui}</ToastProvider>
    </ThemeProvider>,
  );
}

describe('Career, Admission & AI Assistant Screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetRepositoriesToMock();
    resetMockDatabase();
    resetCareerStore();
    useAppStore.getState().setOfflineDemo(false);
  });

  describe.each<ThemeMode>(['light', 'dark'])(
    'Light & Dark Theme Parity (%s mode)',
    (themeMode) => {
      it('renders SpecialtiesListScreen, SpecialtyDetailScreen, and SpecialtyMatchingScreen cleanly', async () => {
        const listRender = renderWithProviders(<SpecialtiesListScreen />, themeMode);
        await waitFor(() => {
          expect(listRender.getByText('Программная инженерия')).toBeTruthy();
        });
        expect(listRender.getByText('Информатика и вычислительная техника')).toBeTruthy();
        listRender.unmount();

        const detailRender = renderWithProviders(
          <SpecialtyDetailScreen specialtyId="spec_09_03_04" />,
          themeMode,
        );
        await waitFor(() => {
          expect(detailRender.getByText('Программная инженерия')).toBeTruthy();
        });
        expect(detailRender.getByTestId('specialty-calculate-btn')).toBeTruthy();
        expect(detailRender.getByTestId('specialty-favorite-btn')).toBeTruthy();
        detailRender.unmount();

        const matchingRender = renderWithProviders(<SpecialtyMatchingScreen />, themeMode);
        await waitFor(() => {
          expect(matchingRender.getByText('Рейтинг направлений ГУАП')).toBeTruthy();
        });
        expect(matchingRender.getByTestId('matching-interest-chips')).toBeTruthy();
        matchingRender.unmount();
      });

      it('renders AdmissionCalculatorScreen, AdmissionAnalyticsScreen, and CareerAnalyticsScreen cleanly', async () => {
        const calcRender = renderWithProviders(<AdmissionCalculatorScreen />, themeMode);
        await waitFor(() => {
          expect(calcRender.getByTestId('calculator-result-card')).toBeTruthy();
        });
        expect(calcRender.getByTestId('calculator-band-badge')).toBeTruthy();
        calcRender.unmount();

        const admAnalyticsRender = renderWithProviders(
          <AdmissionAnalyticsScreen specialtyId="spec_09_03_04" />,
          themeMode,
        );
        await waitFor(() => {
          expect(admAnalyticsRender.getByTestId('admission-dynamics-chart')).toBeTruthy();
        });
        expect(admAnalyticsRender.getByTestId('admission-gap-card')).toBeTruthy();
        expect(admAnalyticsRender.getByTestId('analytics-competition-tile')).toBeTruthy();
        admAnalyticsRender.unmount();

        const careerAnalyticsRender = renderWithProviders(<CareerAnalyticsScreen />, themeMode);
        await waitFor(() => {
          expect(careerAnalyticsRender.getByTestId('career-salary-chart')).toBeTruthy();
        });
        expect(careerAnalyticsRender.getByTestId('skill-demand-card')).toBeTruthy();
        careerAnalyticsRender.unmount();
      });

      it('renders VacanciesListScreen, VacancyDetailScreen (with Apply + Toast), and AiAssistantScreen cleanly', async () => {
        const vacanciesRender = renderWithProviders(<VacanciesListScreen />, themeMode);
        await waitFor(() => {
          expect(
            vacanciesRender.getByText('Стажёр-разработчик TypeScript / Node.js (Инженерный центр)'),
          ).toBeTruthy();
        });
        expect(vacanciesRender.getAllByText('Доступно с 10 класса').length).toBeGreaterThan(0);
        expect(vacanciesRender.getAllByText('Стажировка ГУАП').length).toBeGreaterThan(0);
        vacanciesRender.unmount();

        const vacancyDetailRender = renderWithProviders(
          <VacancyDetailScreen vacancyId="vac_3" />,
          themeMode,
        );
        await waitFor(() => {
          expect(
            vacancyDetailRender.getByText('Стажёр-инженер алгоритмов навигации и БПЛА'),
          ).toBeTruthy();
        });
        expect(vacancyDetailRender.getByText('Доступно с 10 класса')).toBeTruthy();

        fireEvent.press(vacancyDetailRender.getByTestId('vacancy-detail-apply-btn'));
        await waitFor(() => {
          expect(vacancyDetailRender.getByTestId('toast-banner')).toBeTruthy();
        });
        expect(useCareerStore.getState().appliedVacancies['vac_3']).toBeDefined();
        vacancyDetailRender.unmount();

        const aiRender = renderWithProviders(<AiAssistantScreen />, themeMode);
        await waitFor(() => {
          expect(aiRender.getByTestId('navi-quick-prompts')).toBeTruthy();
        });
        const headerView = aiRender.getByTestId('navi-contrast-header');
        const expectedHeaderBg = themeMode === 'dark' ? darkColors.surface : lightColors.surface;
        expect(JSON.stringify(headerView.props.style)).toContain(expectedHeaderBg);
        expect(aiRender.getByTestId('navi-quick-commands-bar')).toBeTruthy();
        expect(aiRender.getByText('Какие специальности ГУАП мне подходят?')).toBeTruthy();
        expect(aiRender.getByText('Как повысить шансы на бюджет?')).toBeTruthy();
        expect(
          aiRender.getByText('Какие специальности Колледжа ГУАП подходят под мой аттестат?'),
        ).toBeTruthy();
        aiRender.unmount();
      });
    },
  );

  it('updates AdmissionCalculator live calculation for College GPA (3.00–5.00), quick grades, and honors certificate', async () => {
    const { getByTestId, getByText } = renderWithProviders(
      <AdmissionCalculatorScreen specialtyId="spec_09_02_07" />,
      'light',
    );

    // Wait for initial load: spec_09_02_07 has budget cutoff 4.68, initial GPA 4.65 (gap -0.03 => Средний)
    await waitFor(() => {
      expect(getByTestId('calculator-total-score').props.children).toBe('4.65');
    });
    expect(getByTestId('calculator-all-specialties-comparison')).toBeTruthy();

    // Enter low GPA: 4.20 (gap -0.48 => Риск)
    fireEvent.changeText(getByTestId('gpa-input'), '4.20');
    expect(getByTestId('calculator-total-score').props.children).toBe('4.20');
    expect(getByTestId('calculator-band-badge')).toBeTruthy();
    expect(getByText('Дефицит -0.48')).toBeTruthy();

    // Use quick grades stepper: increment 5s from 11 -> 12 (12 fives, 6 fours = 4.67)
    fireEvent.press(getByTestId('grade-5-inc'));
    expect(getByTestId('calculator-total-score').props.children).toBe('4.67');

    // Enter high GPA: 4.85 (gap +0.17 => Высокий) + honors certificate
    fireEvent.changeText(getByTestId('gpa-input'), '4.85');
    fireEvent.press(getByTestId('honors-certificate-switch'));
    expect(getByTestId('calculator-total-score').props.children).toBe('4.85');
    expect(getByText('Запас +0.17')).toBeTruthy();

    // Save calculation
    fireEvent.press(getByTestId('save-calculation-btn'));
    await waitFor(() => {
      expect(getByTestId('saved-calculations-section')).toBeTruthy();
      expect(getByTestId('toast-banner')).toBeTruthy();
    });
    expect(useCareerStore.getState().savedCalculations[0]?.studentScore).toBe(4.85);
  });

  it('filters SpecialtiesListScreen by search query, renders EmptyState on 0 matches, and resets cleanly', async () => {
    const { getByTestId, getByText, queryByText } = renderWithProviders(
      <SpecialtiesListScreen />,
      'light',
    );

    await waitFor(() => {
      expect(getByText('Программная инженерия')).toBeTruthy();
    });
    expect(getByText('Информационная безопасность')).toBeTruthy();

    const searchInput = getByTestId('specialties-search-input');

    // Filter to 10.03.01
    fireEvent.changeText(searchInput, '10.03.01');
    expect(getByText('Информационная безопасность')).toBeTruthy();
    expect(queryByText('Программная инженерия')).toBeNull();

    // Search with 0 matches -> EmptyState
    fireEvent.changeText(searchInput, 'Астрофизика чёрных дыр 99.99.99');
    expect(getByTestId('specialties-empty-state')).toBeTruthy();
    expect(getByText('Направления не найдены')).toBeTruthy();

    // Reset filters via EmptyState primary action button
    fireEvent.press(getByTestId('specialties-empty-state-action'));
    expect(getByText('Программная инженерия')).toBeTruthy();
    expect(getByText('Информационная безопасность')).toBeTruthy();
  });

  it('sends a prompt in AiAssistantScreen, renders Нави response, and clears conversation with confirmation', async () => {
    const { getByTestId, getByText, queryByText } = renderWithProviders(
      <AiAssistantScreen />,
      'dark',
    );

    await waitFor(() => {
      expect(getByTestId('navi-message-input')).toBeTruthy();
    });

    const promptText = 'Составь мой план подготовки к ЕГЭ для поступления в ГУАП';
    fireEvent.changeText(getByTestId('navi-message-input'), promptText);
    fireEvent.press(getByTestId('navi-send-button'));

    await waitFor(() => {
      expect(getByText(promptText)).toBeTruthy();
      expect(
        getByText(/Рассчитать точный запас баллов с учётом ИД в калькуляторе ГУАП/),
      ).toBeTruthy();
    });

    // Clear conversation flow via confirmation ModalDialog
    fireEvent.press(getByTestId('navi-clear-button'));
    expect(getByTestId('navi-clear-modal')).toBeTruthy();

    fireEvent.press(getByTestId('navi-clear-confirm'));
    await waitFor(() => {
      expect(getByTestId('navi-empty-state')).toBeTruthy();
    });
    expect(queryByText(promptText)).toBeNull();
  });

  it('re-ranks specialties live in SpecialtyMatchingScreen and toggles favorites in SpecialtyDetailScreen', async () => {
    const matching = renderWithProviders(<SpecialtyMatchingScreen />, 'light');
    await waitFor(() => {
      expect(matching.getByTestId('matching-percent-spec_10_03_01')).toBeTruthy();
    });

    // Toggle Cybersecurity & Networks to high priority -> 10.03.01 match score increases
    fireEvent.press(
      matching.getByTestId('matching-interest-chips-chip-Информационная безопасность'),
    );
    fireEvent.press(matching.getByTestId('matching-interest-chips-chip-Телекоммуникации и сети'));
    expect(matching.getAllByText(/Информационная безопасность/).length).toBeGreaterThan(0);
    matching.unmount();

    const detail = renderWithProviders(
      <SpecialtyDetailScreen specialtyId="spec_10_03_01" />,
      'dark',
    );
    await waitFor(() => {
      expect(detail.getByTestId('specialty-favorite-btn')).toBeTruthy();
    });

    expect(useCareerStore.getState().favoriteSpecialtyIds).not.toContain('spec_10_03_01');
    fireEvent.press(detail.getByTestId('specialty-favorite-btn'));
    expect(useCareerStore.getState().favoriteSpecialtyIds).toContain('spec_10_03_01');
  });

  it('routes app-navigation queries locally on 1st and 2nd tries, escalates 3rd identical query to LLM, and dismisses keyboard', async () => {
    expect(normalizeNaviQuery('  Открой   калькулятор аттестата?!  ')).toBe(
      'открой калькулятор аттестата',
    );
    expect(
      matchLocalNavigationScript('Открой калькулятор аттестата', 1)?.structuredPlan[0]?.actionRoute,
    ).toBe('AdmissionCalculator');
    expect(
      matchLocalNavigationScript('Где пройти профпробы?', 1)?.structuredPlan[0]?.actionRoute,
    ).toBe('Trials');
    expect(
      matchLocalNavigationScript('Пройти диагностику', 1)?.structuredPlan[0]?.actionRoute,
    ).toBe('Diagnostics');
    expect(
      matchLocalNavigationScript('Покажи каталог специальностей', 1)?.structuredPlan[0]
        ?.actionRoute,
    ).toBe('Specialties');
    expect(
      matchLocalNavigationScript('Открой карьерный маршрут', 1)?.structuredPlan[0]?.actionRoute,
    ).toBe('Roadmap');
    expect(
      matchLocalNavigationScript('Какие есть стажировки и вакансии', 1)?.structuredPlan[0]
        ?.actionRoute,
    ).toBe('Vacancies');
    expect(
      matchLocalNavigationScript('Где настройки и смена темы', 1)?.structuredPlan[0]?.actionRoute,
    ).toBe('Settings');
    expect(matchLocalNavigationScript('Открой калькулятор аттестата', 3)).toBeNull();
    expect(
      matchLocalNavigationScript('Составь мой план подготовки к ЕГЭ для поступления в ГУАП', 1),
    ).toBeNull();

    const sendSpy = jest.spyOn(repositories.aiAssistant, 'sendMessage');
    const dismissSpy = jest.spyOn(Keyboard, 'dismiss');

    const { getByTestId, getAllByText } = renderWithProviders(<AiAssistantScreen />, 'light');
    await waitFor(() => {
      expect(getByTestId('navi-message-input')).toBeTruthy();
    });

    const navQuery = 'Открой калькулятор аттестата';

    // 1st identical navigation query -> handled locally, no LLM call, keyboard dismissed
    fireEvent.changeText(getByTestId('navi-message-input'), navQuery);
    fireEvent.press(getByTestId('navi-send-button'));
    await waitFor(() => {
      expect(getAllByText('Открыть калькулятор аттестата Колледжа ГУАП').length).toBe(1);
    });
    expect(sendSpy).toHaveBeenCalledTimes(0);
    expect(dismissSpy).toHaveBeenCalledTimes(1);

    // 2nd identical navigation query (different punctuation/casing) -> still handled locally
    fireEvent.changeText(getByTestId('navi-message-input'), '  открой калькулятор аттестата? ');
    fireEvent.press(getByTestId('navi-send-button'));
    await waitFor(() => {
      expect(getAllByText('Открыть калькулятор аттестата Колледжа ГУАП').length).toBe(2);
    });
    expect(sendSpy).toHaveBeenCalledTimes(0);
    expect(dismissSpy).toHaveBeenCalledTimes(2);

    // 3rd identical query -> escalates to LLM (repositories.aiAssistant.sendMessage)
    fireEvent.changeText(getByTestId('navi-message-input'), navQuery);
    fireEvent.press(getByTestId('navi-send-button'));
    await waitFor(() => {
      expect(sendSpy).toHaveBeenCalledTimes(1);
    });
    expect(dismissSpy).toHaveBeenCalledTimes(3);

    sendSpy.mockRestore();
    dismissSpy.mockRestore();
  });
});
