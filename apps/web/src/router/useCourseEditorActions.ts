import { type Dispatch, type SetStateAction, useCallback, useRef, useState } from 'react';

export type CoursePublicationStatus = 'DRAFT' | 'PUBLISHED' | 'REVIEW' | 'ARCHIVED';

export type CourseEditorNotice =
  'saved' | 'published' | 'unpublished' | 'save-error' | 'publish-error' | 'unpublish-error';

export type CourseValidationResult<T> = { data: T } | { error: string };

export interface UseCourseEditorActionsOptions<T> {
  initialValues: T;
  initialStatus?: CoursePublicationStatus;
  activeLessons: number;
  existingId?: string;
  validate: (values: T) => CourseValidationResult<T>;
  save: (data: T, id?: string) => Promise<{ id: string }>;
  changePublication: (id: string, publish: boolean) => Promise<void>;
  onNotice?: (notice: CourseEditorNotice) => void;
}

export interface UseCourseEditorActionsResult<T> {
  values: T;
  setValues: Dispatch<SetStateAction<T>>;
  dirty: boolean;
  busy: boolean;
  error: string | null;
  status: CoursePublicationStatus;
  saveDraft: () => Promise<boolean>;
  togglePublication: () => Promise<boolean>;
  discardChanges: () => void;
}

function serializeSnapshot(value: unknown): string {
  return JSON.stringify(value);
}

export function useCourseEditorActions<T>(
  options: UseCourseEditorActionsOptions<T>,
): UseCourseEditorActionsResult<T> {
  const {
    initialValues,
    initialStatus,
    activeLessons,
    existingId,
    validate,
    save,
    changePublication,
    onNotice,
  } = options;

  const resolvedInitialStatus: CoursePublicationStatus = initialStatus ?? 'DRAFT';

  const [values, setValuesState] = useState<T>(initialValues);
  const [baselineSnapshot, setBaselineSnapshot] = useState<string>(() =>
    serializeSnapshot(initialValues),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatusState] = useState<CoursePublicationStatus>(resolvedInitialStatus);

  // Refs prevent stale closures and guard against synchronous double-clicks before re-render.
  const valuesRef = useRef<T>(initialValues);
  const baselineRef = useRef<string>(baselineSnapshot);
  const courseIdRef = useRef<string | undefined>(existingId);
  const statusRef = useRef<CoursePublicationStatus>(resolvedInitialStatus);
  const inFlightRef = useRef<boolean>(false);

  const setValues = useCallback<Dispatch<SetStateAction<T>>>((next) => {
    const resolved =
      typeof next === 'function' ? (next as (prevState: T) => T)(valuesRef.current) : next;
    valuesRef.current = resolved;
    setValuesState(resolved);
  }, []);

  const dirty = serializeSnapshot(values) !== baselineSnapshot;

  const persistCurrentValues = async (): Promise<boolean> => {
    // Capture input snapshot before async work so edits made mid-flight remain dirty.
    const capturedValues = valuesRef.current;
    const capturedSnapshot = serializeSnapshot(capturedValues);
    const validation = validate(capturedValues);

    if ('error' in validation) {
      setError(validation.error || 'Проверьте поля профпробы.');
      return false;
    }

    try {
      const saved = await save(validation.data, courseIdRef.current);
      // Persist id and input baseline immediately; never alter publication status on save.
      courseIdRef.current = saved.id;
      baselineRef.current = capturedSnapshot;
      setBaselineSnapshot(capturedSnapshot);
      return true;
    } catch {
      setError('Не удалось сохранить профпробу. Попробуйте ещё раз.');
      onNotice?.('save-error');
      return false;
    }
  };

  const saveDraft = async (): Promise<boolean> => {
    if (inFlightRef.current) {
      return false;
    }
    inFlightRef.current = true;
    setBusy(true);
    setError(null);

    try {
      const saved = await persistCurrentValues();
      if (saved) {
        onNotice?.('saved');
      }
      return saved;
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const togglePublication = async (): Promise<boolean> => {
    if (inFlightRef.current) {
      return false;
    }
    inFlightRef.current = true;
    setBusy(true);
    setError(null);

    try {
      if (statusRef.current === 'PUBLISHED') {
        const currentId = courseIdRef.current;
        if (!currentId) {
          setError('Сначала сохраните профпробу.');
          return false;
        }

        try {
          await changePublication(currentId, false);
          // Unpublish changes status only and keeps any unsaved form edits intact.
          statusRef.current = 'DRAFT';
          setStatusState('DRAFT');
          onNotice?.('unpublished');
          return true;
        } catch {
          setError('Не удалось снять профпробу с публикации.');
          onNotice?.('unpublish-error');
          return false;
        }
      }

      if (statusRef.current !== 'DRAFT') return false;
      if (activeLessons <= 0) {
        setError('Добавьте хотя бы один урок для публикации.');
        return false;
      }

      const currentSnapshot = serializeSnapshot(valuesRef.current);
      const needsSave = !courseIdRef.current || currentSnapshot !== baselineRef.current;

      if (needsSave) {
        const saved = await persistCurrentValues();
        if (!saved) {
          return false;
        }
      }

      const targetId = courseIdRef.current;
      if (!targetId) {
        setError('Сначала сохраните профпробу.');
        onNotice?.('publish-error');
        return false;
      }

      try {
        await changePublication(targetId, true);
        statusRef.current = 'PUBLISHED';
        setStatusState('PUBLISHED');
        onNotice?.('published');
        return true;
      } catch {
        setError('Не удалось опубликовать профпробу. Сохранённые изменения доступны в черновике.');
        onNotice?.('publish-error');
        return false;
      }
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  };

  const discardChanges = useCallback(() => {
    const baselineValues = JSON.parse(baselineRef.current) as T;
    valuesRef.current = baselineValues;
    setValuesState(baselineValues);
    setError(null);
  }, []);

  return {
    values,
    setValues,
    dirty,
    busy,
    error,
    status,
    saveDraft,
    togglePublication,
    discardChanges,
  };
}
