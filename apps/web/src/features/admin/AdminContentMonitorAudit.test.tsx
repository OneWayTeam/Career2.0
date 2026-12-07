import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type AdminDiagnosticQuestion,
  type AdminDiagnosticQuestionsList,
  adminDemoData,
  adminRepository,
  DEMO_DIAGNOSTIC_ID,
  DIAGNOSTIC_DEMO_SKILLS,
  resetDemoAdminState,
} from '@/services/adminRepository';
import { queryClient as appQueryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { AdminContentDiagnosticsPage } from './AdminContentDiagnosticsPage';
import { AdminLayout } from './AdminLayout';

vi.mock('@/config/env', () => ({
  env: {
    apiUrl: 'https://api.example/api/v1',
    dataSource: 'api',
    appName: 'Карьерный навигатор ГУАП',
  },
}));

const INITIAL_AUTH_STATE = useAuthStore.getState();
const PROHIBITED_LEGAL_REGEX = /152-?\s*фз|фз-?\s*152|федеральн\w*\s+закон|ст\.\s*9/i;

function installNativeDialogMethods() {
  const panel = HTMLDialogElement.prototype;
  const show = Object.getOwnPropertyDescriptor(panel, 'showModal');
  const close = Object.getOwnPropertyDescriptor(panel, 'close');
  Object.defineProperties(panel, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = true;
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = false;
      },
    },
  });
  return () => {
    cleanup();
    if (show) Object.defineProperty(panel, 'showModal', show);
    else Reflect.deleteProperty(panel, 'showModal');
    if (close) Object.defineProperty(panel, 'close', close);
    else Reflect.deleteProperty(panel, 'close');
  };
}

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

function authenticateAdmin(source: 'api' | 'mock' = 'api') {
  const user: User = {
    id: 'admin-user-1',
    role: 'PLATFORM_ADMIN',
    fullName: 'Сергей Волков',
    email: 'admin@guap-demo.ru',
    orgSubRoles: [],
    emailVerified: true,
    mfaEnabled: true,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
  useAuthStore.setState({
    user,
    activeOrgSubRole: undefined,
    session: { user, source, onboardingCompleted: true },
    status: 'authenticated',
    isBusy: false,
  });
  return user;
}

function CurrentPath() {
  const { pathname, search, hash } = useLocation();
  return <output aria-label="Текущий URL">{pathname + search + hash}</output>;
}

function renderContentPage(initialPath = '/admin/content') {
  const testQueryClient = createTestQueryClient();
  return {
    testQueryClient,
    ...render(
      <QueryClientProvider client={testQueryClient}>
        <MemoryRouter initialEntries={[initialPath]}>
          <ThemeProvider>
            <ToastProvider>
              <Routes>
                <Route
                  path="/admin/content"
                  element={
                    <AdminLayout>
                      <AdminContentDiagnosticsPage />
                    </AdminLayout>
                  }
                />
              </Routes>
              <CurrentPath />
            </ToastProvider>
          </ThemeProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

let restoreDialogMethods: (() => void) | null = null;

beforeEach(() => {
  vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }));
  restoreDialogMethods = installNativeDialogMethods();
  resetDemoAdminState();
  appQueryClient.clear();
  useAppStore.getState().resetSessionState();
  useAppStore.getState().setOffline(false);
  useAuthStore.setState(INITIAL_AUTH_STATE, true);
  vi.spyOn(adminRepository, 'getDashboard').mockResolvedValue(adminDemoData.getDashboard());
});

afterEach(() => {
  restoreDialogMethods?.();
  restoreDialogMethods = null;
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetDemoAdminState();
  appQueryClient.clear();
  useAppStore.getState().resetSessionState();
  useAppStore.getState().setOffline(false);
  useAuthStore.setState(INITIAL_AUTH_STATE, true);
});

describe('AdminContentDiagnosticsPage — 3.4.1 Diagnostics Question Bank & JSON Import/Export', () => {
  function mockInitialList(): AdminDiagnosticQuestionsList {
    return adminDemoData.listDiagnosticQuestions({ limit: 200 });
  }

  it('рендерит вкладки, фильтрует вопросы по фазе (CORE / CLARIFYING), направлению и поиску без запрещённых юр. формулировок', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listDiagnosticQuestions').mockResolvedValue(mockInitialList());

    renderContentPage('/admin/content');

    expect(screen.getByRole('heading', { name: 'Контент и документы' })).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Вопросы диагностики' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('tab', { name: 'Документы и согласия' })).toBeVisible();

    const table = await screen.findByRole('table', {
      name: 'Список вопросов адаптивной диагностики',
    });
    expect(within(table).getByText('Q-001')).toBeVisible();
    expect(within(table).getByText('Q-004')).toBeVisible();

    const phaseGroup = screen.getByRole('group', { name: 'Фильтр вопросов по фазе диагностики' });
    expect(within(phaseGroup).getByRole('button', { name: /Все\s*6/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const coreBtn = within(phaseGroup).getByRole('button', { name: /Базовые \(CORE\)\s*3/ });
    const clarifyingBtn = within(phaseGroup).getByRole('button', {
      name: /Уточняющие \(CLARIFYING\)\s*3/,
    });

    await user.click(coreBtn);
    expect(coreBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(table).getByText('Q-001')).toBeVisible();
    expect(within(table).queryByText('Q-004')).toBeNull();

    await user.click(clarifyingBtn);
    expect(within(table).getByText('Q-004')).toBeVisible();
    expect(within(table).queryByText('Q-001')).toBeNull();

    await user.click(within(phaseGroup).getByRole('button', { name: /Все\s*6/ }));

    const trackSelect = screen.getByRole('combobox', { name: 'Фильтр по направлению' });
    await user.selectOptions(trackSelect, 'Кибербезопасность');
    expect(within(table).getByText('Q-003')).toBeVisible();
    expect(within(table).queryByText('Q-001')).toBeNull();

    await user.selectOptions(trackSelect, 'ALL');

    const searchInput = screen.getByRole('searchbox', { name: 'Поиск вопросов диагностики' });
    await user.type(searchInput, 'беспилотника');
    await waitFor(() => {
      expect(within(table).getByText('Q-004')).toBeVisible();
      expect(within(table).queryByText('Q-001')).toBeNull();
    });

    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
    await user.click(screen.getByRole('tab', { name: 'Документы и согласия' }));
    expect(screen.getByLabelText('Текущий URL')).toHaveTextContent('/admin/content?tab=documents');
    expect(screen.getByRole('heading', { name: 'Документы и согласия' })).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('создаёт новый вопрос и редактирует существующий вопрос с мгновенным обновлением таблицы и Toast', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const initialList = mockInitialList();
    let serverItems = [...initialList.items];
    vi.spyOn(adminRepository, 'listDiagnosticQuestions').mockImplementation(async () => ({
      ...initialList,
      items: serverItems,
      total: serverItems.length,
    }));

    const createdQuestion: AdminDiagnosticQuestion = {
      id: '33333333-3333-4333-8333-999999999907',
      code: 'Q-007',
      diagnosticId: DEMO_DIAGNOSTIC_ID,
      orderIndex: 7,
      category: 'CORE',
      phase: 'CORE',
      type: 'SCALE',
      prompt: 'Насколько комфортно тебе разбираться в схемах микроконтроллеров?',
      track: 'Инженерия и электроника',
      caseContext: null,
      scaleMin: 1,
      scaleMax: 5,
      scaleMinLabel: 'Совсем не близко',
      scaleMaxLabel: 'Полностью подходит',
      primarySkillId: DIAGNOSTIC_DEMO_SKILLS[4].id,
      primarySkillCode: 'EMBEDDED',
      primarySkillName: DIAGNOSTIC_DEMO_SKILLS[4].name,
      isPublished: true,
      isActive: true,
      options: [],
    };
    const createSpy = vi
      .spyOn(adminRepository, 'createDiagnosticQuestion')
      .mockImplementation(async () => {
        serverItems = [...serverItems, createdQuestion];
        return createdQuestion;
      });

    const updatedFirst: AdminDiagnosticQuestion = {
      ...initialList.items[0]!,
      prompt: 'Обновлённая формулировка первого вопроса диагностики ГУАП',
      isPublished: false,
      isActive: false,
    };
    const updateSpy = vi
      .spyOn(adminRepository, 'updateDiagnosticQuestion')
      .mockImplementation(async () => {
        serverItems = serverItems.map((item) =>
          item.id === updatedFirst.id ? updatedFirst : item,
        );
        return updatedFirst;
      });

    renderContentPage('/admin/content');

    const table = await screen.findByRole('table', {
      name: 'Список вопросов адаптивной диагностики',
    });

    await user.click(screen.getByRole('button', { name: 'Добавить вопрос' }));
    const createDialog = screen.getByRole('dialog', { name: 'Новый вопрос диагностики' });
    expect(createDialog).toBeVisible();

    const promptField = within(createDialog).getByLabelText('Формулировка вопроса');
    fireEvent.change(promptField, { target: { value: createdQuestion.prompt } });
    await user.selectOptions(within(createDialog).getByLabelText('Тип вопроса / шкала'), 'SCALE');
    await user.selectOptions(
      within(createDialog).getByLabelText('Основная компетенция'),
      DIAGNOSTIC_DEMO_SKILLS[4].id,
    );

    await user.click(within(createDialog).getByRole('button', { name: 'Создать вопрос' }));

    await waitFor(() => {
      expect(createSpy).toHaveBeenCalledTimes(1);
    });
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: createdQuestion.prompt,
        phase: 'CORE',
        category: 'CORE',
        type: 'SCALE',
        scaleMin: 1,
        scaleMax: 5,
        isPublished: true,
      }),
      false,
    );

    expect(await within(table).findByText(createdQuestion.prompt)).toBeVisible();
    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(await within(toastList).findByText('Вопрос Q-007 добавлен в банк')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Редактировать вопрос Q-001' }));
    const editDialog = screen.getByRole('dialog', { name: 'Редактирование вопроса Q-001' });
    const editPrompt = within(editDialog).getByLabelText('Формулировка вопроса');
    fireEvent.change(editPrompt, { target: { value: updatedFirst.prompt } });

    const activeSwitch = within(editDialog).getByRole('switch', { name: 'Активен в диагностике' });
    await user.click(activeSwitch);
    expect(activeSwitch).toHaveAttribute('aria-checked', 'false');

    await user.click(within(editDialog).getByRole('button', { name: 'Сохранить изменения' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });
    expect(updateSpy).toHaveBeenCalledWith(
      initialList.items[0]!.id,
      expect.objectContaining({
        prompt: updatedFirst.prompt,
        isPublished: false,
      }),
      false,
    );

    expect(await within(table).findByText(updatedFirst.prompt)).toBeVisible();
    expect(await within(toastList).findByText('Вопрос Q-001 обновлён')).toBeVisible();
  });

  it('экспортирует вопросы диагностики в JSON-файл через Blob URL и показывает Toast', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listDiagnosticQuestions').mockResolvedValue(mockInitialList());

    const origCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    const origRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
    const createObjectURLSpy = vi.fn(() => 'blob:https://career.guap/export-mock');
    const revokeObjectURLSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURLSpy,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURLSpy,
    });
    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      renderContentPage('/admin/content');
      await screen.findByRole('table', { name: 'Список вопросов адаптивной диагностики' });

      await user.click(screen.getByRole('button', { name: 'Экспорт JSON' }));

      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
      const blobArg = (createObjectURLSpy.mock.calls[0] as unknown[] | undefined)?.[0];
      expect(blobArg).toBeInstanceOf(Blob);
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:https://career.guap/export-mock');
      const toastList = screen.getByRole('list', { name: 'Уведомления' });
      expect(await within(toastList).findByText('Экспортировано вопросов в JSON: 6')).toBeVisible();
    } finally {
      if (origCreateObjectURL) {
        Object.defineProperty(URL, 'createObjectURL', origCreateObjectURL);
      } else {
        Reflect.deleteProperty(URL, 'createObjectURL');
      }
      if (origRevokeObjectURL) {
        Object.defineProperty(URL, 'revokeObjectURL', origRevokeObjectURL);
      } else {
        Reflect.deleteProperty(URL, 'revokeObjectURL');
      }
    }
  });

  it('отклоняет некорректный и невалидный JSON в модальном окне Импорта без вызова API и принимает валидный JSON', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const initialList = mockInitialList();
    let serverItems = [...initialList.items];
    vi.spyOn(adminRepository, 'listDiagnosticQuestions').mockImplementation(async () => ({
      ...initialList,
      items: serverItems,
      total: serverItems.length,
    }));

    const importedItem: AdminDiagnosticQuestion = {
      id: '33333333-3333-4333-8333-888888888899',
      code: 'Q-010',
      diagnosticId: DEMO_DIAGNOSTIC_ID,
      orderIndex: 10,
      category: 'CORE',
      phase: 'CORE',
      type: 'SINGLE',
      prompt: 'Импортированный вопрос о выборе инженерной траектории в ГУАП',
      track: 'ИТ и разработка',
      caseContext: null,
      scaleMin: null,
      scaleMax: null,
      scaleMinLabel: null,
      scaleMaxLabel: null,
      primarySkillId: DIAGNOSTIC_DEMO_SKILLS[0].id,
      primarySkillCode: 'PROG',
      primarySkillName: DIAGNOSTIC_DEMO_SKILLS[0].name,
      isPublished: true,
      isActive: true,
      options: [],
    };
    const importSpy = vi
      .spyOn(adminRepository, 'importDiagnosticQuestions')
      .mockImplementation(async () => {
        serverItems = [...serverItems, importedItem];
        return {
          importedCount: 1,
          updatedCount: 0,
          questionIds: [importedItem.id],
          items: [importedItem],
        };
      });

    renderContentPage('/admin/content');
    const table = await screen.findByRole('table', {
      name: 'Список вопросов адаптивной диагностики',
    });

    await user.click(screen.getByRole('button', { name: 'Импорт JSON' }));
    const importDialog = screen.getByRole('dialog', {
      name: 'Импорт вопросов диагностики (JSON)',
    });
    const textarea = within(importDialog).getByLabelText('JSON-данные для импорта');
    const submitBtn = within(importDialog).getByRole('button', {
      name: 'Проверить и импортировать',
    });

    fireEvent.change(textarea, { target: { value: '{ "questions": [broken' } });
    await user.click(submitBtn);

    const syntaxAlert = within(importDialog).getByRole('alert');
    expect(syntaxAlert).toHaveTextContent('Некорректный синтаксис JSON');
    expect(importSpy).not.toHaveBeenCalled();

    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify({
          questions: [{ orderIndex: 10, type: 'UNKNOWN_TYPE', prompt: 'Hi' }],
        }),
      },
    });
    await user.click(submitBtn);

    const schemaAlert = within(importDialog).getByRole('alert');
    expect(schemaAlert).toHaveTextContent('questions[0].type');
    expect(schemaAlert).toHaveTextContent('questions[0].prompt');
    expect(importSpy).not.toHaveBeenCalled();

    fireEvent.change(textarea, {
      target: {
        value: JSON.stringify({
          questions: [
            {
              orderIndex: 10,
              phase: 'CORE',
              type: 'SINGLE',
              prompt: importedItem.prompt,
              track: 'ИТ и разработка',
              primarySkillId: DIAGNOSTIC_DEMO_SKILLS[0].id,
              isPublished: true,
            },
          ],
        }),
      },
    });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(importSpy).toHaveBeenCalledTimes(1);
    });
    expect(importSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        diagnosticId: DEMO_DIAGNOSTIC_ID,
        questions: [
          expect.objectContaining({
            orderIndex: 10,
            category: 'CORE',
            phase: 'CORE',
            type: 'SINGLE',
            prompt: importedItem.prompt,
          }),
        ],
      }),
      false,
    );

    expect(await within(table).findByText(importedItem.prompt)).toBeVisible();
    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(
      await within(toastList).findByText('Импорт завершён · добавлено вопросов: 1'),
    ).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('удаляет вопрос через модальное окно подтверждения', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const initialList = mockInitialList();
    let serverItems = [...initialList.items];
    vi.spyOn(adminRepository, 'listDiagnosticQuestions').mockImplementation(async () => ({
      ...initialList,
      items: serverItems,
      total: serverItems.length,
    }));
    const deleteSpy = vi
      .spyOn(adminRepository, 'deleteDiagnosticQuestion')
      .mockImplementation(async (id) => {
        serverItems = serverItems.filter((item) => item.id !== id);
        return {
          deleted: true,
          id,
        };
      });

    renderContentPage('/admin/content');
    const table = await screen.findByRole('table', {
      name: 'Список вопросов адаптивной диагностики',
    });
    expect(within(table).getByText('Q-001')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Удалить вопрос Q-001' }));
    const deleteDialog = screen.getByRole('dialog', { name: 'Удалить вопрос диагностики' });
    await user.click(within(deleteDialog).getByRole('button', { name: 'Удалить вопрос' }));

    await waitFor(() => {
      expect(deleteSpy).toHaveBeenCalledWith(initialList.items[0]!.id, false);
    });
    await waitFor(() => {
      expect(within(table).queryByText('Q-001')).toBeNull();
    });
    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(await within(toastList).findByText('Вопрос Q-001 удалён')).toBeVisible();
  });
});
