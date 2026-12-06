import { ApiError } from '@career-nav/api-contracts';
import { isValidAccessCode, normalizeAccessCode } from '@career-nav/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import {
  type ParentChildSummary,
  parentDemoData,
  parentQueryKeys,
  parentRepository,
} from '@/services/parentRepository';
import { useAppStore } from '@/store/appStore';
import { Button, Input, Modal, useToast } from '@/ui';

export interface LinkChildModalProps {
  open: boolean;
  onClose: () => void;
  demo: boolean;
  onLinked?: (child: ParentChildSummary) => void;
}

function mapLinkError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.statusCode === 404) {
      return 'Код доступа не найден. Проверьте код в профиле школьника';
    }
    if (error.statusCode === 409) {
      return 'Код уже использован или профиль ребёнка уже привязан к вашему аккаунту';
    }
    if (error.statusCode === 400) {
      return 'Срок действия кода истёк или формат неверен. Попросите ребёнка выпустить новый код';
    }
    if (error.message.trim().length > 0) {
      return error.message;
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return 'Не удалось привязать профиль ребёнка. Попробуйте ещё раз';
}

export function LinkChildModal({ open, onClose, demo, onLinked }: LinkChildModalProps) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const errorId = useId();

  function handleClose() {
    if (isSubmitting) return;
    setError(null);
    onClose();
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizeAccessCode(code);
    setCode(normalized);

    if (!isValidAccessCode(normalized)) {
      setError('Код должен содержать от 6 до 8 латинских букв и цифр');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      const linked = demo
        ? parentDemoData.linkByCode(normalized)
        : await parentRepository.linkChildByCode(normalized);

      await queryClient.cancelQueries({ queryKey: parentQueryKeys.children });
      queryClient.setQueryData<ParentChildSummary[]>(parentQueryKeys.children, (previous) => {
        const list = previous ?? [];
        return [linked, ...list.filter((item) => item.studentId !== linked.studentId)];
      });
      useAppStore.getState().setSelectedChild(linked.studentId);
      if (!demo) {
        void parentRepository.setActiveChild(linked.studentId).catch(() => undefined);
      }
      void queryClient.invalidateQueries({ queryKey: parentQueryKeys.children });
      void queryClient.invalidateQueries({ queryKey: parentQueryKeys.overviewAll });
      void queryClient.invalidateQueries({ queryKey: parentQueryKeys.moreSummary });
      onLinked?.(linked);
      showToast({ tone: 'success', message: `Профиль привязан: ${linked.student.fullName}` });
      setCode('');
      setError(null);
      onClose();
    } catch (caughtError: unknown) {
      setError(mapLinkError(caughtError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal open={open} onClose={handleClose} title="Привязать профиль ребёнка">
      <form className="parent-link-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <p className="parent-link-flow">
          Профиль ученика → Код 6–8 символов → Мгновенная сводка поступления
        </p>
        <p className="parent-link-hint">
          Попросите ребёнка открыть профиль ученика и продиктовать персональный код доступа.
        </p>
        <Input
          className="parent-code-input"
          label="Код доступа из профиля ученика"
          placeholder="GUAP26"
          maxLength={8}
          spellCheck={false}
          autoComplete="off"
          value={code}
          disabled={isSubmitting}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            const nextValue = normalizeAccessCode(event.currentTarget.value.replace(/\s+/g, ''));
            setCode(nextValue);
            if (error) setError(null);
          }}
        />
        {error && (
          <p id={errorId} role="alert" className="ui-field-error">
            {error}
          </p>
        )}
        <div className="parent-link-actions">
          <Button variant="secondary" disabled={isSubmitting} onClick={handleClose}>
            Отмена
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Привязка…' : 'Привязать профиль'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
