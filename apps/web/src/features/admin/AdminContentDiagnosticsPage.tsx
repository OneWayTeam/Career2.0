import { ApiError } from '@career-nav/api-contracts';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileJson,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import { type ChangeEvent, type FormEvent, useEffect, useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  type AdminDiagnosticImportResult,
  type AdminDiagnosticQuestion,
  type AdminDiagnosticQuestionsCounts,
  type AdminDiagnosticQuestionsList,
  type AdminDiagnosticSkillRef,
  type CreateDiagnosticQuestionInput,
  type DiagnosticOptionInput,
  type DiagnosticQuestionCategory,
  type DiagnosticQuestionPhase,
  type DiagnosticQuestionType,
  type UpdateDiagnosticQuestionInput,
  adminDemoData,
  adminQueryKeys,
  adminRepository,
  DEMO_DIAGNOSTIC_ID,
  DIAGNOSTIC_DEMO_SKILLS,
  parseDiagnosticImportJson,
} from '@/services/adminRepository';
import { useAppStore } from '@/store/appStore';
import { useAuthStore } from '@/store/authStore';
import {
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  SegmentedTabs,
  Skeleton,
  Switch,
  useToast,
} from '@/ui';
import { AdminDocumentsTab } from './AdminDocumentsTab';

type ContentTab = 'questions' | 'documents';
type PhaseFilter = 'ALL' | DiagnosticQuestionPhase;

const PAGE_SIZE = 20;

const CONTENT_TABS = [
  { value: 'questions', label: 'Вопросы диагностики' },
  { value: 'documents', label: 'Документы и согласия' },
] as const;

const QUESTION_TYPE_LABELS: Record<DiagnosticQuestionType, string> = {
  SINGLE: 'Один выбор',
  MULTI: 'Несколько вариантов',
  SCALE: 'Шкала оценки',
  CASE: 'Кейс',
  SCENARIO: 'Сценарий',
};

const CATEGORY_LABELS: Record<DiagnosticQuestionCategory, string> = {
  CORE: 'Базовый блок',
  CROSS: 'Междисциплинарный',
  SPECIALTY_DEEP: 'Профильный',
  SOFT_SKILL: 'Гибкие навыки',
};

const PHASE_OPTIONS: ReadonlyArray<{ value: DiagnosticQuestionPhase; label: string }> = [
  { value: 'CORE', label: 'Базовые (CORE)' },
  { value: 'CLARIFYING', label: 'Уточняющие (CLARIFYING)' },
];

const CLARIFYING_CATEGORY_OPTIONS: ReadonlyArray<{
  value: Exclude<DiagnosticQuestionCategory, 'CORE'>;
  label: string;
}> = [
  { value: 'SPECIALTY_DEEP', label: 'Профильный (SPECIALTY_DEEP)' },
  { value: 'CROSS', label: 'Междисциплинарный (CROSS)' },
  { value: 'SOFT_SKILL', label: 'Гибкие навыки (SOFT_SKILL)' },
];

const QUESTION_TYPE_OPTIONS: ReadonlyArray<{ value: DiagnosticQuestionType; label: string }> = [
  { value: 'SINGLE', label: 'Один вариант (SINGLE)' },
  { value: 'MULTI', label: 'Несколько вариантов (MULTI)' },
  { value: 'SCALE', label: 'Шкала оценки (SCALE)' },
  { value: 'CASE', label: 'Инженерный кейс (CASE)' },
  { value: 'SCENARIO', label: 'Ситуационный сценарий (SCENARIO)' },
];

interface OptionWeightDraft {
  key: string;
  skillId: string;
  weight: string;
}

interface OptionDraft {
  key: string;
  id?: string;
  label: string;
  description: string;
  weights: OptionWeightDraft[];
}

interface QuestionFormState {
  prompt: string;
  phase: DiagnosticQuestionPhase;
  category: DiagnosticQuestionCategory;
  type: DiagnosticQuestionType;
  orderIndex: string;
  track: string;
  primarySkillId: string;
  caseContext: string;
  scaleMin: string;
  scaleMax: string;
  scaleMinLabel: string;
  scaleMaxLabel: string;
  isPublished: boolean;
  options: OptionDraft[];
}

function createWeightDraft(index: number, skillId = '', weight = '5'): OptionWeightDraft {
  return {
    key: `wt-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    skillId,
    weight,
  };
}

function createOptionDraft(index: number, defaultSkillId = ''): OptionDraft {
  return {
    key: `opt-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    label: '',
    description: '',
    weights: [createWeightDraft(0, defaultSkillId, '5')],
  };
}

function buildCreateFormState(
  nextOrderIndex: number,
  skills: readonly AdminDiagnosticSkillRef[],
): QuestionFormState {
  const defaultSkill = skills[0];
  return {
    prompt: '',
    phase: 'CORE',
    category: 'CORE',
    type: 'SINGLE',
    orderIndex: String(nextOrderIndex),
    track: defaultSkill?.category ?? '',
    primarySkillId: defaultSkill?.id ?? '',
    caseContext: '',
    scaleMin: '1',
    scaleMax: '5',
    scaleMinLabel: 'Совсем не близко',
    scaleMaxLabel: 'Полностью подходит',
    isPublished: true,
    options: [
      createOptionDraft(0, defaultSkill?.id ?? ''),
      createOptionDraft(1, defaultSkill?.id ?? ''),
    ],
  };
}

function buildEditFormState(question: AdminDiagnosticQuestion): QuestionFormState {
  return {
    prompt: question.prompt,
    phase: question.phase,
    category: question.category,
    type: question.type,
    orderIndex: String(question.orderIndex),
    track: question.track,
    primarySkillId: question.primarySkillId ?? '',
    caseContext: question.caseContext ?? '',
    scaleMin: String(question.scaleMin ?? 1),
    scaleMax: String(question.scaleMax ?? 5),
    scaleMinLabel: question.scaleMinLabel ?? '',
    scaleMaxLabel: question.scaleMaxLabel ?? '',
    isPublished: question.isPublished,
    options:
      question.options.length > 0
        ? question.options.map((opt, idx) => ({
            key: opt.id ?? `existing-${idx}`,
            ...(opt.id ? { id: opt.id } : {}),
            label: opt.label,
            description: opt.description ?? '',
            weights:
              opt.weights.length > 0
                ? opt.weights.map((w, wIdx) => ({
                    key: `${opt.id ?? `existing-${idx}`}-w-${wIdx}-${w.skillId}`,
                    skillId: w.skillId,
                    weight: String(w.weight),
                  }))
                : [createWeightDraft(0, question.primarySkillId ?? '', '5')],
          }))
        : [],
  };
}

function extractErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.message.trim()) {
    return error.message;
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return fallback;
}

function summarizeOptionsAndWeights(
  question: AdminDiagnosticQuestion,
  skillCodeById: ReadonlyMap<string, string>,
): { primary: string; secondary: string } {
  if (question.type === 'SCALE') {
    const min = question.scaleMin ?? 1;
    const max = question.scaleMax ?? 5;
    const labels =
      question.scaleMinLabel && question.scaleMaxLabel
        ? `${question.scaleMinLabel} — ${question.scaleMaxLabel}`
        : 'Линейная шкала оценки';
    return {
      primary: `Шкала ${min}–${max}`,
      secondary: labels,
    };
  }

  const optionsCount = question.options.length;
  const allWeights = question.options.flatMap((opt) => opt.weights);
  if (optionsCount === 0) {
    return {
      primary: 'Нет вариантов',
      secondary: 'Веса не заданы',
    };
  }

  const previewChips = allWeights.slice(0, 2).map((item) => {
    const code = item.skillCode ?? skillCodeById.get(item.skillId) ?? 'SKILL';
    const sign = item.weight >= 0 ? '+' : '';
    return `${code} ${sign}${item.weight}`;
  });

  return {
    primary: `Вариантов: ${optionsCount} · Весов: ${allWeights.length}`,
    secondary: previewChips.length > 0 ? previewChips.join(', ') : 'Без весов компетенций',
  };
}

function buildExportPayload(
  diagnosticId: string | null,
  questions: readonly AdminDiagnosticQuestion[],
) {
  return {
    version: '1.0',
    exportedAt: new Date().toISOString(),
    ...(diagnosticId ? { diagnosticId } : {}),
    questions: questions.map((question) => ({
      orderIndex: question.orderIndex,
      category: question.category,
      phase: question.phase,
      type: question.type,
      prompt: question.prompt,
      track: question.track,
      caseContext: question.caseContext,
      scaleMin: question.scaleMin,
      scaleMax: question.scaleMax,
      scaleMinLabel: question.scaleMinLabel,
      scaleMaxLabel: question.scaleMaxLabel,
      primarySkillId: question.primarySkillId,
      isPublished: question.isPublished,
      options: question.options.map((option) => ({
        orderIndex: option.orderIndex,
        label: option.label,
        ...(option.description ? { description: option.description } : {}),
        ...(option.weights.length > 0
          ? {
              weights: option.weights.map((weight) => ({
                skillId: weight.skillId,
                weight: weight.weight,
              })),
            }
          : {}),
      })),
    })),
  };
}

function buildSampleImportJson(nextOrderIndex: number, defaultSkillId: string): string {
  const sample = {
    questions: [
      {
        orderIndex: nextOrderIndex,
        category: 'CORE',
        phase: 'CORE',
        type: 'SINGLE',
        prompt: 'Какую инженерную задачу ты бы выбрал для первого учебного проекта в ГУАП?',
        track: 'ИТ и разработка',
        primarySkillId: defaultSkillId,
        isPublished: true,
        options: [
          {
            orderIndex: 0,
            label: 'Разработать веб-сервис для расписания и навигации по кампусу',
            weights: [{ skillId: defaultSkillId, weight: 8 }],
          },
          {
            orderIndex: 1,
            label: 'Собрать стенд телеметрии и анализа сигналов с датчиков',
            weights: [{ skillId: defaultSkillId, weight: 5 }],
          },
        ],
      },
    ],
  };
  return JSON.stringify(sample, null, 2);
}

function QuestionsSkeleton() {
  return (
    <Card>
      <div aria-busy="true" className="admin-skeleton-stack">
        <Skeleton variant="line" />
        <Skeleton variant="block" />
        <Skeleton variant="block" />
      </div>
    </Card>
  );
}

export function AdminContentDiagnosticsPage() {
  const session = useAuthStore((state) => state.session);
  const isOffline = useAppStore((state) => state.isOffline);
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const trackSelectId = useId();
  const promptFieldId = useId();
  const phaseFieldId = useId();
  const categoryFieldId = useId();
  const typeFieldId = useId();
  const orderFieldId = useId();
  const skillFieldId = useId();
  const trackFieldId = useId();
  const caseContextFieldId = useId();
  const scaleMinFieldId = useId();
  const scaleMaxFieldId = useId();
  const scaleMinLabelFieldId = useId();
  const scaleMaxLabelFieldId = useId();
  const importTextareaId = useId();
  const importFileInputId = useId();

  const isDemo = session?.source === 'mock';
  const tabParam = searchParams.get('tab');
  const activeTab: ContentTab = tabParam === 'documents' ? 'documents' : 'questions';

  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>('ALL');
  const [trackFilter, setTrackFilter] = useState<string>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [editorMode, setEditorMode] = useState<'create' | 'edit' | null>(null);
  const [editingQuestion, setEditingQuestion] = useState<AdminDiagnosticQuestion | null>(null);
  const [formState, setFormState] = useState<QuestionFormState>(() =>
    buildCreateFormState(1, DIAGNOSTIC_DEMO_SKILLS),
  );
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<AdminDiagnosticQuestion | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (!trimmed) {
      setDebouncedSearch('');
      setPage(1);
      return;
    }
    const timer = window.setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const listQueryParams = useMemo(() => ({ limit: 200 }), []);

  const questionsQuery = useQuery({
    queryKey: adminQueryKeys.diagnosticQuestionsList(listQueryParams),
    queryFn: ({ signal }) =>
      isDemo
        ? Promise.resolve(adminDemoData.listDiagnosticQuestions(listQueryParams))
        : adminRepository.listDiagnosticQuestions(listQueryParams, signal),
    enabled: activeTab === 'questions',
    placeholderData: keepPreviousData,
    retry: false,
  });

  const data = questionsQuery.data;
  const allQuestions = useMemo(() => data?.items ?? [], [data?.items]);
  const availableSkills: readonly AdminDiagnosticSkillRef[] = useMemo(
    () => (data?.skills && data.skills.length > 0 ? data.skills : DIAGNOSTIC_DEMO_SKILLS),
    [data?.skills],
  );

  const skillCodeById = useMemo(() => {
    const map = new Map<string, string>();
    for (const skill of availableSkills) {
      map.set(skill.id, skill.code);
    }
    for (const question of allQuestions) {
      if (question.primarySkillId && question.primarySkillCode) {
        map.set(question.primarySkillId, question.primarySkillCode);
      }
      for (const option of question.options) {
        for (const weight of option.weights) {
          if (weight.skillCode) {
            map.set(weight.skillId, weight.skillCode);
          }
        }
      }
    }
    return map;
  }, [allQuestions, availableSkills]);

  const counts: AdminDiagnosticQuestionsCounts = useMemo(() => {
    if (data?.counts && allQuestions.length === data.counts.all) {
      return data.counts;
    }
    let core = 0;
    let clarifying = 0;
    let active = 0;
    for (const question of allQuestions) {
      if (question.phase === 'CORE') core += 1;
      else clarifying += 1;
      if (question.isPublished) active += 1;
    }
    return {
      all: allQuestions.length,
      core,
      clarifying,
      active,
    };
  }, [allQuestions, data?.counts]);

  const availableTracks = useMemo(() => {
    const set = new Set<string>(data?.tracks ?? []);
    for (const question of allQuestions) {
      if (question.track.trim()) set.add(question.track.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'ru'));
  }, [allQuestions, data?.tracks]);

  const filteredQuestions = useMemo(() => {
    const query = debouncedSearch.toLowerCase();
    return allQuestions
      .filter((question) => {
        if (phaseFilter !== 'ALL' && question.phase !== phaseFilter) return false;
        if (trackFilter !== 'ALL' && question.track !== trackFilter) return false;
        if (!query) return true;
        return (
          question.prompt.toLowerCase().includes(query) ||
          question.code.toLowerCase().includes(query) ||
          question.track.toLowerCase().includes(query) ||
          (question.caseContext?.toLowerCase().includes(query) ?? false) ||
          (question.primarySkillCode?.toLowerCase().includes(query) ?? false)
        );
      })
      .sort((a, b) => a.orderIndex - b.orderIndex);
  }, [allQuestions, debouncedSearch, phaseFilter, trackFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedQuestions = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [filteredQuestions, safePage]);

  const nextOrderIndex = useMemo(() => {
    if (allQuestions.length === 0) return 1;
    return allQuestions.reduce((max, item) => Math.max(max, item.orderIndex), 0) + 1;
  }, [allQuestions]);

  const activeDiagnosticId =
    data?.diagnosticId ?? allQuestions[0]?.diagnosticId ?? (isDemo ? DEMO_DIAGNOSTIC_ID : null);

  function updateCachedQuestionsList(
    updater: (current: AdminDiagnosticQuestionsList) => AdminDiagnosticQuestionsList,
  ) {
    queryClient.setQueryData<AdminDiagnosticQuestionsList>(
      adminQueryKeys.diagnosticQuestionsList(listQueryParams),
      (old) => (old ? updater(old) : old),
    );
    void queryClient.invalidateQueries({ queryKey: adminQueryKeys.diagnosticQuestions });
    void queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard });
  }

  function recomputeListMetadata(
    base: AdminDiagnosticQuestionsList,
    nextItems: AdminDiagnosticQuestion[],
  ): AdminDiagnosticQuestionsList {
    let core = 0;
    let clarifying = 0;
    let active = 0;
    const trackSet = new Set<string>();
    for (const item of nextItems) {
      if (item.phase === 'CORE') core += 1;
      else clarifying += 1;
      if (item.isPublished) active += 1;
      if (item.track.trim()) trackSet.add(item.track.trim());
    }
    return {
      ...base,
      items: nextItems,
      total: nextItems.length,
      counts: {
        all: nextItems.length,
        core,
        clarifying,
        active,
      },
      tracks: Array.from(trackSet).sort((a, b) => a.localeCompare(b, 'ru')),
    };
  }

  const createMutation = useMutation({
    mutationFn: (dto: CreateDiagnosticQuestionInput) =>
      adminRepository.createDiagnosticQuestion(dto, isDemo),
    onSuccess: (created) => {
      updateCachedQuestionsList((old) =>
        recomputeListMetadata(
          old,
          [...old.items, created].sort((a, b) => a.orderIndex - b.orderIndex),
        ),
      );
      setEditorMode(null);
      setEditingQuestion(null);
      setFormError(null);
      showToast({ tone: 'success', message: `Вопрос ${created.code} добавлен в банк` });
    },
    onError: (error) => {
      const message = extractErrorMessage(
        error,
        'Не удалось создать вопрос диагностики. Попробуйте ещё раз',
      );
      setFormError(message);
      showToast({ tone: 'error', message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateDiagnosticQuestionInput }) =>
      adminRepository.updateDiagnosticQuestion(id, dto, isDemo),
    onSuccess: (updated) => {
      updateCachedQuestionsList((old) =>
        recomputeListMetadata(
          old,
          old.items
            .map((item) => (item.id === updated.id ? updated : item))
            .sort((a, b) => a.orderIndex - b.orderIndex),
        ),
      );
      setEditorMode(null);
      setEditingQuestion(null);
      setFormError(null);
      showToast({ tone: 'success', message: `Вопрос ${updated.code} обновлён` });
    },
    onError: (error) => {
      const message = extractErrorMessage(
        error,
        'Не удалось сохранить изменения вопроса. Попробуйте ещё раз',
      );
      setFormError(message);
      showToast({ tone: 'error', message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (question: AdminDiagnosticQuestion) =>
      adminRepository.deleteDiagnosticQuestion(question.id, isDemo),
    onSuccess: (_result, deletedQuestion) => {
      updateCachedQuestionsList((old) =>
        recomputeListMetadata(
          old,
          old.items.filter((item) => item.id !== deletedQuestion.id),
        ),
      );
      setDeleteTarget(null);
      showToast({ tone: 'success', message: `Вопрос ${deletedQuestion.code} удалён` });
    },
    onError: (error) => {
      showToast({
        tone: 'error',
        message: extractErrorMessage(error, 'Не удалось удалить вопрос. Попробуйте ещё раз'),
      });
    },
  });

  const importMutation = useMutation({
    mutationFn: (payload: {
      diagnosticId?: string;
      questions: Array<Omit<CreateDiagnosticQuestionInput, 'diagnosticId'>>;
    }) => adminRepository.importDiagnosticQuestions(payload, isDemo),
    onSuccess: (result: AdminDiagnosticImportResult) => {
      if (result.items && result.items.length > 0) {
        updateCachedQuestionsList((old) => {
          const byId = new Map<string, AdminDiagnosticQuestion>();
          for (const item of old.items) byId.set(item.id, item);
          for (const imported of result.items ?? []) byId.set(imported.id, imported);
          return recomputeListMetadata(
            old,
            Array.from(byId.values()).sort((a, b) => a.orderIndex - b.orderIndex),
          );
        });
      } else {
        void queryClient.invalidateQueries({ queryKey: adminQueryKeys.diagnosticQuestions });
        void queryClient.invalidateQueries({ queryKey: adminQueryKeys.dashboard });
      }
      setImportOpen(false);
      setImportText('');
      setImportFileName(null);
      setImportErrors([]);
      const updatedSuffix = result.updatedCount > 0 ? `, обновлено: ${result.updatedCount}` : '';
      showToast({
        tone: 'success',
        message: `Импорт завершён · добавлено вопросов: ${result.importedCount}${updatedSuffix}`,
      });
    },
    onError: (error) => {
      const message = extractErrorMessage(
        error,
        'Сервер отклонил импорт JSON. Проверьте формат данных',
      );
      setImportErrors([message]);
      showToast({ tone: 'error', message });
    },
  });

  function handleTabChange(nextTab: string) {
    const normalized: ContentTab = nextTab === 'documents' ? 'documents' : 'questions';
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', normalized);
    setSearchParams(nextParams, { replace: true });
  }

  function openCreateModal() {
    setFormError(null);
    setEditingQuestion(null);
    setFormState(buildCreateFormState(nextOrderIndex, availableSkills));
    setEditorMode('create');
  }

  function openEditModal(question: AdminDiagnosticQuestion) {
    setFormError(null);
    setEditingQuestion(question);
    setFormState(buildEditFormState(question));
    setEditorMode('edit');
  }

  function closeEditorModal() {
    if (createMutation.isPending || updateMutation.isPending) return;
    setEditorMode(null);
    setEditingQuestion(null);
    setFormError(null);
  }

  function openImportModal() {
    setImportErrors([]);
    setImportOpen(true);
  }

  function closeImportModal() {
    if (importMutation.isPending) return;
    setImportOpen(false);
    setImportErrors([]);
  }

  function handleExportJson() {
    if (allQuestions.length === 0) {
      showToast({ tone: 'info', message: 'Банк вопросов пуст — экспортировать нечего' });
      return;
    }

    const exportList =
      phaseFilter === 'ALL' && trackFilter === 'ALL' && !debouncedSearch
        ? allQuestions
        : filteredQuestions;

    const payload = buildExportPayload(activeDiagnosticId, exportList);
    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    anchor.href = objectUrl;
    anchor.download = `diagnostic-questions-${dateStamp}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(objectUrl);

    showToast({
      tone: 'success',
      message: `Экспортировано вопросов в JSON: ${exportList.length}`,
    });
  }

  function handleImportFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    setImportErrors([]);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImportText(reader.result);
      }
    };
    reader.onerror = () => {
      setImportErrors(['Не удалось прочитать выбранный файл. Попробуйте вставить JSON вручную.']);
    };
    reader.readAsText(file);
    event.currentTarget.value = '';
  }

  function handleImportSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (importMutation.isPending) return;

    const parsed = parseDiagnosticImportJson(importText);
    if (!parsed.success) {
      setImportErrors(parsed.errors);
      return;
    }

    setImportErrors([]);
    importMutation.mutate({
      diagnosticId: parsed.diagnosticId ?? activeDiagnosticId ?? undefined,
      questions: parsed.questions,
    });
  }

  function handleQuestionFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (createMutation.isPending || updateMutation.isPending) return;

    const trimmedPrompt = formState.prompt.trim();
    if (trimmedPrompt.length < 3) {
      setFormError('Формулировка вопроса должна содержать минимум 3 символа.');
      return;
    }

    const parsedOrder = Number.parseInt(formState.orderIndex, 10);
    if (!Number.isFinite(parsedOrder) || parsedOrder < 0) {
      setFormError('Порядковый номер должен быть целым числом не меньше 0.');
      return;
    }

    const category: DiagnosticQuestionCategory =
      formState.phase === 'CORE'
        ? 'CORE'
        : formState.category === 'CORE'
          ? 'SPECIALTY_DEEP'
          : formState.category;

    let scaleMin: number | null = null;
    let scaleMax: number | null = null;
    let scaleMinLabel: string | null = null;
    let scaleMaxLabel: string | null = null;
    let options: DiagnosticOptionInput[] | undefined;

    if (formState.type === 'SCALE') {
      const minVal = Number.parseInt(formState.scaleMin, 10);
      const maxVal = Number.parseInt(formState.scaleMax, 10);
      if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || minVal >= maxVal) {
        setFormError('Минимальное значение шкалы должно быть меньше максимального.');
        return;
      }
      scaleMin = minVal;
      scaleMax = maxVal;
      scaleMinLabel = formState.scaleMinLabel.trim() || null;
      scaleMaxLabel = formState.scaleMaxLabel.trim() || null;
      options = [];
    } else {
      const cleanedOptions: DiagnosticOptionInput[] = [];
      for (const [idx, draft] of formState.options.entries()) {
        const label = draft.label.trim();
        if (!label) continue;
        const resolvedWeights: Array<{ skillId: string; weight: number }> = [];
        for (const weightDraft of draft.weights) {
          if (!weightDraft.skillId) continue;
          const parsedWeight = Number(weightDraft.weight);
          if (!Number.isFinite(parsedWeight) || parsedWeight < -100 || parsedWeight > 100) {
            setFormError(`Вес варианта №${idx + 1} должен быть числом от -100 до 100.`);
            return;
          }
          resolvedWeights.push({
            skillId: weightDraft.skillId,
            weight: parsedWeight,
          });
        }
        cleanedOptions.push({
          ...(draft.id ? { id: draft.id } : {}),
          orderIndex: cleanedOptions.length,
          label,
          ...(draft.description.trim() ? { description: draft.description.trim() } : {}),
          weights: resolvedWeights,
        });
      }
      options = cleanedOptions;
    }

    setFormError(null);
    const payloadBase = {
      orderIndex: parsedOrder,
      category,
      phase: formState.phase,
      type: formState.type,
      prompt: trimmedPrompt,
      track: formState.track.trim() || undefined,
      caseContext: formState.caseContext.trim() || null,
      scaleMin,
      scaleMax,
      scaleMinLabel,
      scaleMaxLabel,
      primarySkillId: formState.primarySkillId || null,
      isPublished: formState.isPublished,
      isActive: formState.isPublished,
      options,
    };

    if (editorMode === 'edit' && editingQuestion) {
      updateMutation.mutate({ id: editingQuestion.id, dto: payloadBase });
      return;
    }

    createMutation.mutate({
      ...payloadBase,
      diagnosticId: activeDiagnosticId ?? undefined,
    });
  }

  function handleResetFilters() {
    setPhaseFilter('ALL');
    setTrackFilter('ALL');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  }

  const hasActiveFilters =
    phaseFilter !== 'ALL' || trackFilter !== 'ALL' || Boolean(searchInput.trim());

  const phaseFilterOptions: ReadonlyArray<{
    value: PhaseFilter;
    label: string;
    count: number;
  }> = [
    { value: 'ALL', label: 'Все', count: counts.all },
    { value: 'CORE', label: 'Базовые (CORE)', count: counts.core },
    { value: 'CLARIFYING', label: 'Уточняющие (CLARIFYING)', count: counts.clarifying },
  ];

  const isEditorBusy = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="admin-page">
      <header className="admin-page-header">
        <div className="admin-page-header-copy">
          <span className="admin-masthead-kicker">Контент и методика · Пульт оператора</span>
          <h1>Контент и документы</h1>
        </div>

        {activeTab === 'questions' && (
          <div className="admin-page-header-meta">
            {data && (
              <span className="admin-updated-at">
                Показано {filteredQuestions.length} из {counts.all} · Активно {counts.active}
              </span>
            )}
            <Button
              variant="secondary"
              disabled={questionsQuery.isFetching}
              onClick={() => void questionsQuery.refetch()}
            >
              <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{questionsQuery.isFetching ? 'Обновление…' : 'Обновить'}</span>
            </Button>
          </div>
        )}
      </header>

      {isOffline && (
        <div className="admin-offline-banner" role="status">
          <WifiOff size={16} strokeWidth={1.65} aria-hidden="true" />
          <span>
            {activeTab === 'documents'
              ? 'Нет подключения к сети. Показаны последние загруженные документы платформы'
              : 'Нет подключения к сети. Показаны последние загруженные вопросы диагностики'}
          </span>
        </div>
      )}

      <div className="admin-tabs-wrap">
        <SegmentedTabs
          label="Раздел контента и документов"
          tabs={CONTENT_TABS}
          value={activeTab}
          onChange={handleTabChange}
        />
      </div>

      {activeTab === 'documents' ? (
        <AdminDocumentsTab />
      ) : (
        <section className="admin-orgs-section" aria-label="Банк вопросов диагностики">
          <div className="admin-content-controls">
            <div className="admin-toolbar">
              <div
                className="admin-status-filters"
                role="group"
                aria-label="Фильтр вопросов по фазе диагностики"
              >
                {phaseFilterOptions.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    className="admin-status-filter-btn"
                    aria-pressed={phaseFilter === option.value}
                    onClick={() => {
                      setPhaseFilter(option.value);
                      setPage(1);
                    }}
                  >
                    <span>{option.label}</span>
                    <span className="admin-status-filter-count">{option.count}</span>
                  </button>
                ))}
              </div>

              <div className="admin-content-actions">
                <Button variant="secondary" onClick={handleExportJson}>
                  <Download size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Экспорт JSON</span>
                </Button>
                <Button variant="secondary" onClick={openImportModal}>
                  <Upload size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Импорт JSON</span>
                </Button>
                <Button variant="primary" onClick={openCreateModal}>
                  <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
                  <span>Добавить вопрос</span>
                </Button>
              </div>
            </div>

            <div className="admin-toolbar">
              <div className="admin-search-box">
                <Search
                  className="admin-search-icon"
                  size={16}
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  className="admin-search-input"
                  aria-label="Поиск вопросов диагностики"
                  placeholder="Поиск по формулировке, коду или направлению…"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.currentTarget.value)}
                />
                {searchInput && (
                  <button
                    type="button"
                    className="admin-search-clear"
                    aria-label="Очистить поиск вопросов"
                    onClick={() => {
                      setSearchInput('');
                      setDebouncedSearch('');
                      setPage(1);
                    }}
                  >
                    <X size={15} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="admin-select-group">
                <label className="admin-select-label" htmlFor={trackSelectId}>
                  <SlidersHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Направление</span>
                </label>
                <select
                  id={trackSelectId}
                  className="admin-select"
                  aria-label="Фильтр по направлению"
                  value={trackFilter}
                  onChange={(event) => {
                    setTrackFilter(event.currentTarget.value);
                    setPage(1);
                  }}
                >
                  <option value="ALL">Все направления</option>
                  {availableTracks.map((track) => (
                    <option key={track} value={track}>
                      {track}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {questionsQuery.isPending ? (
            <QuestionsSkeleton />
          ) : questionsQuery.isError ? (
            <Card>
              <ErrorState
                title="Не удалось загрузить банк вопросов диагностики"
                description="Проверьте подключение к серверу и повторите попытку"
                onRetry={() => void questionsQuery.refetch()}
              />
            </Card>
          ) : filteredQuestions.length === 0 ? (
            <Card>
              <EmptyState
                title="Вопросы не найдены"
                description={
                  hasActiveFilters
                    ? 'По выбранной фазе, направлению или поисковому запросу нет подходящих вопросов.'
                    : 'В банке диагностики пока нет вопросов. Добавьте первый вопрос или импортируйте JSON.'
                }
                action={
                  hasActiveFilters ? (
                    <Button variant="secondary" onClick={handleResetFilters}>
                      Сбросить фильтры
                    </Button>
                  ) : (
                    <Button variant="primary" onClick={openCreateModal}>
                      Добавить вопрос
                    </Button>
                  )
                }
              />
            </Card>
          ) : (
            <>
              <div className="admin-orgs-table-surface">
                <table
                  className="admin-orgs-table admin-questions-table"
                  aria-label="Список вопросов адаптивной диагностики"
                >
                  <thead>
                    <tr>
                      <th scope="col">Код</th>
                      <th scope="col">Формулировка и тип</th>
                      <th scope="col">Фаза</th>
                      <th scope="col">Направление</th>
                      <th scope="col">Варианты и веса</th>
                      <th scope="col">Статус</th>
                      <th scope="col" className="admin-col-actions">
                        Действия
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedQuestions.map((question) => {
                      const weightsSummary = summarizeOptionsAndWeights(question, skillCodeById);
                      return (
                        <tr key={question.id} className="admin-orgs-row admin-question-row">
                          <td data-label="Код" className="admin-question-code-cell">
                            <div className="admin-org-codes">
                              <strong className="admin-mono">{question.code}</strong>
                              <span className="admin-mono admin-muted">№{question.orderIndex}</span>
                            </div>
                          </td>
                          <td className="admin-org-cell-primary admin-question-prompt-cell">
                            <div className="admin-question-identity">
                              <strong className="admin-question-prompt">{question.prompt}</strong>
                              {question.caseContext && (
                                <span className="admin-question-context">
                                  {question.caseContext}
                                </span>
                              )}
                              <span className="admin-question-type-tag">
                                {QUESTION_TYPE_LABELS[question.type]}
                              </span>
                            </div>
                          </td>
                          <td data-label="Фаза">
                            <div className="admin-user-role-cell">
                              <span
                                className="admin-role-pill"
                                data-tone={question.phase === 'CORE' ? 'brand' : 'warning'}
                              >
                                {question.phase === 'CORE' ? 'CORE' : 'CLARIFYING'}
                              </span>
                              <span className="admin-user-org-sub">
                                {CATEGORY_LABELS[question.category]}
                              </span>
                            </div>
                          </td>
                          <td data-label="Направление">
                            <div className="admin-org-contact">
                              <span>{question.track}</span>
                              {question.primarySkillCode && (
                                <span className="admin-mono admin-muted">
                                  {question.primarySkillCode}
                                </span>
                              )}
                            </div>
                          </td>
                          <td data-label="Варианты и веса">
                            <div className="admin-org-stats">
                              <span>{weightsSummary.primary}</span>
                              <span className="admin-muted">{weightsSummary.secondary}</span>
                            </div>
                          </td>
                          <td data-label="Статус">
                            <span
                              className="admin-status-inline"
                              data-tone={question.isPublished ? 'success' : 'neutral'}
                            >
                              <span className="admin-status-dot" aria-hidden="true" />
                              <span>{question.isPublished ? 'Активен' : 'Скрыт'}</span>
                            </span>
                          </td>
                          <td className="admin-org-cell-actions">
                            <div className="admin-org-actions">
                              <Button
                                variant="secondary"
                                className="admin-org-action-btn"
                                aria-label={`Редактировать вопрос ${question.code}`}
                                onClick={() => openEditModal(question)}
                              >
                                <Pencil size={14} strokeWidth={1.75} aria-hidden="true" />
                                <span>Изменить</span>
                              </Button>
                              <Button
                                variant="secondary"
                                className="admin-org-action-btn admin-org-action-reject"
                                aria-label={`Удалить вопрос ${question.code}`}
                                onClick={() => setDeleteTarget(question)}
                              >
                                <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
                                <span>Удалить</span>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <nav
                  className="admin-pagination-bar"
                  aria-label="Навигация по страницам банка вопросов"
                >
                  <span className="admin-pagination-summary">
                    Показано {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filteredQuestions.length)} из{' '}
                    {filteredQuestions.length}
                  </span>
                  <div className="admin-pagination-controls">
                    <Button
                      variant="secondary"
                      className="admin-pagination-btn"
                      disabled={safePage <= 1}
                      onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    >
                      Назад
                    </Button>
                    <span className="admin-pagination-page">
                      Стр. {safePage} из {totalPages}
                    </span>
                    <Button
                      variant="secondary"
                      className="admin-pagination-btn"
                      disabled={safePage >= totalPages}
                      onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                    >
                      Вперёд
                    </Button>
                  </div>
                </nav>
              )}
            </>
          )}
        </section>
      )}

      <Modal
        open={editorMode !== null}
        onClose={closeEditorModal}
        title={
          editorMode === 'edit' && editingQuestion
            ? `Редактирование вопроса ${editingQuestion.code}`
            : 'Новый вопрос диагностики'
        }
      >
        <form className="admin-modal-form" onSubmit={handleQuestionFormSubmit} noValidate>
          {formError && (
            <div className="admin-drawer-alert" role="alert">
              <AlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
              <div>
                <strong>Проверьте заполнение формы</strong>
                <p>{formError}</p>
              </div>
            </div>
          )}

          <div className="admin-modal-field">
            <div className="admin-modal-label-row">
              <label className="admin-modal-label" htmlFor={promptFieldId}>
                Формулировка вопроса
              </label>
              <span className="admin-modal-required-hint">Обязательно</span>
            </div>
            <textarea
              id={promptFieldId}
              className="admin-modal-textarea"
              placeholder="Введите текст вопроса, который увидит школьник во время диагностики…"
              value={formState.prompt}
              aria-invalid={Boolean(formError && formState.prompt.trim().length < 3)}
              disabled={isEditorBusy}
              onChange={(event) => {
                const nextValue = event.currentTarget.value;
                setFormState((prev) => ({ ...prev, prompt: nextValue }));
                if (formError) setFormError(null);
              }}
            />
          </div>

          <div className="admin-form-grid-2">
            <div className="admin-modal-field">
              <label className="admin-modal-label" htmlFor={phaseFieldId}>
                Фаза диагностики
              </label>
              <select
                id={phaseFieldId}
                className="admin-select admin-select-full"
                value={formState.phase}
                disabled={isEditorBusy}
                onChange={(event) => {
                  const nextPhase = event.currentTarget.value as DiagnosticQuestionPhase;
                  setFormState((prev) => ({
                    ...prev,
                    phase: nextPhase,
                    category:
                      nextPhase === 'CORE'
                        ? 'CORE'
                        : prev.category === 'CORE'
                          ? 'SPECIALTY_DEEP'
                          : prev.category,
                  }));
                }}
              >
                {PHASE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-modal-field">
              <label className="admin-modal-label" htmlFor={typeFieldId}>
                Тип вопроса / шкала
              </label>
              <select
                id={typeFieldId}
                className="admin-select admin-select-full"
                value={formState.type}
                disabled={isEditorBusy}
                onChange={(event) => {
                  const nextType = event.currentTarget.value as DiagnosticQuestionType;
                  setFormState((prev) => ({
                    ...prev,
                    type: nextType,
                    options:
                      nextType !== 'SCALE' && prev.options.length === 0
                        ? [createOptionDraft(0, prev.primarySkillId)]
                        : prev.options,
                  }));
                }}
              >
                {QUESTION_TYPE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="admin-form-grid-2">
            {formState.phase === 'CLARIFYING' && (
              <div className="admin-modal-field">
                <label className="admin-modal-label" htmlFor={categoryFieldId}>
                  Подблок уточнения
                </label>
                <select
                  id={categoryFieldId}
                  className="admin-select admin-select-full"
                  value={formState.category === 'CORE' ? 'SPECIALTY_DEEP' : formState.category}
                  disabled={isEditorBusy}
                  onChange={(event) => {
                    const nextCategory = event.currentTarget.value as DiagnosticQuestionCategory;
                    setFormState((prev) => ({ ...prev, category: nextCategory }));
                  }}
                >
                  {CLARIFYING_CATEGORY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="admin-modal-field">
              <label className="admin-modal-label" htmlFor={orderFieldId}>
                Порядковый номер
              </label>
              <input
                id={orderFieldId}
                type="number"
                min={0}
                className="admin-text-input"
                value={formState.orderIndex}
                disabled={isEditorBusy}
                onChange={(event) => {
                  const nextValue = event.currentTarget.value;
                  setFormState((prev) => ({ ...prev, orderIndex: nextValue }));
                }}
              />
            </div>
          </div>

          <div className="admin-form-grid-2">
            <div className="admin-modal-field">
              <label className="admin-modal-label" htmlFor={skillFieldId}>
                Основная компетенция
              </label>
              <select
                id={skillFieldId}
                className="admin-select admin-select-full"
                value={formState.primarySkillId}
                disabled={isEditorBusy}
                onChange={(event) => {
                  const nextSkillId = event.currentTarget.value;
                  const selectedSkill = availableSkills.find((item) => item.id === nextSkillId);
                  setFormState((prev) => ({
                    ...prev,
                    primarySkillId: nextSkillId,
                    track: selectedSkill ? selectedSkill.category : prev.track,
                  }));
                }}
              >
                <option value="">Не привязана</option>
                {availableSkills.map((skill) => (
                  <option key={skill.id} value={skill.id}>
                    {skill.code} · {skill.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="admin-modal-field">
              <label className="admin-modal-label" htmlFor={trackFieldId}>
                Направление (трек)
              </label>
              <input
                id={trackFieldId}
                type="text"
                className="admin-text-input"
                placeholder="Например: ИТ и разработка"
                value={formState.track}
                disabled={isEditorBusy}
                onChange={(event) => {
                  const nextValue = event.currentTarget.value;
                  setFormState((prev) => ({ ...prev, track: nextValue }));
                }}
              />
            </div>
          </div>

          <div className="admin-modal-field">
            <label className="admin-modal-label" htmlFor={caseContextFieldId}>
              Контекст кейса (необязательно)
            </label>
            <textarea
              id={caseContextFieldId}
              className="admin-modal-textarea admin-modal-textarea-sm"
              placeholder="Дополнительное описание ситуации для кейсов и сценариев…"
              value={formState.caseContext}
              disabled={isEditorBusy}
              onChange={(event) => {
                const nextValue = event.currentTarget.value;
                setFormState((prev) => ({ ...prev, caseContext: nextValue }));
              }}
            />
          </div>

          {formState.type === 'SCALE' ? (
            <div className="admin-options-box">
              <div className="admin-options-box-head">
                <strong>Настройки шкалы оценки</strong>
              </div>
              <div className="admin-form-grid-2">
                <div className="admin-modal-field">
                  <label className="admin-modal-label" htmlFor={scaleMinFieldId}>
                    Минимум
                  </label>
                  <input
                    id={scaleMinFieldId}
                    type="number"
                    className="admin-text-input"
                    value={formState.scaleMin}
                    disabled={isEditorBusy}
                    onChange={(event) => {
                      const nextValue = event.currentTarget.value;
                      setFormState((prev) => ({ ...prev, scaleMin: nextValue }));
                    }}
                  />
                </div>
                <div className="admin-modal-field">
                  <label className="admin-modal-label" htmlFor={scaleMaxFieldId}>
                    Максимум
                  </label>
                  <input
                    id={scaleMaxFieldId}
                    type="number"
                    className="admin-text-input"
                    value={formState.scaleMax}
                    disabled={isEditorBusy}
                    onChange={(event) => {
                      const nextValue = event.currentTarget.value;
                      setFormState((prev) => ({ ...prev, scaleMax: nextValue }));
                    }}
                  />
                </div>
                <div className="admin-modal-field">
                  <label className="admin-modal-label" htmlFor={scaleMinLabelFieldId}>
                    Подпись минимума
                  </label>
                  <input
                    id={scaleMinLabelFieldId}
                    type="text"
                    className="admin-text-input"
                    value={formState.scaleMinLabel}
                    disabled={isEditorBusy}
                    onChange={(event) => {
                      const nextValue = event.currentTarget.value;
                      setFormState((prev) => ({ ...prev, scaleMinLabel: nextValue }));
                    }}
                  />
                </div>
                <div className="admin-modal-field">
                  <label className="admin-modal-label" htmlFor={scaleMaxLabelFieldId}>
                    Подпись максимума
                  </label>
                  <input
                    id={scaleMaxLabelFieldId}
                    type="text"
                    className="admin-text-input"
                    value={formState.scaleMaxLabel}
                    disabled={isEditorBusy}
                    onChange={(event) => {
                      const nextValue = event.currentTarget.value;
                      setFormState((prev) => ({ ...prev, scaleMaxLabel: nextValue }));
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="admin-options-box">
              <div className="admin-options-box-head">
                <strong>Варианты ответов и веса компетенций</strong>
                <Button
                  variant="secondary"
                  className="admin-org-action-btn"
                  disabled={isEditorBusy}
                  onClick={() =>
                    setFormState((prev) => ({
                      ...prev,
                      options: [
                        ...prev.options,
                        createOptionDraft(prev.options.length, prev.primarySkillId),
                      ],
                    }))
                  }
                >
                  <Plus size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Вариант</span>
                </Button>
              </div>

              {formState.options.length === 0 ? (
                <p className="admin-modal-field-hint">
                  Варианты ответов пока не добавлены. Нажмите «Вариант», чтобы задать ответы и их
                  веса.
                </p>
              ) : (
                <div className="admin-options-list">
                  {formState.options.map((option, index) => (
                    <div key={option.key} className="admin-option-editor-row">
                      <input
                        type="text"
                        className="admin-text-input"
                        aria-label={`Текст варианта ${index + 1}`}
                        placeholder={`Вариант ответа №${index + 1}`}
                        value={option.label}
                        disabled={isEditorBusy}
                        onChange={(event) => {
                          const nextLabel = event.currentTarget.value;
                          setFormState((prev) => ({
                            ...prev,
                            options: prev.options.map((item) =>
                              item.key === option.key ? { ...item, label: nextLabel } : item,
                            ),
                          }));
                        }}
                      />
                      <div className="admin-option-weights-stack">
                        {option.weights.map((weightRow, wIdx) => (
                          <div key={weightRow.key} className="admin-option-weight-controls">
                            <select
                              className="admin-select"
                              aria-label={
                                wIdx === 0
                                  ? `Компетенция варианта ${index + 1}`
                                  : `Компетенция ${wIdx + 1} варианта ${index + 1}`
                              }
                              value={weightRow.skillId}
                              disabled={isEditorBusy}
                              onChange={(event) => {
                                const nextSkillId = event.currentTarget.value;
                                setFormState((prev) => ({
                                  ...prev,
                                  options: prev.options.map((item) =>
                                    item.key === option.key
                                      ? {
                                          ...item,
                                          weights: item.weights.map((w) =>
                                            w.key === weightRow.key
                                              ? { ...w, skillId: nextSkillId }
                                              : w,
                                          ),
                                        }
                                      : item,
                                  ),
                                }));
                              }}
                            >
                              <option value="">Без веса</option>
                              {availableSkills.map((skill) => (
                                <option key={skill.id} value={skill.id}>
                                  {skill.code}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              className="admin-text-input admin-weight-input"
                              aria-label={
                                wIdx === 0
                                  ? `Вес варианта ${index + 1}`
                                  : `Вес ${wIdx + 1} варианта ${index + 1}`
                              }
                              min={-100}
                              max={100}
                              step="0.5"
                              value={weightRow.weight}
                              disabled={isEditorBusy || !weightRow.skillId}
                              onChange={(event) => {
                                const nextWeight = event.currentTarget.value;
                                setFormState((prev) => ({
                                  ...prev,
                                  options: prev.options.map((item) =>
                                    item.key === option.key
                                      ? {
                                          ...item,
                                          weights: item.weights.map((w) =>
                                            w.key === weightRow.key
                                              ? { ...w, weight: nextWeight }
                                              : w,
                                          ),
                                        }
                                      : item,
                                  ),
                                }));
                              }}
                            />
                            {wIdx === 0 ? (
                              <Button
                                variant="quiet"
                                iconOnly
                                aria-label={`Удалить вариант ${index + 1}`}
                                disabled={isEditorBusy}
                                onClick={() =>
                                  setFormState((prev) => ({
                                    ...prev,
                                    options: prev.options.filter((item) => item.key !== option.key),
                                  }))
                                }
                              >
                                <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                              </Button>
                            ) : (
                              <Button
                                variant="quiet"
                                iconOnly
                                aria-label={`Удалить вес ${wIdx + 1} варианта ${index + 1}`}
                                disabled={isEditorBusy}
                                onClick={() =>
                                  setFormState((prev) => ({
                                    ...prev,
                                    options: prev.options.map((item) =>
                                      item.key === option.key
                                        ? {
                                            ...item,
                                            weights: item.weights.filter(
                                              (w) => w.key !== weightRow.key,
                                            ),
                                          }
                                        : item,
                                    ),
                                  }))
                                }
                              >
                                <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                        ))}
                        <Button
                          variant="quiet"
                          className="admin-org-action-btn"
                          disabled={isEditorBusy}
                          onClick={() =>
                            setFormState((prev) => ({
                              ...prev,
                              options: prev.options.map((item) =>
                                item.key === option.key
                                  ? {
                                      ...item,
                                      weights: [
                                        ...item.weights,
                                        createWeightDraft(item.weights.length, '', '5'),
                                      ],
                                    }
                                  : item,
                              ),
                            }))
                          }
                        >
                          <Plus size={13} strokeWidth={1.75} aria-hidden="true" />
                          <span>Вес</span>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="admin-modal-switch-surface">
            <Switch
              label="Активен в диагностике"
              description={
                formState.isPublished
                  ? 'Вопрос отображается школьникам и участвует в расчёте профиля'
                  : 'Вопрос скрыт из опросника и сохранён как черновик'
              }
              checked={formState.isPublished}
              disabled={isEditorBusy}
              onChange={(checked) => setFormState((prev) => ({ ...prev, isPublished: checked }))}
            />
          </div>

          <div className="admin-modal-actions">
            <Button variant="secondary" disabled={isEditorBusy} onClick={closeEditorModal}>
              Отмена
            </Button>
            <Button type="submit" variant="primary" disabled={isEditorBusy}>
              <CheckCircle2 size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>
                {isEditorBusy
                  ? 'Сохранение…'
                  : editorMode === 'edit'
                    ? 'Сохранить изменения'
                    : 'Создать вопрос'}
              </span>
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => {
          if (!deleteMutation.isPending) setDeleteTarget(null);
        }}
        title="Удалить вопрос диагностики"
      >
        {deleteTarget && (
          <div className="admin-modal-form">
            <div className="admin-modal-org-summary">
              <strong>
                {deleteTarget.code} · {deleteTarget.phase}
              </strong>
              <span>{deleteTarget.prompt}</span>
            </div>

            <p className="admin-modal-hint">
              Вопрос будет удалён из банка диагностики, а действие зафиксировано в журнале аудита.
              Если нужно временно убрать вопрос из выдачи, переведите его в статус «Скрыт».
            </p>

            <div className="admin-modal-actions">
              <Button
                variant="secondary"
                disabled={deleteMutation.isPending}
                onClick={() => setDeleteTarget(null)}
              >
                Отмена
              </Button>
              <Button
                variant="danger"
                disabled={deleteMutation.isPending}
                onClick={() => deleteMutation.mutate(deleteTarget)}
              >
                {deleteMutation.isPending ? 'Удаление…' : 'Удалить вопрос'}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={importOpen}
        onClose={closeImportModal}
        title="Импорт вопросов диагностики (JSON)"
      >
        <form className="admin-modal-form" onSubmit={handleImportSubmit} noValidate>
          <p className="admin-modal-hint">
            Загрузите JSON-файл или вставьте структуру{' '}
            <code className="admin-mono">{'{ "questions": [...] }'}</code> либо массив вопросов.
            Перед отправкой структура проверяется локальной валидацией.
          </p>

          <div className="admin-import-file-bar">
            <label htmlFor={importFileInputId} className="admin-import-file-trigger">
              <FileJson size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>{importFileName ? `Файл: ${importFileName}` : 'Выбрать JSON-файл'}</span>
            </label>
            <input
              id={importFileInputId}
              type="file"
              accept=".json,application/json"
              className="ui-visually-hidden"
              disabled={importMutation.isPending}
              onChange={handleImportFileChange}
            />
            <Button
              variant="secondary"
              className="admin-org-action-btn"
              disabled={importMutation.isPending}
              onClick={() => {
                const defaultSkillId = availableSkills[0]?.id ?? DIAGNOSTIC_DEMO_SKILLS[0]!.id;
                setImportText(buildSampleImportJson(nextOrderIndex, defaultSkillId));
                setImportErrors([]);
                setImportFileName(null);
              }}
            >
              Заполнить пример
            </Button>
          </div>

          <div className="admin-modal-field">
            <div className="admin-modal-label-row">
              <label className="admin-modal-label" htmlFor={importTextareaId}>
                JSON-данные для импорта
              </label>
              <span className="admin-modal-required-hint">Zod-проверка до отправки</span>
            </div>
            <textarea
              id={importTextareaId}
              className="admin-modal-textarea admin-json-textarea"
              placeholder='{"questions": [{"orderIndex": 105, "phase": "CORE", "type": "SINGLE", "prompt": "Текст вопроса..."}]}'
              value={importText}
              aria-invalid={importErrors.length > 0}
              disabled={importMutation.isPending}
              onChange={(event) => {
                setImportText(event.currentTarget.value);
                if (importErrors.length > 0) setImportErrors([]);
              }}
            />
          </div>

          {importErrors.length > 0 && (
            <div className="admin-drawer-alert" role="alert">
              <AlertCircle size={16} strokeWidth={1.75} aria-hidden="true" />
              <div>
                <strong>Ошибка валидации JSON — отправка заблокирована</strong>
                <ul className="admin-validation-error-list">
                  {importErrors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="admin-modal-actions">
            <Button
              variant="secondary"
              disabled={importMutation.isPending}
              onClick={closeImportModal}
            >
              Отмена
            </Button>
            <Button type="submit" variant="primary" disabled={importMutation.isPending}>
              <Upload size={15} strokeWidth={1.75} aria-hidden="true" />
              <span>{importMutation.isPending ? 'Импорт…' : 'Проверить и импортировать'}</span>
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
