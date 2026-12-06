import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  orgReviewDetailRepository as repository,
  type ReviewDecision,
  type ReviewDetail,
} from '@/services/orgReviewDetailRepository';
import { useAuthStore } from '@/store/authStore';
import { Button, Card, ErrorState, Input, Skeleton, useToast } from '@/ui';
import './org-review-detail.css';

const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
const reviewable = ['SUBMITTED', 'MANUAL_PENDING', 'AI_SCORED', 'APPEALED'];

function ReviewForm({ detail, orgId, id }: { detail: ReviewDetail; orgId: string; id: string }) {
  const criteria = detail.assignment.rubrics[0]?.criteria ?? [];
  const [scores, setScores] = useState(() =>
    Object.fromEntries(
      criteria.map(({ id }) => {
        const human = detail.rubricScores.find(
          (score) => score.criterionId === id && score.scoredByType === 'HUMAN',
        );
        const ai = detail.rubricScores.find(
          (score) => score.criterionId === id && score.scoredByType === 'AI',
        );
        return [
          id,
          { score: String(human?.score ?? ai?.score ?? ''), comment: human?.comment ?? '' },
        ];
      }),
    ),
  );
  const [manualTotal, setManualTotal] = useState(String(detail.totalScore ?? ''));
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const submitting = useRef(false);
  const navigate = useNavigate();
  const client = useQueryClient();
  const { showToast } = useToast();
  const editable = reviewable.includes(detail.status);
  const total = criteria.length
    ? criteria.reduce(
        (sum, criterion) => sum + Math.round((Number(scores[criterion.id]?.score) || 0) * 100),
        0,
      ) / 100
    : Number(manualTotal);
  const mutation = useMutation({
    mutationFn: (decision: ReviewDecision) =>
      repository.grade(orgId, id, {
        decision,
        feedbackComment: feedback.trim(),
        ...(criteria.length
          ? {
              rubricScores: criteria.map(({ id }) => ({
                criterionId: id,
                score: Number(scores[id]?.score),
                comment: scores[id]?.comment.trim() ?? '',
              })),
            }
          : { totalScore: total }),
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ['org-reviews', orgId] });
      void client.invalidateQueries({ queryKey: ['org-review-detail', orgId, id] });
      showToast({ tone: 'success', message: 'Решение сохранено' });
      navigate('/org/reviews');
    },
    onError: () => showToast({ tone: 'error', message: 'Не удалось сохранить решение' }),
    onSettled: () => {
      submitting.current = false;
    },
  });

  function submit(decision: ReviewDecision) {
    if (submitting.current || !editable) return;
    if (decision === 'REVISION_REQUIRED' && feedback.trim().length < 2) {
      setError('Укажите причину возврата на доработку.');
      return;
    }
    const validScore = (value: string | undefined, max: number) =>
      Boolean(value?.trim()) &&
      Number.isFinite(Number(value)) &&
      Number(value) >= 0 &&
      Number(value) <= max &&
      Math.abs(Number(value) * 100 - Math.round(Number(value) * 100)) < 0.000001;
    if (
      total > detail.assignment.maxScore ||
      (criteria.length
        ? criteria.some(({ id, maxScore }) => !validScore(scores[id]?.score, maxScore))
        : !validScore(manualTotal, detail.assignment.maxScore))
    ) {
      setError('Заполните баллы в пределах максимума. Можно указать до двух знаков после запятой.');
      return;
    }
    setError('');
    submitting.current = true;
    mutation.mutate(decision);
  }

  return (
    <Card className="review-detail-panel">
      <h2>Оценивание</h2>
      <fieldset disabled={!editable || mutation.isPending}>
        <legend className="ui-visually-hidden">Баллы и комментарии</legend>
        {criteria.map((criterion) => {
          const ai = detail.rubricScores.find(
            (score) => score.criterionId === criterion.id && score.scoredByType === 'AI',
          );
          const draft = scores[criterion.id] ?? { score: '', comment: '' };
          return (
            <section key={criterion.id} className="review-detail-criterion">
              <h3>{criterion.title}</h3>
              <p>{criterion.description}</p>
              <p>
                {ai
                  ? `Оценка AI: ${number.format(ai.score)} из ${number.format(criterion.maxScore)}`
                  : 'Оценка AI отсутствует'}
              </p>
              {ai?.comment && <p>{ai.comment}</p>}
              <Input
                label={`Баллы: ${criterion.title}`}
                type="number"
                min={0}
                max={criterion.maxScore}
                step={0.01}
                value={draft.score}
                onChange={(event) => {
                  const score = event.currentTarget.value;
                  setScores((current) => ({ ...current, [criterion.id]: { ...draft, score } }));
                }}
              />
              <label>
                Комментарий к критерию
                <textarea
                  maxLength={2000}
                  value={draft.comment}
                  onChange={(event) => {
                    const comment = event.currentTarget.value;
                    setScores((current) => ({ ...current, [criterion.id]: { ...draft, comment } }));
                  }}
                />
              </label>
            </section>
          );
        })}
        {!criteria.length && (
          <Input
            label="Итоговый балл"
            type="number"
            min={0}
            max={detail.assignment.maxScore}
            step={0.01}
            value={manualTotal}
            onChange={(event) => setManualTotal(event.currentTarget.value)}
          />
        )}
        <p aria-live="polite">
          Итог: {number.format(editable ? total : (detail.totalScore ?? total))} из{' '}
          {number.format(detail.assignment.maxScore)}. Проходной балл:{' '}
          {number.format(detail.assignment.passingScore)}.
        </p>
        {editable && (
          <label>
            Общий комментарий
            <textarea
              maxLength={5000}
              value={feedback}
              onChange={(event) => setFeedback(event.currentTarget.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        {editable && (
          <div className="review-detail-actions">
            <Button onClick={() => submit('ACCEPTED')}>Принять работу</Button>
            <Button variant="secondary" onClick={() => submit('REVISION_REQUIRED')}>
              Вернуть на доработку
            </Button>
          </div>
        )}
      </fieldset>
      {!editable && detail.feedbackComment && <p>{detail.feedbackComment}</p>}
    </Card>
  );
}

function ReviewAttachment({ id, index }: { id: string; index: number }) {
  const download = useMutation({
    mutationFn: () => repository.download(id),
    onSuccess: ({ downloadUrl }) => {
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.rel = 'noreferrer';
      link.click();
    },
  });
  return (
    <li>
      <Button variant="secondary" disabled={download.isPending} onClick={() => download.mutate()}>
        Скачать вложение {index + 1}
      </Button>
      {download.isError && <p role="alert">Не удалось скачать вложение.</p>}
    </li>
  );
}

export function OrgReviewDetailPage({ id }: { id: string }) {
  const session = useAuthStore((state) => state.session);
  const orgId = session?.user.organizationId;
  const query = useQuery({
    queryKey: ['org-review-detail', orgId, id, session?.user.id],
    queryFn: ({ signal }) => repository.get(orgId ?? '', id, signal),
    enabled: Boolean(orgId) && session?.source !== 'mock',
    retry: false,
  });
  const detail = query.data;
  return (
    <section className="review-detail">
      <Link to="/org/reviews">К очереди проверки</Link>
      <h1>{detail?.assignment.title ?? 'Проверка работы'}</h1>
      {query.isLoading && (
        <div aria-busy="true">
          <Skeleton variant="block" />
        </div>
      )}
      {!detail && !query.isLoading && (
        <ErrorState
          title="Работа недоступна"
          description="Проверьте ссылку и доступ к работе."
          onRetry={orgId && session?.source !== 'mock' ? () => void query.refetch() : undefined}
        />
      )}
      {detail && orgId && (
        <div className="review-detail-columns">
          <Card className="review-detail-panel">
            <h2>{detail.student.user.fullName || detail.student.user.email}</h2>
            <h3>Условие задания</h3>
            <p className="review-detail-text">{detail.assignment.instructions}</p>
            <h3>Ответ школьника</h3>
            <p className="review-detail-text">{detail.textAnswer || 'Текстового ответа нет.'}</p>
            {detail.appealReason && (
              <>
                <h3>Причина апелляции</h3>
                <p className="review-detail-text">{detail.appealReason}</p>
              </>
            )}
            {detail.attachmentFileIds.length > 0 && (
              <>
                <h3>Учебные файлы</h3>
                <ul>
                  {[...new Set(detail.attachmentFileIds)].map((fileId, index) => (
                    <ReviewAttachment key={fileId} id={fileId} index={index} />
                  ))}
                </ul>
              </>
            )}
            <h3>Переписка</h3>
            {detail.messages.length ? (
              <ul>
                {detail.messages.map((message) => (
                  <li key={message.id}>
                    <strong>{message.sender.fullName || 'Участник'}</strong>{' '}
                    <time dateTime={message.createdAt}>
                      {date.format(new Date(message.createdAt))}
                    </time>
                    <p className="review-detail-text">{message.body}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Сообщений пока нет.</p>
            )}
          </Card>
          <ReviewForm key={`${orgId}:${id}`} detail={detail} orgId={orgId} id={id} />
        </div>
      )}
    </section>
  );
}
