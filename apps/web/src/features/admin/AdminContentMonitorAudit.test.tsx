import type { User } from '@career-nav/shared-types';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type AdminAiMonitor,
  type AdminAuditLogItem,
  type AdminAuditLogsList,
  type AdminDiagnosticQuestion,
  type AdminDiagnosticQuestionsList,
  type AdminLegalDocumentItem,
  type AdminLegalDocumentsList,
  adminDemoData,
  adminRepository,
  DEMO_DIAGNOSTIC_ID,
  DIAGNOSTIC_DEMO_SKILLS,
  redactSecretTokens,
  resetDemoAdminState,
  sanitizeAuditDetails,
  sanitizeLegalCopy,
} from '@/services/adminRepository';
import { queryClient as appQueryClient } from '@/services/queryClient';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import { ThemeProvider } from '@/theme/ThemeProvider';
import { ToastProvider } from '@/ui';
import { AdminAiMonitorPage } from './AdminAiMonitorPage';
import { AdminAuditLogPage } from './AdminAuditLogPage';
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
const PROHIBITED_LEGAL_REGEX =
  /152-?\s*фз|фз-?\s*152|федеральн[а-яё\w]*\s+закон[а-яё\w]*|ст\.\s*9/i;
const SECRET_LEAK_REGEX =
  /sk-[A-Za-z0-9_-]{4,}|Bearer\s+[A-Za-z0-9._-]+|AIza[A-Za-z0-9_-]{4,}|api[_-]?key\s*[:=]/i;

function expectNoProhibitedLegalCopy() {
  expect(PROHIBITED_LEGAL_REGEX.test(document.body.textContent ?? '')).toBe(false);
}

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
  vi.spyOn(adminRepository, 'listLegalDocuments').mockResolvedValue(
    adminDemoData.listLegalDocuments(),
  );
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
    expectNoProhibitedLegalCopy();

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
    expectNoProhibitedLegalCopy();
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
    expectNoProhibitedLegalCopy();
    const textarea = within(importDialog).getByLabelText('JSON-данные для импорта');
    const submitBtn = within(importDialog).getByRole('button', {
      name: 'Проверить и импортировать',
    });

    fireEvent.change(textarea, { target: { value: '{ "questions": [broken' } });
    await user.click(submitBtn);

    const syntaxAlert = within(importDialog).getByRole('alert');
    expect(syntaxAlert).toHaveTextContent('Некорректный синтаксис JSON');
    expect(importSpy).not.toHaveBeenCalled();
    expectNoProhibitedLegalCopy();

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
    expectNoProhibitedLegalCopy();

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
    expectNoProhibitedLegalCopy();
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

describe('AdminContentDiagnosticsPage — 3.4.2 Legal Documents & Consents Registry', () => {
  function mockInitialDocuments(): AdminLegalDocumentsList {
    return adminDemoData.listLegalDocuments();
  }

  it('рендерит актуальные и архивные редакции с количеством подписаний и фильтрует их по статусу и типу', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listLegalDocuments').mockResolvedValue(mockInitialDocuments());

    renderContentPage('/admin/content?tab=documents');

    expect(screen.getByRole('tab', { name: 'Документы и согласия' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('heading', { name: 'Документы и согласия' })).toBeVisible();

    const table = await screen.findByRole('table', {
      name: 'Реестр документов и согласий',
    });

    expect(within(table).getByText('Политика обработки данных платформы ГУАП')).toBeVisible();
    expect(within(table).getByText('Политика обработки данных (редакция 2025)')).toBeVisible();
    expect(within(table).getByText('Согласие родителя на участие школьника')).toBeVisible();
    expect(
      within(table).getAllByText('Уведомление об использовании ИИ-помощника').length,
    ).toBeGreaterThanOrEqual(1);
    expect(within(table).getAllByText('Подписаний: 1184').length).toBeGreaterThanOrEqual(1);
    expect(within(table).getByText('Подписаний: 412')).toBeVisible();
    expect(within(table).getAllByText('Актуальная').length).toBe(4);
    expect(within(table).getAllByText('Архив').length).toBe(2);

    const statusGroup = screen.getByRole('group', { name: 'Фильтр документов по статусу' });
    expect(within(statusGroup).getByRole('button', { name: /Все\s*6/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const activeBtn = within(statusGroup).getByRole('button', { name: /Актуальные\s*4/ });
    const archivedBtn = within(statusGroup).getByRole('button', { name: /Архивные\s*2/ });

    await user.click(activeBtn);
    expect(activeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(table).getByText('Политика обработки данных платформы ГУАП')).toBeVisible();
    expect(within(table).queryByText('Политика обработки данных (редакция 2025)')).toBeNull();

    await user.click(archivedBtn);
    expect(archivedBtn).toHaveAttribute('aria-pressed', 'true');
    expect(within(table).getByText('Политика обработки данных (редакция 2025)')).toBeVisible();
    expect(within(table).queryByText('Политика обработки данных платформы ГУАП')).toBeNull();

    await user.click(within(statusGroup).getByRole('button', { name: /Все\s*6/ }));

    const typeSelect = screen.getByRole('combobox', { name: 'Фильтр по типу документа' });
    await user.selectOptions(typeSelect, 'MINOR_DATA_CONSENT');
    expect(
      within(table).getByText('Согласие родителя на участие школьника в профориентации'),
    ).toBeVisible();
    expect(within(table).queryByText('Политика обработки данных платформы ГУАП')).toBeNull();

    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('открывает предпросмотр документа без сырой Markdown-разметки (#) и без запрещённых юр. терминов', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listLegalDocuments').mockResolvedValue(mockInitialDocuments());

    renderContentPage('/admin/content?tab=documents');

    const table = await screen.findByRole('table', {
      name: 'Реестр документов и согласий',
    });

    await user.click(
      within(table).getByRole('button', {
        name: 'Открыть текст документа Политика обработки данных платформы ГУАП v2.0',
      }),
    );

    const drawer = screen.getByRole('dialog', {
      name: 'Политика обработки данных платформы ГУАП',
    });
    expect(drawer).toBeVisible();
    expect(within(drawer).getByText('v2.0')).toBeVisible();
    expect(within(drawer).getByText('Актуальная')).toBeVisible();
    expect(within(drawer).getByText('Подписаний: 1184')).toBeVisible();

    const previewBody = within(drawer).getByLabelText('Содержимое документа');
    expect(previewBody).toHaveTextContent('Какие данные используются');
    expect(previewBody).toHaveTextContent(
      'Мы бережно храним сведения, которые школьники, родители и представители колледжей указывают',
    );
    expect(previewBody.textContent ?? '').not.toContain('#');
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('публикует новую редакцию через модальное окно, вставляет её в начало реестра как Актуальная и архивирует прошлую', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const initialList = mockInitialDocuments();
    let serverItems: AdminLegalDocumentItem[] = initialList.items.map((item) => ({ ...item }));

    vi.spyOn(adminRepository, 'listLegalDocuments').mockImplementation(async () => {
      const activeCount = serverItems.filter((item) => item.isCurrent).length;
      return {
        items: serverItems.map((item) => ({ ...item })),
        total: serverItems.length,
        activeCount,
        archivedCount: serverItems.length - activeCount,
      };
    });

    const publishedDoc: AdminLegalDocumentItem = {
      id: '55555555-5555-4555-8555-999999999901',
      type: 'PRIVACY_POLICY',
      version: '2.1',
      title: 'Политика обработки данных ГУАП (осень 2026)',
      friendlyTypeLabel: 'Политика обработки данных',
      contentMarkdown:
        'Обновлённые правила работы с профилями школьников и родителей на платформе.',
      isCurrent: true,
      effectiveFrom: '2026-12-07T06:00:00.000Z',
      publishedAt: '2026-12-07T06:00:00.000Z',
      signaturesCount: 0,
      createdAt: '2026-12-07T06:00:00.000Z',
      updatedAt: '2026-12-07T06:00:00.000Z',
    };

    const publishSpy = vi
      .spyOn(adminRepository, 'publishLegalVersion')
      .mockImplementation(async () => {
        serverItems = [
          publishedDoc,
          ...serverItems.map((item) =>
            item.type === publishedDoc.type ? { ...item, isCurrent: false } : item,
          ),
        ];
        return publishedDoc;
      });

    renderContentPage('/admin/content?tab=documents');

    const table = await screen.findByRole('table', {
      name: 'Реестр документов и согласий',
    });

    await user.click(screen.getByRole('button', { name: 'Опубликовать новую редакцию' }));
    const modal = screen.getByRole('dialog', { name: 'Опубликовать новую редакцию' });
    expect(modal).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    await user.click(within(modal).getByRole('button', { name: 'Опубликовать новую редакцию' }));
    expect(within(modal).getByRole('alert')).toHaveTextContent('Укажите номер новой версии');
    expect(publishSpy).not.toHaveBeenCalled();

    await user.selectOptions(within(modal).getByLabelText('Тип документа'), 'PRIVACY_POLICY');
    fireEvent.change(within(modal).getByLabelText('Версия'), { target: { value: '2.1' } });
    fireEvent.change(within(modal).getByLabelText('Название документа'), {
      target: { value: publishedDoc.title },
    });
    fireEvent.change(within(modal).getByLabelText('Текст документа'), {
      target: { value: publishedDoc.contentMarkdown },
    });

    await user.click(within(modal).getByRole('button', { name: 'Опубликовать новую редакцию' }));

    await waitFor(() => {
      expect(publishSpy).toHaveBeenCalledTimes(1);
    });
    expect(publishSpy).toHaveBeenCalledWith(
      {
        type: 'PRIVACY_POLICY',
        version: '2.1',
        title: publishedDoc.title,
        contentMarkdown: publishedDoc.contentMarkdown,
      },
      false,
    );

    const toastList = screen.getByRole('list', { name: 'Уведомления' });
    expect(
      await within(toastList).findByText('Новая редакция документа опубликована'),
    ).toBeVisible();

    await waitFor(() => {
      const bodyRows = within(table).getAllByRole('row').slice(1);
      expect(bodyRows[0]).toHaveTextContent(publishedDoc.title);
      expect(bodyRows[0]).toHaveTextContent('v2.1');
      expect(bodyRows[0]).toHaveTextContent('Актуальная');
    });

    const oldRow = within(table)
      .getByText('Политика обработки данных платформы ГУАП')
      .closest('tr');
    expect(oldRow).not.toBeNull();
    expect(oldRow!).toHaveTextContent('Архив');

    const statusGroup = screen.getByRole('group', { name: 'Фильтр документов по статусу' });
    expect(within(statusGroup).getByRole('button', { name: /Все\s*7/ })).toBeVisible();
    expect(within(statusGroup).getByRole('button', { name: /Актуальные\s*4/ })).toBeVisible();
    expect(within(statusGroup).getByRole('button', { name: /Архивные\s*3/ })).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('очищает запрещённые юридические формулировки из ответов API и предупреждает при вводе в модальном окне', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');

    const dirtyCodeA = ['152', 'ФЗ'].join('-');
    const dirtyCodeB = ['ФЗ', '152'].join('-');
    const dirtyLaw = ['Федеральный', 'закон'].join(' ');
    const dirtyArticle = ['Ст.', '9'].join(' ');

    expect(
      sanitizeLegalCopy(
        `Политика (${dirtyCodeA}) согласно ${dirtyLaw} и ${dirtyArticle}, ${dirtyCodeB}`,
      ),
    ).not.toMatch(PROHIBITED_LEGAL_REGEX);

    const dirtyApiDoc: AdminLegalDocumentItem = {
      id: '55555555-5555-4555-8555-777777777701',
      type: 'PRIVACY_POLICY',
      version: '2.0',
      title: `Политика обработки данных (${dirtyCodeA}, ${dirtyArticle})`,
      friendlyTypeLabel: `Политика по ${dirtyCodeB}`,
      contentMarkdown: `# Условия (${dirtyLaw})\n\nМы защищаем данные участников согласно ${dirtyCodeA} и ${dirtyArticle}.`,
      isCurrent: true,
      effectiveFrom: '2026-09-01T09:00:00.000Z',
      publishedAt: '2026-09-01T09:00:00.000Z',
      signaturesCount: 510,
    };

    vi.spyOn(adminRepository, 'listLegalDocuments').mockResolvedValue({
      items: [dirtyApiDoc],
      total: 1,
      activeCount: 1,
      archivedCount: 0,
    });

    const publishSpy = vi
      .spyOn(adminRepository, 'publishLegalVersion')
      .mockImplementation(async (dto) => ({
        id: '55555555-5555-4555-8555-777777777702',
        type: dto.type,
        version: dto.version,
        title: dto.title,
        friendlyTypeLabel: 'Политика обработки данных',
        contentMarkdown: dto.contentMarkdown,
        isCurrent: true,
        effectiveFrom: '2026-12-07T06:00:00.000Z',
        publishedAt: '2026-12-07T06:00:00.000Z',
        signaturesCount: 0,
      }));

    renderContentPage('/admin/content?tab=documents');

    const table = await screen.findByRole('table', {
      name: 'Реестр документов и согласий',
    });
    expect(within(table).getByText('Политика обработки данных')).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    await user.click(within(table).getByRole('button', { name: /Открыть текст документа/ }));
    const drawer = screen.getByRole('dialog');
    expect(within(drawer).getByLabelText('Содержимое документа')).toHaveTextContent(
      'Мы защищаем данные участников',
    );
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
    const closeButtons = within(drawer).getAllByRole('button', { name: 'Закрыть' });
    await user.click(closeButtons[closeButtons.length - 1]!);

    await user.click(screen.getByRole('button', { name: 'Опубликовать новую редакцию' }));
    const modal = screen.getByRole('dialog', { name: 'Опубликовать новую редакцию' });
    fireEvent.change(within(modal).getByLabelText('Версия'), { target: { value: '2.2' } });
    fireEvent.change(within(modal).getByLabelText('Название документа'), {
      target: { value: `Новые правила платформы (${dirtyCodeA})` },
    });
    fireEvent.change(within(modal).getByLabelText('Текст документа'), {
      target: {
        value: `Понятный текст документа для школьников и родителей (${dirtyLaw}, ${dirtyArticle}).`,
      },
    });

    const warningBanner = within(modal).getByRole('status');
    expect(warningBanner).toHaveTextContent('Понятный язык для участников');
    expect(warningBanner.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    await user.click(within(modal).getByRole('button', { name: 'Опубликовать новую редакцию' }));
    await waitFor(() => {
      expect(publishSpy).toHaveBeenCalledTimes(1);
    });
    const sentDto = publishSpy.mock.calls[0]?.[0];
    expect(sentDto?.title ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
    expect(sentDto?.contentMarkdown ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
    await waitFor(() => {
      expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
    });
  });
});

function renderAiMonitorPage(initialPath = '/admin/ai') {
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
                  path="/admin/ai"
                  element={
                    <AdminLayout>
                      <AdminAiMonitorPage />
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

describe('AdminAiMonitorPage — 3.4.3 AI Monitor KPIs, Providers, 7-Day Chart & Details Drawer', () => {
  it('рендерит 4 KPI, всех 4 провайдеров LLM, 7 столбцов графика нагрузки и обновляет данные без запрещённых юр. терминов', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const demoMonitor = adminDemoData.getAiMonitor(7);
    const monitorSpy = vi.spyOn(adminRepository, 'getAiMonitor').mockResolvedValue(demoMonitor);

    renderAiMonitorPage('/admin/ai');

    expect(screen.getByRole('heading', { name: 'AI Монитор' })).toBeVisible();

    const totalKpi = await screen.findByRole('article', { name: 'Всего запросов' });
    expect(within(totalKpi).getByText('612')).toBeVisible();

    const latencyKpi = screen.getByRole('article', { name: 'Средняя задержка (мс)' });
    expect(within(latencyKpi).getByText('640 мс')).toBeVisible();

    const fallbackKpi = screen.getByRole('article', { name: 'Доля fallback (%)' });
    expect(within(fallbackKpi).getByText('2.4%')).toBeVisible();

    const errorKpi = screen.getByRole('article', { name: 'Ошибки за период' });
    expect(within(errorKpi).getByText('5')).toBeVisible();

    const openaiCard = screen.getByRole('article', { name: 'Провайдер OpenAI' });
    expect(within(openaiCard).getByText('Активен')).toBeVisible();
    expect(within(openaiCard).getByText('gpt-4o-mini')).toBeVisible();

    const geminiCard = screen.getByRole('article', { name: 'Провайдер Gemini' });
    expect(within(geminiCard).getByText('Активен')).toBeVisible();
    expect(within(geminiCard).getByText('gemini-2.0-flash')).toBeVisible();

    const gigachatCard = screen.getByRole('article', { name: 'Провайдер GigaChat' });
    expect(within(gigachatCard).getAllByText('Не настроен').length).toBeGreaterThanOrEqual(1);
    expect(within(gigachatCard).getByText('GigaChat-2-Pro')).toBeVisible();

    const mockCard = screen.getByRole('article', { name: 'Провайдер Local/Mock' });
    expect(within(mockCard).getByText('Резерв')).toBeVisible();
    expect(within(mockCard).getByText('navi-local-rules-v2')).toBeVisible();

    const chartList = screen.getByRole('list', {
      name: 'График запросов к ИИ за последние 7 дней',
    });
    const dayItems = within(chartList).getAllByRole('listitem');
    expect(dayItems).toHaveLength(7);

    const firstDayButton = within(dayItems[0]!).getByRole('button');
    expect(firstDayButton).toHaveAttribute('title', expect.stringContaining('всего 74'));
    expect(firstDayButton).toHaveAttribute('title', expect.stringContaining('fallback 2'));

    await user.click(firstDayButton);
    expect(firstDayButton).toHaveAttribute('data-selected', 'true');
    expect(screen.getByText('Всего: 74')).toBeVisible();
    expect(screen.getByText('Fallback: 2')).toBeVisible();

    monitorSpy.mockResolvedValueOnce({
      ...demoMonitor,
      periodDays: 14,
      dailyRequests: [
        ...demoMonitor.dailyRequests.map((item, idx) => ({
          ...item,
          date: `2026-11-${String(10 + idx).padStart(2, '0')}`,
        })),
        ...demoMonitor.dailyRequests,
      ],
    });
    await user.click(screen.getByRole('button', { name: '14 дней' }));
    await waitFor(() => {
      expect(monitorSpy).toHaveBeenCalledWith(14, expect.any(AbortSignal));
    });
    expect(
      within(
        screen.getByRole('list', { name: 'График запросов к ИИ за последние 7 дней' }),
      ).getAllByRole('listitem'),
    ).toHaveLength(7);

    await user.click(screen.getByRole('button', { name: 'Обновить' }));
    await waitFor(() => {
      expect(monitorSpy).toHaveBeenCalledTimes(3);
    });

    const pageText = document.body.textContent ?? '';
    expect(pageText).not.toMatch(SECRET_LEAK_REGEX);
    expectNoProhibitedLegalCopy();
  });

  it('фильтрует последние запросы к ИИ по провайдеру и статусу и открывает Drawer с деталями запроса', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'getAiMonitor').mockResolvedValue(adminDemoData.getAiMonitor(7));

    renderAiMonitorPage('/admin/ai');

    const table = await screen.findByRole('table', { name: 'Последние запросы к ИИ' });
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(6);

    const providerGroup = screen.getByRole('group', { name: 'Фильтр запросов по провайдеру' });
    await user.click(within(providerGroup).getByRole('button', { name: /Gemini/ }));
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(2);

    const statusGroup = screen.getByRole('group', { name: 'Фильтр запросов по статусу' });
    await user.click(within(statusGroup).getByRole('button', { name: /Ошибка/ }));
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(1);
    expect(within(table).getByText('Проверка практических заданий')).toBeVisible();

    await user.click(within(providerGroup).getByRole('button', { name: /GigaChat/ }));
    expect(screen.getByText('Нет запросов по выбранным фильтрам')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Сбросить фильтры' }));

    const restoredTable = await screen.findByRole('table', { name: 'Последние запросы к ИИ' });
    expect(within(restoredTable).getAllByRole('row').slice(1)).toHaveLength(6);

    await user.click(
      within(restoredTable).getByRole('button', {
        name: 'Детали запроса Чат с ИИ-навигатором «Нави» (Local/Mock)',
      }),
    );

    const drawer = screen.getByRole('dialog', { name: 'Детали AI-запроса' });
    expect(drawer).toBeVisible();
    expect(within(drawer).getByText('ai-req-003')).toBeVisible();
    expect(within(drawer).getByText('Fallback активирован')).toBeVisible();
    expect(within(drawer).getByText('navi-local-rules-v2')).toBeVisible();
    expect(within(drawer).getByText('Школьник · М. Козлов')).toBeVisible();
    expect(within(drawer).getByText('Да')).toBeVisible();
    expect(
      within(drawer).getByText(
        'Превышено время ожидания основного шлюза; ответ сформирован резервным контуром',
      ),
    ).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('гарантирует скрытие API-ключей и Bearer-токенов (sk-..., Bearer ..., AIza...) в таблице и Drawer', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');

    const rawSecretOpenAi = ['sk', 'live', 'SecretKey987654321'].join('-');
    const rawBearerToken = ['Bearer', 'eyJhbGciOi.SuperSecretToken999'].join(' ');
    const rawGoogleKey = ['AIza', 'SyHiddenGeminiKey12345'].join('');
    const rawApiKeyParam = ['api_key', 'top_secret_val_42'].join('=');

    const scrubbedSample = redactSecretTokens(
      `Auth failed: ${rawBearerToken}, key=${rawSecretOpenAi}, ${rawGoogleKey}, ${rawApiKeyParam}`,
    );
    expect(scrubbedSample).not.toContain(rawSecretOpenAi);
    expect(scrubbedSample).not.toContain('SuperSecretToken999');
    expect(scrubbedSample).not.toContain(rawGoogleKey);
    expect(scrubbedSample).not.toContain('top_secret_val_42');
    expect(scrubbedSample).toContain('[REDACTED]');

    const baseMonitor = adminDemoData.getAiMonitor(7);
    const leakedMonitor: AdminAiMonitor = {
      ...baseMonitor,
      providers: baseMonitor.providers.map((provider) =>
        provider.id === 'openai'
          ? { ...provider, model: `gpt-4o-mini (${rawSecretOpenAi})` }
          : provider,
      ),
      recentRequests: [
        {
          id: 'ai-req-leak-test',
          createdAt: '2026-12-07T08:15:00.000Z',
          scenario: 'NAVI_CHAT',
          provider: 'openai',
          model: `gpt-4o-mini ${rawGoogleKey}`,
          status: 'ERROR',
          fallbackUsed: false,
          promptTokens: 420,
          completionTokens: 0,
          totalTokens: 420,
          latencyMs: 1850,
          actorLabel: `Школьник · тест (${rawApiKeyParam})`,
          errorSummary: `Gateway 401: ${rawBearerToken}; rejected ${rawSecretOpenAi}`,
        },
      ],
    };

    vi.spyOn(adminRepository, 'getAiMonitor').mockResolvedValue(leakedMonitor);

    renderAiMonitorPage('/admin/ai');

    const table = await screen.findByRole('table', { name: 'Последние запросы к ИИ' });
    await user.click(within(table).getByRole('button', { name: /Детали запроса/ }));

    const drawer = screen.getByRole('dialog', { name: 'Детали AI-запроса' });
    expect(drawer).toBeVisible();
    expect(within(drawer).getAllByText(/\[REDACTED\]/).length).toBeGreaterThanOrEqual(3);
    expect(within(drawer).getByText('Gateway 401: [REDACTED]; rejected [REDACTED]')).toBeVisible();

    const renderedText = document.body.textContent ?? '';
    expect(renderedText).not.toContain(rawSecretOpenAi);
    expect(renderedText).not.toContain('SuperSecretToken999');
    expect(renderedText).not.toContain(rawGoogleKey);
    expect(renderedText).not.toContain('top_secret_val_42');
    expect(renderedText).not.toMatch(/sk-[A-Za-z0-9_-]{6,}/);
    expect(renderedText).not.toMatch(/Bearer\s+[A-Za-z0-9._-]+/i);
    expect(renderedText).not.toMatch(PROHIBITED_LEGAL_REGEX);
  });
});

function renderAuditLogPage(initialPath = '/admin/audit') {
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
                  path="/admin/audit"
                  element={
                    <AdminLayout>
                      <AdminAuditLogPage />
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

describe('AdminAuditLogPage — 3.4.4 Security Audit Log Filters, Details Drawer & CSV/JSON Export', () => {
  it('фильтрует журнал аудита по категориям, поиску (актор/IP/действие), периоду и переключает пагинацию', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const listSpy = vi
      .spyOn(adminRepository, 'listAuditLogs')
      .mockImplementation(async (params) => adminDemoData.listAuditLogs(params));

    renderAuditLogPage('/admin/audit');

    expect(screen.getByRole('heading', { name: 'Журнал аудита' })).toBeVisible();

    const table = await screen.findByRole('table', { name: 'Журнал событий безопасности' });
    expect(within(table).getAllByRole('row').slice(1)).toHaveLength(12);

    const categoryGroup = screen.getByRole('group', { name: 'Фильтр событий по категории' });
    expect(within(categoryGroup).getByRole('button', { name: /Все\s*12/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(categoryGroup).getByRole('button', { name: /Авторизация\s*3/ })).toBeVisible();
    expect(within(categoryGroup).getByRole('button', { name: /Организации\s*2/ })).toBeVisible();
    expect(within(categoryGroup).getByRole('button', { name: /Контент\s*2/ })).toBeVisible();
    expect(
      within(categoryGroup).getByRole('button', { name: /Документы и согласия\s*2/ }),
    ).toBeVisible();
    expect(
      within(categoryGroup).getByRole('button', { name: /Администрирование\s*3/ }),
    ).toBeVisible();

    await user.click(
      within(categoryGroup).getByRole('button', { name: /Документы и согласия\s*2/ }),
    );
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(2);
    });
    expect(
      within(table).getByText('Опубликована новая редакция документа платформы'),
    ).toBeVisible();

    await user.click(within(categoryGroup).getByRole('button', { name: /Авторизация\s*3/ }));
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(3);
    });
    expect(within(table).getByText('Успешный вход оператора в панель управления')).toBeVisible();

    await user.click(within(categoryGroup).getByRole('button', { name: /Организации\s*2/ }));
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(2);
    });
    expect(within(table).getByText('Верификация организации одобрена')).toBeVisible();

    await user.click(within(categoryGroup).getByRole('button', { name: /Контент\s*2/ }));
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(2);
    });
    expect(within(table).getByText('Выполнен пакетный импорт вопросов диагностики')).toBeVisible();

    await user.click(within(categoryGroup).getByRole('button', { name: /Администрирование\s*3/ }));
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(3);
    });
    expect(
      within(table).getByText('Учётная запись пользователя временно заблокирована'),
    ).toBeVisible();

    await user.click(within(categoryGroup).getByRole('button', { name: /Все/ }));
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(12);
    });

    const searchInput = screen.getByRole('searchbox', {
      name: 'Поиск по актору, IP или действию',
    });
    await user.type(searchInput, '185.220.101.44');
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(1);
    });
    expect(within(table).getByText('Неудачная попытка входа в операторский контур')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Очистить поиск' }));
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(12);
    });

    await user.type(searchInput, 'Елена Соколова');
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(1);
    });
    expect(
      within(table).getByText('Подписано согласие родителя на участие школьника'),
    ).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Очистить поиск' }));
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(12);
    });

    await user.type(searchInput, 'DIAGNOSTIC_QUESTIONS_IMPORTED');
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(1);
    });
    expect(within(table).getByText('Выполнен пакетный импорт вопросов диагностики')).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Очистить поиск' }));
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(12);
    });

    const periodSelect = screen.getByRole('combobox', { name: 'Период событий аудита' });
    await user.selectOptions(periodSelect, '24H');
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({ period: '24H', page: 1 }),
        expect.any(AbortSignal),
      );
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(5);
    });

    await user.selectOptions(periodSelect, '7D');
    await waitFor(() => {
      expect(within(table).getAllByRole('row').slice(1)).toHaveLength(8);
    });

    expect(screen.getByText('Страница 1 из 1')).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('открывает Drawer с деталями события и форматированным JSON-блоком метаданных', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listAuditLogs').mockImplementation(async (params) =>
      adminDemoData.listAuditLogs(params),
    );

    renderAuditLogPage('/admin/audit');

    const table = await screen.findByRole('table', { name: 'Журнал событий безопасности' });
    await user.click(
      within(table).getByRole('button', {
        name: 'Детали события Верификация организации одобрена',
      }),
    );

    const drawer = screen.getByRole('dialog', { name: 'Детали события аудита' });
    expect(drawer).toBeVisible();
    expect(within(drawer).getByText('audit-002')).toBeVisible();
    expect(within(drawer).getByText('ORGANIZATION_APPROVED')).toBeVisible();
    expect(within(drawer).getByText('Сергей Волков')).toBeVisible();
    expect(within(drawer).getByText('admin@guap-demo.ru')).toBeVisible();
    expect(within(drawer).getByText('10.42.18.104')).toBeVisible();
    expect(within(drawer).getByText('ORGANIZATION · demo-org-guap-college')).toBeVisible();

    const jsonPre = within(drawer).getByLabelText('JSON-метаданные события');
    expect(jsonPre.tagName).toBe('PRE');
    expect(jsonPre.textContent ?? '').toContain('"shortName": "Колледж ГУАП"');
    expect(jsonPre.textContent ?? '').toContain('"inn": "7812003110"');
    expect(jsonPre.textContent ?? '').toContain('"newStatus": "APPROVED"');
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);
  });

  it('экспортирует отфильтрованный журнал в CSV (с UTF-8 BOM) и JSON через Blob URL с Toast', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    vi.spyOn(adminRepository, 'listAuditLogs').mockImplementation(async (params) =>
      adminDemoData.listAuditLogs(params),
    );

    const origCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL');
    const origRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL');
    const capturedBlobs: Blob[] = [];
    const createObjectURLSpy = vi.fn((blob: Blob) => {
      capturedBlobs.push(blob);
      return `blob:https://career.guap/audit-export-${capturedBlobs.length}`;
    });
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
      renderAuditLogPage('/admin/audit');
      const table = await screen.findByRole('table', { name: 'Журнал событий безопасности' });

      const categoryGroup = screen.getByRole('group', { name: 'Фильтр событий по категории' });
      await user.click(within(categoryGroup).getByRole('button', { name: /Организации\s*2/ }));
      await waitFor(() => {
        expect(within(table).getAllByRole('row').slice(1)).toHaveLength(2);
      });

      await user.click(screen.getByRole('button', { name: 'Экспорт CSV' }));
      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:https://career.guap/audit-export-1');

      const csvBlob = capturedBlobs[0];
      expect(csvBlob).toBeInstanceOf(Blob);
      const readBlobBytes = (blob: Blob) =>
        new Promise<Uint8Array>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
          reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
          reader.readAsArrayBuffer(blob);
        });
      const csvBytes = await readBlobBytes(csvBlob!);
      expect(Array.from(csvBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
      const csvText = new TextDecoder('utf-8').decode(csvBytes);
      expect(csvText).toContain('Верификация организации одобрена');
      expect(csvText).toContain('ORGANIZATION_APPROVED');
      expect(csvText).not.toMatch(PROHIBITED_LEGAL_REGEX);

      const toastList = screen.getByRole('list', { name: 'Уведомления' });
      expect(await within(toastList).findByText('Экспортировано событий в CSV: 2')).toBeVisible();

      await user.click(screen.getByRole('button', { name: 'Экспорт JSON' }));
      expect(createObjectURLSpy).toHaveBeenCalledTimes(2);
      expect(anchorClickSpy).toHaveBeenCalledTimes(2);
      expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:https://career.guap/audit-export-2');

      const jsonBlob = capturedBlobs[1];
      expect(jsonBlob).toBeInstanceOf(Blob);
      const jsonText = new TextDecoder('utf-8').decode(await readBlobBytes(jsonBlob!));
      const parsedExport = JSON.parse(jsonText) as {
        filters: { category: string };
        items: AdminAuditLogItem[];
      };
      expect(parsedExport.filters.category).toBe('ORGANIZATIONS');
      expect(parsedExport.items).toHaveLength(2);
      expect(jsonText).not.toMatch(PROHIBITED_LEGAL_REGEX);

      expect(await within(toastList).findByText('Экспортировано событий в JSON: 2')).toBeVisible();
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

  it('маскирует секреты и очищает запрещённые юридические формулировки в таблице и Drawer', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');

    const dirtyCodeA = ['152', 'ФЗ'].join('-');
    const dirtyCodeB = ['ФЗ', '152'].join('-');
    const dirtyLaw = ['Федеральный', 'закон'].join(' ');
    const dirtyArticle = ['Ст.', '9'].join(' ');
    const rawBearer = ['Bearer', 'eyJhbGciOi.AuditSecretToken123'].join(' ');
    const rawOpenAiKey = ['sk', 'live', 'AuditSecretKey777888'].join('-');
    const rawPassword = 'SuperSecretPassword!99';

    const scrubbedDetails = sanitizeAuditDetails({
      note: `Подписано согласно ${dirtyCodeA} и ${dirtyArticle}`,
      password: rawPassword,
      authHeader: rawBearer,
      nested: {
        apiKey: rawOpenAiKey,
        summary: `Проверка по ${dirtyLaw} (${dirtyCodeB})`,
      },
    });
    const scrubbedDetailsStr = JSON.stringify(scrubbedDetails);
    expect(scrubbedDetailsStr).not.toMatch(PROHIBITED_LEGAL_REGEX);
    expect(scrubbedDetailsStr).not.toContain(rawPassword);
    expect(scrubbedDetailsStr).not.toContain('AuditSecretToken123');
    expect(scrubbedDetailsStr).not.toContain(rawOpenAiKey);
    expect(scrubbedDetailsStr).toContain('[REDACTED]');

    const dirtyList: AdminAuditLogsList = {
      items: [
        {
          id: 'audit-dirty-1',
          createdAt: '2026-12-07T08:30:00.000Z',
          action: 'CONSENT_SIGNED',
          actionLabel: `Подписано согласие (${dirtyCodeA}, ${dirtyArticle})`,
          category: 'DOCUMENTS',
          categoryLabel: `Документы по ${dirtyCodeB}`,
          severity: 'WARNING',
          actorUserId: 'user-dirty-1',
          actorName: 'Ирина Петрова',
          actorEmail: 'irina.petrova@school.ru',
          actorRole: 'PARENT',
          ipAddress: '10.10.20.30',
          targetType: 'CONSENT',
          targetId: 'consent-900',
          details: {
            legalNote: `Документ опубликован согласно ${dirtyLaw} (${dirtyCodeA})`,
            authorization: rawBearer,
            password: rawPassword,
            gatewayError: `Rejected key ${rawOpenAiKey}`,
          },
        },
      ],
      total: 1,
      page: 1,
      pageSize: 25,
      totalPages: 1,
      countsByCategory: {
        ALL: 1,
        AUTH: 0,
        ORGANIZATIONS: 0,
        CONTENT: 0,
        DOCUMENTS: 1,
        ADMIN: 0,
      },
    };

    vi.spyOn(adminRepository, 'listAuditLogs').mockResolvedValue(dirtyList);

    renderAuditLogPage('/admin/audit');

    const table = await screen.findByRole('table', { name: 'Журнал событий безопасности' });
    expect(within(table).getByText('Подписано согласие')).toBeVisible();
    expect(document.body.textContent ?? '').not.toMatch(PROHIBITED_LEGAL_REGEX);

    await user.click(within(table).getByRole('button', { name: /Детали события/ }));

    const drawer = screen.getByRole('dialog', { name: 'Детали события аудита' });
    expect(drawer).toBeVisible();
    const jsonPre = within(drawer).getByLabelText('JSON-метаданные события');
    expect(jsonPre.textContent ?? '').toContain('[REDACTED]');
    expect(jsonPre.textContent ?? '').not.toContain(rawPassword);
    expect(jsonPre.textContent ?? '').not.toContain('AuditSecretToken123');
    expect(jsonPre.textContent ?? '').not.toContain(rawOpenAiKey);

    const fullText = document.body.textContent ?? '';
    expect(fullText).not.toMatch(PROHIBITED_LEGAL_REGEX);
    expect(fullText).not.toContain(rawPassword);
    expect(fullText).not.toContain('AuditSecretToken123');
    expect(fullText).not.toContain(rawOpenAiKey);
  });

  it('переключает страницы журнала аудита кнопками «Вперёд» и «Назад»', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const demoPage = adminDemoData.listAuditLogs();
    const firstItem = demoPage.items[0]!;
    const secondItem = demoPage.items[1]!;

    const listSpy = vi
      .spyOn(adminRepository, 'listAuditLogs')
      .mockImplementation(async (params) => {
        const requestedPage = params?.page ?? 1;
        const item = requestedPage === 1 ? firstItem : secondItem;
        return {
          items: [item],
          total: 26,
          page: requestedPage,
          pageSize: 25,
          totalPages: 2,
          countsByCategory: demoPage.countsByCategory,
        };
      });

    renderAuditLogPage('/admin/audit');

    const table = await screen.findByRole('table', { name: 'Журнал событий безопасности' });
    expect(within(table).getByText(firstItem.actionLabel)).toBeVisible();
    expect(screen.getByText('Страница 1 из 2')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Назад' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Вперёд' }));
    await waitFor(() => {
      expect(listSpy).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2, pageSize: 25 }),
        expect.any(AbortSignal),
      );
      expect(screen.getByText('Страница 2 из 2')).toBeVisible();
      expect(within(table).getByText(secondItem.actionLabel)).toBeVisible();
    });
    expect(screen.getByRole('button', { name: 'Вперёд' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Назад' }));
    await waitFor(() => {
      expect(screen.getByText('Страница 1 из 2')).toBeVisible();
      expect(within(table).getByText(firstItem.actionLabel)).toBeVisible();
    });
    expectNoProhibitedLegalCopy();
  });

  it('PR #18: экспорт CSV и JSON выгружает всю отфильтрованную выборку со всех страниц, а не только текущую страницу', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const demoAll = adminDemoData.listAuditLogs({ page: 1, pageSize: 50 });
    const page1Items = demoAll.items.slice(0, 2);
    const page2Items = demoAll.items.slice(2, 4);

    vi.spyOn(adminRepository, 'listAuditLogs').mockImplementation(async (params) => {
      const requestedPage = params?.page ?? 1;
      const requestedSize = params?.pageSize ?? 25;
      // UI table requests pageSize=25; exportAllAuditLogs requests pageSize=200 (simulate 2 pages of export too)
      if (requestedSize >= 100) {
        return {
          items: requestedPage === 1 ? page1Items : page2Items,
          total: 4,
          page: requestedPage,
          pageSize: 2,
          totalPages: 2,
          countsByCategory: demoAll.countsByCategory,
        };
      }
      return {
        items: page1Items,
        total: 4,
        page: requestedPage,
        pageSize: 2,
        totalPages: 2,
        countsByCategory: demoAll.countsByCategory,
      };
    });

    const exportedTexts: string[] = [];
    const OriginalBlob = globalThis.Blob;
    class CapturingBlob extends OriginalBlob {
      constructor(parts?: BlobPart[], options?: BlobPropertyBag) {
        super(parts, options);
        exportedTexts.push((parts ?? []).map((p) => String(p)).join(''));
      }
    }
    vi.stubGlobal('Blob', CapturingBlob);
    const createObjectUrlSpy = vi.fn(() => 'blob:mock-full-audit-export');
    const revokeObjectUrlSpy = vi.fn();
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: createObjectUrlSpy,
      revokeObjectURL: revokeObjectUrlSpy,
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    try {
      renderAuditLogPage('/admin/audit');

      const table = await screen.findByRole('table', { name: 'Журнал событий безопасности' });
      expect(within(table).getAllByRole('row')).toHaveLength(3); // 1 header + 2 rows on page 1

      await user.click(screen.getByRole('button', { name: 'Экспорт CSV' }));
      await waitFor(() => {
        expect(screen.getAllByText('Экспортировано событий в CSV: 4').length).toBeGreaterThan(0);
      });
      expect(exportedTexts[0]).toContain(page2Items[1]!.id);

      await user.click(screen.getByRole('button', { name: 'Экспорт JSON' }));
      await waitFor(() => {
        expect(screen.getAllByText('Экспортировано событий в JSON: 4').length).toBeGreaterThan(0);
      });
      const exportedJson = JSON.parse(exportedTexts[1]!) as {
        total: number;
        exportedCount: number;
        truncated: boolean;
        items: Array<{ id: string }>;
      };
      expect(exportedJson.total).toBe(4);
      expect(exportedJson.exportedCount).toBe(4);
      expect(exportedJson.truncated).toBe(false);
      expect(exportedJson.items.map((item) => item.id)).toEqual([
        page1Items[0]!.id,
        page1Items[1]!.id,
        page2Items[0]!.id,
        page2Items[1]!.id,
      ]);
    } finally {
      clickSpy.mockRestore();
      vi.stubGlobal('Blob', OriginalBlob);
    }
  });

  it('PR #18: exportAllAuditLogs выгружает более 50 страниц без обрезания и явно сигнализирует truncated при ограничении', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const demoAll = adminDemoData.listAuditLogs({ page: 1, pageSize: 50 });
    const baseItem = demoAll.items[0]!;

    // 1) Over 50 pages (55 pages × 1 item) — must export ALL 55 pages without silent 50-page cutoff
    const listSpy = vi
      .spyOn(adminRepository, 'listAuditLogs')
      .mockImplementation(async (params) => {
        const p = params?.page ?? 1;
        return {
          items: [{ ...baseItem, id: `log-page-${p}` }],
          total: 55,
          page: p,
          pageSize: 1,
          totalPages: 55,
          countsByCategory: demoAll.countsByCategory,
        };
      });

    const fullExport = await adminRepository.exportAllAuditLogs({}, false);
    expect(fullExport.items).toHaveLength(55);
    expect(fullExport.total).toBe(55);
    expect(fullExport.truncated).toBe(false);
    expect(fullExport.items[54]?.id).toBe('log-page-55');
    listSpy.mockRestore();

    // 2) Explicit maxPages cap sets truncated=true and UI warns user instead of silent success
    vi.spyOn(adminRepository, 'listAuditLogs').mockResolvedValue({
      items: demoAll.items.slice(0, 2),
      total: 10,
      page: 1,
      pageSize: 2,
      totalPages: 5,
      countsByCategory: demoAll.countsByCategory,
    });
    vi.spyOn(adminRepository, 'exportAllAuditLogs').mockResolvedValue({
      items: demoAll.items.slice(0, 4),
      total: 10,
      truncated: true,
    });

    const OriginalBlob = globalThis.Blob;
    vi.stubGlobal('Blob', OriginalBlob);
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:mock-truncated-export'),
      revokeObjectURL: vi.fn(),
    });
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    try {
      renderAuditLogPage('/admin/audit');
      await screen.findByRole('table', { name: 'Журнал событий безопасности' });

      await user.click(screen.getByRole('button', { name: 'Экспорт CSV' }));
      await waitFor(() => {
        expect(
          screen.getAllByText(
            'Выгружено 4 из 10 событий в CSV (экспорт ограничен — уточните фильтры)',
          ).length,
        ).toBeGreaterThan(0);
      });
    } finally {
      clickSpy.mockRestore();
    }
  });

  it('PR #18: редактирование текста вопроса сохраняет существующие ID вариантов и все их веса компетенций', async () => {
    const user = userEvent.setup();
    authenticateAdmin('api');
    const demoBank = adminDemoData.listDiagnosticQuestions();
    const skill1 = demoBank.skills[0]!;
    const skill2 = demoBank.skills[1]!;
    const existingOpt1Id = '11111111-1111-4111-8111-111111111111';
    const existingOpt2Id = '22222222-2222-4222-8222-222222222222';

    const multiWeightQuestion = {
      ...demoBank.items[0]!,
      id: '33333333-3333-4333-8333-333333333333',
      type: 'SINGLE' as const,
      prompt: 'Вопрос с несколькими весами для проверки PR18',
      options: [
        {
          id: existingOpt1Id,
          orderIndex: 0,
          label: 'Вариант А',
          description: null,
          weights: [
            { skillId: skill1.id, skillCode: skill1.code, skillName: skill1.name, weight: 8 },
            { skillId: skill2.id, skillCode: skill2.code, skillName: skill2.name, weight: 4 },
          ],
        },
        {
          id: existingOpt2Id,
          orderIndex: 1,
          label: 'Вариант Б',
          description: null,
          weights: [
            { skillId: skill2.id, skillCode: skill2.code, skillName: skill2.name, weight: 6 },
          ],
        },
      ],
    };

    vi.spyOn(adminRepository, 'listDiagnosticQuestions').mockResolvedValue({
      ...demoBank,
      items: [multiWeightQuestion],
      total: 1,
    });
    const updateSpy = vi
      .spyOn(adminRepository, 'updateDiagnosticQuestion')
      .mockResolvedValue({ ...multiWeightQuestion, prompt: 'Обновлённый вопрос PR18' });

    renderContentPage('/admin/content');

    const table = await screen.findByRole('table', {
      name: 'Список вопросов адаптивной диагностики',
    });
    await user.click(within(table).getByRole('button', { name: /Редактировать/ }));

    const dialog = screen.getByRole('dialog', { name: /Редактирование вопроса/ });
    // Both weights of option 1 are visible in the editor
    expect(within(dialog).getByLabelText('Вес варианта 1')).toHaveValue(8);
    expect(within(dialog).getByLabelText('Вес 2 варианта 1')).toHaveValue(4);

    const promptInput = within(dialog).getByLabelText('Формулировка вопроса');
    await user.clear(promptInput);
    await user.type(promptInput, 'Обновлённый вопрос PR18');
    await user.click(within(dialog).getByRole('button', { name: 'Сохранить изменения' }));

    await waitFor(() => {
      expect(updateSpy).toHaveBeenCalledTimes(1);
    });

    const submittedDto = updateSpy.mock.calls[0]![1];
    expect(submittedDto.options).toEqual([
      expect.objectContaining({
        id: existingOpt1Id,
        label: 'Вариант А',
        weights: [
          { skillId: skill1.id, weight: 8 },
          { skillId: skill2.id, weight: 4 },
        ],
      }),
      expect.objectContaining({
        id: existingOpt2Id,
        label: 'Вариант Б',
        weights: [{ skillId: skill2.id, weight: 6 }],
      }),
    ]);
  });
});
