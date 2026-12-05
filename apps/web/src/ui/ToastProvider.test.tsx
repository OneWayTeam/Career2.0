import { motion } from '@career-nav/design-tokens';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ToastProvider, useToast } from './ToastProvider';

const messages = [
  { message: 'Расписание обновлено' },
  { message: 'Заявка сохранена', tone: 'success' },
  { message: 'Проверьте сроки приёма', tone: 'warning' },
  { message: 'Не удалось сохранить заявку', tone: 'error' },
] as const;

function ToastActions() {
  const { showToast } = useToast();

  return (
    <button onClick={() => messages.forEach((options) => showToast(options))}>
      Показать уведомления
    </button>
  );
}

function showStack() {
  const tree = render(
    <StrictMode>
      <ToastProvider>
        <ToastActions />
      </ToastProvider>
    </StrictMode>,
  );
  expect(screen.queryByRole('list', { name: 'Уведомления' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Показать уведомления' }));
  return { ...tree, stack: screen.getByRole('list', { name: 'Уведомления' }) };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

test('уведомления появляются в общем верхнем контейнере и различаются по тону', () => {
  const { container, stack } = showStack();
  expect(document.body).toContainElement(stack);
  expect(container).not.toContainElement(stack);
  expect(stack).toHaveClass('ui-toast-stack');

  const items = within(stack).getAllByRole('listitem');
  expect(items.map((item) => item.dataset.tone)).toEqual(['info', 'success', 'warning', 'error']);
  expect(items.map((item) => within(item).getByRole('button').getAttribute('aria-label'))).toEqual(
    messages.map(({ message }) => `Закрыть уведомление: ${message}`),
  );
  expect(screen.getByRole('status')).toHaveTextContent(messages[0].message);
  expect(screen.getByRole('alert')).toHaveTextContent(messages[3].message);
});

test('ручное закрытие удаляет только выбранное уведомление', () => {
  const { stack } = showStack();
  fireEvent.click(
    within(stack).getByRole('button', { name: 'Закрыть уведомление: Заявка сохранена' }),
  );
  expect(within(stack).queryByText(messages[1].message)).not.toBeInTheDocument();
  expect(within(stack).getAllByRole('listitem')).toHaveLength(3);
  expect(within(stack).getByText(messages[3].message)).toBeInTheDocument();
});

test('таймер скрывает три обычных тона, ошибка остаётся до ручного закрытия', () => {
  const { stack } = showStack();
  act(() => vi.advanceTimersByTime(motion.toastDurationMs - 1));
  expect(within(stack).getAllByRole('listitem')).toHaveLength(4);

  act(() => vi.advanceTimersByTime(1));
  expect(within(stack).getAllByRole('listitem')).toHaveLength(1);
  expect(within(stack).getByText(messages[3].message)).toBeInTheDocument();

  act(() => vi.advanceTimersByTime(motion.toastDurationMs * 2));
  fireEvent.click(
    within(stack).getByRole('button', { name: `Закрыть уведомление: ${messages[3].message}` }),
  );
  expect(screen.queryByRole('list', { name: 'Уведомления' })).not.toBeInTheDocument();
});

test('при размонтировании очищает таймеры и удаляет контейнер', () => {
  const { unmount, stack } = showStack();
  expect(vi.getTimerCount()).toBeGreaterThan(0);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
  expect(stack).not.toBeInTheDocument();
});
