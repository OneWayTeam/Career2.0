import React from 'react';
import { Pressable } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { darkColors, lightColors, type ThemeMode } from '@career-nav/design-tokens';
import { THEME_STORAGE_KEY, ThemeProvider, useTheme } from '@/theme';
import {
  BarChart,
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  Input,
  ModalDialog,
  ProgressBar,
  ProgressRing,
  RadarChart,
  SegmentedTabs,
  Switch,
  Text,
  ToastProvider,
  useToast,
} from '@/components/ui';

function ThemeProbe(): React.ReactElement {
  const { mode, resolvedScheme, isDark, theme, setMode } = useTheme();
  return (
    <>
      <Text testID="theme-mode">{mode}</Text>
      <Text testID="theme-resolved">{resolvedScheme}</Text>
      <Text testID="theme-is-dark">{String(isDark)}</Text>
      <Text testID="theme-bg">{theme.colors.background}</Text>
      <Pressable testID="set-dark" onPress={() => setMode('dark')} />
      <Pressable testID="set-light" onPress={() => setMode('light')} />
      <Pressable testID="set-system" onPress={() => setMode('system')} />
    </>
  );
}

function ToastProbe({ onAction }: { onAction: () => void }): React.ReactElement {
  const { showToast } = useToast();
  return (
    <Pressable
      testID="trigger-toast"
      onPress={() =>
        showToast({
          message: 'Изменения сохранены',
          tone: 'success',
          actionLabel: 'Открыть',
          onAction,
          durationMs: 0,
        })
      }
    />
  );
}

function renderWithTheme(ui: React.ReactElement, mode: ThemeMode) {
  return render(<ThemeProvider initialMode={mode}>{ui}</ThemeProvider>);
}

describe('ThemeProvider', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  it('defaults to system mode, switches to dark and light, and persists in AsyncStorage', async () => {
    const { getByTestId } = render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('theme-mode').props.children).toBe('system');
    });

    fireEvent.press(getByTestId('set-dark'));

    expect(getByTestId('theme-mode').props.children).toBe('dark');
    expect(getByTestId('theme-resolved').props.children).toBe('dark');
    expect(getByTestId('theme-is-dark').props.children).toBe('true');
    expect(getByTestId('theme-bg').props.children).toBe(darkColors.background);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, 'dark');

    fireEvent.press(getByTestId('set-light'));

    expect(getByTestId('theme-mode').props.children).toBe('light');
    expect(getByTestId('theme-resolved').props.children).toBe('light');
    expect(getByTestId('theme-is-dark').props.children).toBe('false');
    expect(getByTestId('theme-bg').props.children).toBe(lightColors.background);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(THEME_STORAGE_KEY, 'light');
  });

  it('hydrates persisted theme mode from AsyncStorage', async () => {
    await AsyncStorage.setItem(THEME_STORAGE_KEY, 'dark');

    const { getByTestId } = render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('theme-mode').props.children).toBe('dark');
      expect(getByTestId('theme-resolved').props.children).toBe('dark');
    });
  });
});

describe.each<ThemeMode>(['light', 'dark'])('Navigator v02 UI Kit (%s theme)', (themeMode) => {
  it('handles Button press, disabled, and loading states', () => {
    const onPress = jest.fn();
    const onDisabledPress = jest.fn();
    const onLoadingPress = jest.fn();

    const { getByTestId } = renderWithTheme(
      <>
        <Button testID="btn-primary" label="Продолжить" onPress={onPress} />
        <Button testID="btn-disabled" label="Недоступно" disabled onPress={onDisabledPress} />
        <Button testID="btn-loading" label="Сохранение" loading onPress={onLoadingPress} />
      </>,
      themeMode,
    );

    fireEvent.press(getByTestId('btn-primary'));
    expect(onPress).toHaveBeenCalledTimes(1);

    fireEvent.press(getByTestId('btn-disabled'));
    expect(onDisabledPress).not.toHaveBeenCalled();

    expect(getByTestId('btn-loading-spinner')).toBeTruthy();
    fireEvent.press(getByTestId('btn-loading'));
    expect(onLoadingPress).not.toHaveBeenCalled();
  });

  it('handles Input text changes and error state', () => {
    const onChangeText = jest.fn();

    const { getByTestId, getByText } = renderWithTheme(
      <Input
        testID="email-input"
        label="Электронная почта"
        placeholder="student@guap.ru"
        value=""
        onChangeText={onChangeText}
        error="Укажите корректный адрес почты"
      />,
      themeMode,
    );

    expect(getByText('Электронная почта')).toBeTruthy();
    expect(getByText('Укажите корректный адрес почты')).toBeTruthy();

    fireEvent.changeText(getByTestId('email-input'), 'ivan@guap.ru');
    expect(onChangeText).toHaveBeenCalledWith('ivan@guap.ru');
  });

  it('toggles Switch and Checkbox controls', () => {
    const onSwitchChange = jest.fn();
    const onCheckboxChange = jest.fn();

    const { getByTestId } = renderWithTheme(
      <>
        <Switch
          testID="notifications-switch"
          label="Уведомления о пробах"
          value={false}
          onValueChange={onSwitchChange}
        />
        <Checkbox
          testID="consent-checkbox"
          label="Согласие на обработку данных"
          checked={false}
          onChange={onCheckboxChange}
        />
      </>,
      themeMode,
    );

    fireEvent.press(getByTestId('notifications-switch'));
    expect(onSwitchChange).toHaveBeenCalledWith(true);

    fireEvent.press(getByTestId('consent-checkbox'));
    expect(onCheckboxChange).toHaveBeenCalledWith(true);
  });

  it('switches SegmentedTabs selection', () => {
    const onChange = jest.fn();

    const { getByTestId } = renderWithTheme(
      <SegmentedTabs
        testID="education-tabs"
        value="spo"
        onChange={onChange}
        options={[
          { value: 'spo', label: 'СПО' },
          { value: 'vo', label: 'ВО' },
        ]}
      />,
      themeMode,
    );

    expect(getByTestId('education-tabs-tab-spo').props.accessibilityState.selected).toBe(true);
    expect(getByTestId('education-tabs-tab-vo').props.accessibilityState.selected).toBe(false);

    fireEvent.press(getByTestId('education-tabs-tab-vo'));
    expect(onChange).toHaveBeenCalledWith('vo');
  });

  it('renders EmptyState and triggers ErrorState retry action', () => {
    const onEmptyAction = jest.fn();
    const onRetry = jest.fn();

    const { getByText, getByTestId } = renderWithTheme(
      <>
        <EmptyState
          testID="empty-panel"
          title="Сохранённых специальностей пока нет"
          description="Добавьте направления из каталога ГУАП для сравнения"
          actionLabel="Открыть каталог"
          onAction={onEmptyAction}
        />
        <ErrorState testID="error-panel" title="Ошибка загрузки маршрута" onRetry={onRetry} />
      </>,
      themeMode,
    );

    expect(getByText('Сохранённых специальностей пока нет')).toBeTruthy();
    fireEvent.press(getByTestId('empty-panel-action'));
    expect(onEmptyAction).toHaveBeenCalledTimes(1);

    expect(getByText('Ошибка загрузки маршрута')).toBeTruthy();
    fireEvent.press(getByTestId('error-panel-action'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders ModalDialog and invokes primary and secondary actions', () => {
    const onClose = jest.fn();
    const onConfirm = jest.fn();

    const { getByText, getByTestId } = renderWithTheme(
      <ModalDialog
        testID="confirm-modal"
        visible
        onClose={onClose}
        title="Выйти из диагностики"
        description="Прогресс текущего шага будет сохранён"
        secondaryAction={{ label: 'Отмена', onPress: onClose, testID: 'modal-cancel' }}
        primaryAction={{ label: 'Выйти', onPress: onConfirm, testID: 'modal-confirm' }}
      />,
      themeMode,
    );

    expect(getByText('Выйти из диагностики')).toBeTruthy();
    fireEvent.press(getByTestId('modal-cancel'));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.press(getByTestId('modal-confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('renders ProgressBar, ProgressRing, BarChart, and RadarChart cleanly', () => {
    const { getByTestId, getByText } = renderWithTheme(
      <>
        <ProgressBar testID="route-progress" label="Прогресс маршрута" value={72} showValue />
        <ProgressRing testID="skill-ring" value={85} />
        <BarChart
          testID="skills-bar"
          data={[
            { label: 'Алгоритмы', value: 78, target: 85 },
            { label: 'Системы', value: 64, target: 70, tone: 'positive' },
          ]}
          unit="%"
        />
        <RadarChart
          testID="skills-radar"
          axes={[
            { label: 'Код', value: 80, target: 90 },
            { label: 'Математика', value: 74, target: 80 },
            { label: 'Проектирование', value: 68, target: 75 },
            { label: 'Команда', value: 82, target: 70 },
          ]}
        />
      </>,
      themeMode,
    );

    expect(getByTestId('route-progress').props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 72,
    });
    expect(getByText('72%')).toBeTruthy();
    expect(getByTestId('skill-ring')).toBeTruthy();
    expect(getByTestId('skills-bar')).toBeTruthy();
    expect(getByTestId('skills-radar')).toBeTruthy();
  });

  it('uses bright surfaceAssistant in light theme and dark surfaceAssistant in dark theme', () => {
    expect(lightColors.surfaceAssistant).toBe('#FFFFFF');
    expect(darkColors.surfaceAssistant).toBe('#0D1220');
  });

  it('renders top-positioned Liquid Glass Toast with action and dismiss', () => {
    const onAction = jest.fn();

    const { getByTestId, getByText, queryByTestId } = renderWithTheme(
      <ToastProvider>
        <ToastProbe onAction={onAction} />
      </ToastProvider>,
      themeMode,
    );

    expect(queryByTestId('toast-banner')).toBeNull();
    fireEvent.press(getByTestId('trigger-toast'));

    expect(getByTestId('toast-banner')).toBeTruthy();
    expect(getByText('Изменения сохранены')).toBeTruthy();

    fireEvent.press(getByText('Открыть'));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(queryByTestId('toast-banner')).toBeNull();
  });
});
