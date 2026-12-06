import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useCourseEditorActions, type CourseEditorNotice } from './useCourseEditorActions';

interface CourseValues {
  title: string;
}

function setup(options?: {
  initialValues?: CourseValues;
  initialStatus?: 'DRAFT' | 'PUBLISHED';
  activeLessons?: number;
  existingId?: string;
}) {
  const validate = vi.fn((values: CourseValues): { data: CourseValues } | { error: string } =>
    values.title.trim() ? { data: values } : { error: 'Title is required' },
  );
  const save = vi.fn(async (_data: CourseValues, _id?: string): Promise<{ id: string }> => ({
    id: options?.existingId ?? 'course-1',
  }));
  const changePublication = vi.fn(
    async (_id: string, _publish: boolean): Promise<void> => undefined,
  );
  const onNotice = vi.fn((_notice: CourseEditorNotice): void => undefined);

  const hook = renderHook(() =>
    useCourseEditorActions({
      initialValues: options?.initialValues ?? { title: 'Intro Course' },
      initialStatus: options?.initialStatus ?? 'DRAFT',
      activeLessons: options?.activeLessons ?? 1,
      ...(options?.existingId !== undefined ? { existingId: options.existingId } : {}),
      validate,
      save,
      changePublication,
      onNotice,
    }),
  );

  return { ...hook, validate, save, changePublication, onNotice };
}

describe('useCourseEditorActions', () => {
  it('creates a new draft on first save, patches the same id after edit, and clears dirty', async () => {
    const { result, save, onNotice } = setup({
      initialValues: { title: 'Draft v1' },
      initialStatus: 'DRAFT',
    });

    await act(async () => {
      await result.current.saveDraft();
    });

    expect(save).toHaveBeenCalledTimes(1);
    expect(save.mock.calls[0]?.[0]).toEqual({ title: 'Draft v1' });
    expect(save.mock.calls[0]?.[1]).toBeUndefined();
    expect(result.current.dirty).toBe(false);
    expect(result.current.busy).toBe(false);
    expect(result.current.error).toBeFalsy();
    expect(onNotice).toHaveBeenLastCalledWith('saved');

    act(() => {
      result.current.setValues({ title: 'Draft v2' });
    });

    expect(result.current.values).toEqual({ title: 'Draft v2' });
    expect(result.current.dirty).toBe(true);

    await act(async () => {
      await result.current.saveDraft();
    });

    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenNthCalledWith(2, { title: 'Draft v2' }, 'course-1');
    expect(result.current.dirty).toBe(false);
    expect(result.current.busy).toBe(false);
    expect(onNotice).toHaveBeenCalledTimes(2);
    expect(onNotice).toHaveBeenLastCalledWith('saved');
  });

  it('saves an existing dirty draft before publishing and retries publish without resaving on failure', async () => {
    const { result, save, changePublication, onNotice } = setup({
      initialValues: { title: 'Original' },
      initialStatus: 'DRAFT',
      existingId: 'course-42',
      activeLessons: 2,
    });

    changePublication
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce(undefined);

    act(() => {
      result.current.setValues({ title: 'Edited' });
    });

    expect(result.current.dirty).toBe(true);

    await act(async () => {
      await result.current.togglePublication();
    });

    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ title: 'Edited' }, 'course-42');
    expect(changePublication).toHaveBeenCalledTimes(1);
    expect(changePublication).toHaveBeenCalledWith('course-42', true);
    expect(result.current.dirty).toBe(false);
    expect(result.current.status).toBe('DRAFT');
    expect(result.current.busy).toBe(false);
    expect(result.current.error).toBeTruthy();
    expect(onNotice).toHaveBeenCalledWith('publish-error');

    await act(async () => {
      await result.current.togglePublication();
    });

    expect(save).toHaveBeenCalledTimes(1);
    expect(changePublication).toHaveBeenCalledTimes(2);
    expect(changePublication).toHaveBeenNthCalledWith(2, 'course-42', true);
    expect(result.current.status).toBe('PUBLISHED');
    expect(result.current.dirty).toBe(false);
    expect(result.current.busy).toBe(false);
    expect(result.current.error).toBeFalsy();
    expect(onNotice).toHaveBeenLastCalledWith('published');
  });

  it('unpublishes an existing published course with unsaved edits without saving and remains dirty', async () => {
    const { result, save, changePublication, onNotice } = setup({
      initialValues: { title: 'Published' },
      initialStatus: 'PUBLISHED',
      existingId: 'course-99',
      activeLessons: 2,
    });

    act(() => {
      result.current.setValues({ title: 'Unsaved edit' });
    });

    expect(result.current.dirty).toBe(true);

    await act(async () => {
      await result.current.togglePublication();
    });

    expect(save).not.toHaveBeenCalled();
    expect(changePublication).toHaveBeenCalledTimes(1);
    expect(changePublication).toHaveBeenCalledWith('course-99', false);
    expect(result.current.status).toBe('DRAFT');
    expect(result.current.dirty).toBe(true);
    expect(result.current.values).toEqual({ title: 'Unsaved edit' });
    expect(result.current.busy).toBe(false);
    expect(result.current.error).toBeFalsy();
    expect(onNotice).toHaveBeenLastCalledWith('unpublished');
  });

  it('cannot publish a new empty course', async () => {
    const { result, save, changePublication } = setup({
      initialValues: { title: '' },
      initialStatus: 'DRAFT',
      activeLessons: 0,
    });

    await act(async () => {
      await result.current.togglePublication();
    });

    expect(save).not.toHaveBeenCalled();
    expect(changePublication).not.toHaveBeenCalled();
    expect(result.current.status).toBe('DRAFT');
    expect(result.current.busy).toBe(false);
    expect(result.current.error).toBeTruthy();
  });
});
