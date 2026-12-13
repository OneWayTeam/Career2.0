import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useRef, useState, type CSSProperties } from 'react';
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

function ScoreInput({
  label,
  value,
  max,
  onChange,
}: {
  label: string;
  value: string;
  max: number;
  onChange: (value: string) => void;
}) {
  const current = Number(value);
  const score = Number.isFinite(current) ? current : 0;

  function adjust(delta: number) {
    const next = Math.round((score + delta) * 100) / 100;
    onChange(String(Math.min(max, Math.max(0, next))));
  }

  return (
    <div className="review-detail-score-input">
      <Input
        className="review-detail-number"
        label={label}
        type="number"
        min={0}
        max={max}
        step="any"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          adjust(event.key === 'ArrowUp' ? 1 : -1);
        }}
        trailingAction={
          <div className="review-detail-score-arrows">
            <button
              type="button"
              aria-label={`Добавить 1 балл — ${label}`}
              disabled={score >= max}
              onClick={() => adjust(1)}
            >
              <ChevronUp size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Убавить 1 балл — ${label}`}
              disabled={score <= 0}
              onClick={() => adjust(-1)}
            >
              <ChevronDown size={12} aria-hidden="true" />
            </button>
          </div>
        }
      />
    </div>
  );
}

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
  const displayedTotal = editable
    ? criteria.length || manualTotal.trim()
      ? total
      : null
    : detail.totalScore;
  const hasTotal = displayedTotal !== null && Number.isFinite(displayedTotal);
  const passed = hasTotal && displayedTotal >= detail.assignment.passingScore;
  const maxScore = detail.assignment.maxScore;
  const progress =
    hasTotal && maxScore > 0 ? Math.min(100, Math.max(0, (displayedTotal / maxScore) * 100)) : 0;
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
      <h2>Оценивание работы</h2>
      <div
        className="review-detail-score"
        data-passed={passed}
        style={{ '--review-score-progress': `${progress}%` } as CSSProperties}
        aria-live="polite"
      >
        <p>
          Итог: <strong>{hasTotal ? number.format(displayedTotal) : '—'}</strong> из{' '}
          {number.format(maxScore)}
        </p>
        <p className="review-detail-threshold">
          Проходной балл: {number.format(detail.assignment.passingScore)}
        </p>
        {hasTotal && (
          <p className="review-detail-score-status">
            {passed ? 'Проходной балл достигнут' : 'Ниже проходного балла'}
          </p>
        )}
      </div>
      <fieldset disabled={!editable || mutation.isPending}>
        <legend className="ui-visually-hidden">Баллы и комментарии</legend>
        {criteria.map((criterion) => {
          const ai = detail.rubricScores.find(
            (score) => score.criterionId === criterion.id && score.scoredByType === 'AI',
          );
          const draft = scores[criterion.id] ?? { score: '', comment: '' };
          return (
            <section key={criterion.id} className="review-detail-criterion">
              <div className="review-detail-criterion-heading">
                <h3>{criterion.title}</h3>
                <span>Макс. {number.format(criterion.maxScore)} б.</span>
              </div>
              <p>{criterion.description}</p>
              <p>
                {ai
                  ? `Оценка AI: ${number.format(ai.score)} из ${number.format(criterion.maxScore)}`
                  : 'Оценка AI отсутствует'}
              </p>
              {ai?.comment && <p>{ai.comment}</p>}
              <ScoreInput
                label={`Баллы: ${criterion.title}`}
                max={criterion.maxScore}
                value={draft.score}
                onChange={(score) => {
                  setScores((current) => ({
                    ...current,
                    [criterion.id]: { comment: current[criterion.id]?.comment ?? '', score },
                  }));
                }}
              />
              <label>
                Комментарий к критерию
                <textarea
                  maxLength={2000}
                  value={draft.comment}
                  onChange={(event) => {
                    const comment = event.currentTarget.value;
                    setScores((current) => ({
                      ...current,
                      [criterion.id]: { score: current[criterion.id]?.score ?? '', comment },
                    }));
                  }}
                />
              </label>
            </section>
          );
        })}
        {!criteria.length && (
          <ScoreInput
            label="Итоговый балл"
            max={maxScore}
            value={manualTotal}
            onChange={setManualTotal}
          />
        )}
        {editable && (
          <label className="review-detail-feedback">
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
            <Button variant="secondary" onClick={() => submit('REVISION_REQUIRED')}>
              Вернуть на доработку
            </Button>
            <Button onClick={() => submit('ACCEPTED')}>Принять работу</Button>
          </div>
        )}
      </fieldset>
      {!editable && detail.feedbackComment && <p>{detail.feedbackComment}</p>}
    </Card>
  );
}

function ReviewAttachment({
  id,
  name,
  sizeBytes,
}: {
  id: string;
  name: string;
  sizeBytes?: number;
}) {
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
        Скачать {name}
      </Button>
      {sizeBytes !== undefined && <span> {number.format(Math.ceil(sizeBytes / 1024))} КБ</span>}
      {download.isError && <p role="alert">Не удалось скачать вложение.</p>}
    </li>
  );
}

function ReviewComment({ orgId, id }: { orgId: string; id: string }) {
  const [body, setBody] = useState('');
  const client = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => repository.comment(orgId, id, body.trim()),
    onSuccess: async () => {
      setBody('');
      await client.invalidateQueries({ queryKey: ['org-review-detail', orgId, id] });
    },
  });
  return (
    <form
      className="review-detail-compose"
      onSubmit={(event) => {
        event.preventDefault();
        if (body.trim() && !mutation.isPending) mutation.mutate();
      }}
    >
      <label>
        Сообщение школьнику
        <textarea
          value={body}
          maxLength={4000}
          disabled={mutation.isPending}
          onChange={(event) => setBody(event.currentTarget.value)}
        />
      </label>
      {mutation.isError && <p role="alert">Не удалось отправить сообщение.</p>}
      <Button type="submit" variant="secondary" disabled={!body.trim() || mutation.isPending}>
        Отправить сообщение
      </Button>
    </form>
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
      <header className="review-detail-header">
        <Link to="/org/reviews">К очереди проверки</Link>
        <h1>{detail?.assignment.title ?? 'Проверка работы'}</h1>
        {detail && <p>{detail.student.user.fullName || detail.student.user.email}</p>}
      </header>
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
          <div className="review-detail-reference">
            {detail.appealReason && (
              <Card className="review-detail-panel review-detail-appeal">
                <h2>Причина апелляции</h2>
                <p className="review-detail-text">{detail.appealReason}</p>
              </Card>
            )}
            <Card className="review-detail-panel">
              <h2>Условие задания</h2>
              <p className="review-detail-text">{detail.assignment.instructions}</p>
            </Card>
            <Card className="review-detail-panel">
              <h2>Ответ школьника</h2>
              <p className="review-detail-text review-detail-answer">
                {detail.textAnswer || 'Текстового ответа нет.'}
              </p>
              {detail.attachmentFileIds.length > 0 && (
                <>
                  <h3>Учебные файлы</h3>
                  <ul className="review-detail-files">
                    {detail.attachments?.map((file) => (
                      <ReviewAttachment
                        key={file.id}
                        id={file.id}
                        name={file.originalFilename}
                        sizeBytes={file.sizeBytes}
                      />
                    ))}
                    {!detail.attachments?.length && <li>Вложения недоступны.</li>}
                  </ul>
                </>
              )}
            </Card>
            <Card className="review-detail-panel">
              <h2>Переписка со школьником</h2>
              {detail.messages.length ? (
                <ul className="review-detail-messages">
                  {detail.messages.map((message) => (
                    <li key={message.id}>
                      <div className="review-detail-message-meta">
                        <strong>{message.sender.fullName || 'Участник'}</strong>
                        <time dateTime={message.createdAt}>
                          {date.format(new Date(message.createdAt))}
                        </time>
                      </div>
                      <p className="review-detail-text">{message.body}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Сообщений пока нет.</p>
              )}
              <ReviewComment key={id} orgId={orgId} id={id} />
            </Card>
          </div>
          <ReviewForm
            key={`${orgId}:${id}:${detail.status}`}
            detail={detail}
            orgId={orgId}
            id={id}
          />
        </div>
      )}
    </section>
  );
}
