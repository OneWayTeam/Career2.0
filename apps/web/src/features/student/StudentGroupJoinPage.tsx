import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { ApiError } from '@career-nav/api-contracts';
import { apiClient } from '@/services/apiClient';
import { Badge, Button, Card, Input } from '@/ui';

const INVITE_CODE_MIN_LENGTH = 4;
const INVITE_CODE_MAX_LENGTH = 16;
// Verify exact endpoint path against the student controller.
const JOIN_STUDENT_GROUP_PATH = '/student/groups/join';

const joinStudentGroupResponseSchema = z.object({
  joined: z.literal(true),
  membershipId: z.string(),
  group: z.object({
    id: z.string(),
    name: z.string(),
    organizationId: z.string(),
    organizationShortName: z.string(),
  }),
});

type JoinStudentGroupResponse = z.infer<typeof joinStudentGroupResponseSchema>;

function formatJoinError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.statusCode === 400 || error.statusCode === 422) {
      return 'Проверьте корректность кода приглашения.';
    }
    if (error.statusCode === 403) {
      return 'Нет доступа для вступления в группу.';
    }
    if (error.statusCode === 404) {
      return 'Группа с таким кодом не найдена.';
    }
    if (error.statusCode === 409) {
      return 'Вы уже состоите в этой группе или код недействителен.';
    }
  }

  return 'Не удалось вступить в группу. Попробуйте ещё раз.';
}

export function StudentGroupJoinPage() {
  const [searchParams] = useSearchParams();
  const [inviteCode, setInviteCode] = useState(() =>
    (searchParams.get('code') ?? '').trim().toUpperCase(),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  const joinMutation = useMutation<JoinStudentGroupResponse, unknown, string>({
    mutationFn: (code) =>
      apiClient.request(JOIN_STUDENT_GROUP_PATH, joinStudentGroupResponseSchema, {
        method: 'POST',
        body: { inviteCode: code },
      }),
  });

  const handleCodeChange = (nextValue: string) => {
    setInviteCode(nextValue.toUpperCase());
    if (validationError) {
      setValidationError(null);
    }
    if (joinMutation.isError) {
      joinMutation.reset();
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedCode = inviteCode.trim().toUpperCase();
    if (
      normalizedCode.length < INVITE_CODE_MIN_LENGTH ||
      normalizedCode.length > INVITE_CODE_MAX_LENGTH
    ) {
      setValidationError(
        `Введите код от ${INVITE_CODE_MIN_LENGTH} до ${INVITE_CODE_MAX_LENGTH} символов.`,
      );
      return;
    }

    setValidationError(null);
    joinMutation.mutate(normalizedCode);
  };

  const errorMessage =
    validationError ?? (joinMutation.isError ? formatJoinError(joinMutation.error) : null);

  if (joinMutation.isSuccess) {
    const { group } = joinMutation.data;

    return (
      <Card className="session-panel">
        <div className="auth-form">
          <Badge>Вы в группе</Badge>
          <h1>Добро пожаловать в группу</h1>
          <p>
            {group.name} ({group.organizationShortName})
          </p>
          <Link to="/student">Перейти в кабинет</Link>
        </div>
      </Card>
    );
  }

  return (
    <Card className="session-panel">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <h1>Вступить в группу</h1>
        <p>Введите код приглашения от преподавателя или куратора.</p>

        <Input
          id="invite-code"
          label="Код приглашения"
          name="inviteCode"
          type="text"
          value={inviteCode}
          onChange={(event) => handleCodeChange(event.target.value)}
          minLength={INVITE_CODE_MIN_LENGTH}
          maxLength={INVITE_CODE_MAX_LENGTH}
          placeholder="Например, AB12CD"
          autoComplete="off"
          disabled={joinMutation.isPending}
          aria-invalid={Boolean(errorMessage)}
        />

        {errorMessage && <p role="alert">{errorMessage}</p>}

        <Button type="submit" disabled={joinMutation.isPending}>
          {joinMutation.isPending ? 'Проверяем код…' : 'Присоединиться'}
        </Button>

        <Link to="/student">Назад в кабинет</Link>
      </form>
    </Card>
  );
}
