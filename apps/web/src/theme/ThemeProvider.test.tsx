import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { DARK_THEME_QUERY, THEME_STORAGE_KEY } from './preference';
import { ThemeProvider, useTheme } from './ThemeProvider';

class SystemTheme extends EventTarget {
  matches = false;

  change(matches: boolean) {
    this.matches = matches;
    this.dispatchEvent(new Event('change'));
  }
}

function ThemeControl() {
  const { mode, resolvedMode, setMode } = useTheme();
  return (
    <>
      <output aria-label="Режим">{mode}</output>
      <output aria-label="Тема">{resolvedMode}</output>
      <button onClick={() => setMode('system')}>Системная</button>
      <button onClick={() => setMode('light')}>Светлая</button>
      <button onClick={() => setMode('dark')}>Тёмная</button>
    </>
  );
}

function renderTheme() {
  return render(
    <ThemeProvider>
      <ThemeControl />
    </ThemeProvider>,
  );
}

function expectTheme(mode: string, resolved: string) {
  expect(screen.getByLabelText('Режим')).toHaveTextContent(mode);
  expect(screen.getByLabelText('Тема')).toHaveTextContent(resolved);
  expect(document.documentElement).toHaveAttribute('data-theme', resolved);
  expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe(mode);
}

beforeEach(() => {
  localStorage.removeItem(THEME_STORAGE_KEY);
});

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.theme;
  localStorage.removeItem(THEME_STORAGE_KEY);
  vi.unstubAllGlobals();
});

test('режим system следует за системной темой, а явные режимы сохраняют выбор', () => {
  const preference = new SystemTheme();
  const matchMedia = vi.fn(() => preference);
  vi.stubGlobal('matchMedia', matchMedia);
  renderTheme();
  expect(matchMedia).toHaveBeenCalledWith(DARK_THEME_QUERY);
  expectTheme('system', 'light');

  act(() => preference.change(true));
  expectTheme('system', 'dark');

  fireEvent.click(screen.getByRole('button', { name: 'Светлая' }));
  expectTheme('light', 'light');
  act(() => {
    preference.change(false);
    preference.change(true);
  });
  expectTheme('light', 'light');

  fireEvent.click(screen.getByRole('button', { name: 'Тёмная' }));
  act(() => preference.change(false));
  expectTheme('dark', 'dark');

  fireEvent.click(screen.getByRole('button', { name: 'Системная' }));
  expectTheme('system', 'light');
});

test.each(['light', 'dark'] as const)(
  'режим %s восстанавливается после повторного монтирования',
  (mode) => {
    const preference = new SystemTheme();
    preference.matches = mode === 'light';
    vi.stubGlobal('matchMedia', () => preference);

    const first = renderTheme();
    fireEvent.click(screen.getByRole('button', { name: mode === 'dark' ? 'Тёмная' : 'Светлая' }));
    expectTheme(mode, mode);
    first.unmount();

    renderTheme();
    expectTheme(mode, mode);
  },
);

test('неизвестный сохранённый режим возвращает системную тему', () => {
  const preference = new SystemTheme();
  preference.matches = true;
  vi.stubGlobal('matchMedia', () => preference);
  localStorage.setItem(THEME_STORAGE_KEY, 'invalid');
  renderTheme();
  expectTheme('system', 'dark');
});
