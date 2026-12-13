import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { OrgStaffMember } from '@/services/orgStaffRepository';
import { ToastProvider } from '@/ui';
import { OrgStaffDialog } from './OrgStaffDialog';

import { failFormRequest, ORG_FORM_FAILURE_MATRIX } from './orgFormFailures.testSupport';

const { transport } = vi.hoisted(() => ({ transport: vi.fn<typeof fetch>() }));
vi.mock('@/services/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/apiClient')>();
  const { createFormTestApiClient } = await import('./orgFormFailures.testSupport');
  return { ...actual, apiClient: createFormTestApiClient(actual.createApiClient, transport) };
});

const orgId = '12345678-1000-4000-8000-000000000001';
const genericSaveError =
  'Не удалось сохранить изменения. Проверьте права доступа и попробуйте ещё раз';

function reply(data: unknown) {
  return Response.json({ success: true, data });
}

function openInviteDialog(options?: {
  onClose?: () => void;
  onSaved?: (member?: OrgStaffMember, removedId?: string) => void;
}) {
  const onClose = options?.onClose ?? vi.fn();
  const onSaved = options?.onSaved ?? vi.fn();

  render(
    <MemoryRouter initialEntries={['/org/staff']}>
      <ToastProvider>
        <OrgStaffDialog
          action={{ kind: 'invite' }}
          orgId={orgId}
          demo={false}
          isSelf={false}
          onlyAdmin={false}
          onClose={onClose}
          onSaved={onSaved}
        />
      </ToastProvider>
    </MemoryRouter>,
  );

  return {
    user: userEvent.setup(),
    onClose,
    onSaved,
  };
}

beforeEach(() => {
  Object.defineProperties(HTMLDialogElement.prototype, {
    showModal: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.setAttribute('open', '');
      },
    },
    close: {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.removeAttribute('open');
      },
    },
  });
});

afterEach(() => {
  cleanup();
  transport.mockReset();
});

describe('OrgStaffDialog invitation integration', () => {
  test('creates invitation via real repository and apiClient and displays invite link', async () => {
    transport.mockResolvedValueOnce(
      reply({
        id: 'invite-1',
        inviteToken: 'invite-token-123',
        createdAt: '2026-12-01T10:00:00Z',
      }),
    );

    const { user, onClose, onSaved } = openInviteDialog();

    await user.type(screen.getByLabelText('Имя и фамилия'), 'Анна Смирнова');
    await user.type(screen.getByLabelText('Электронная почта'), 'anna@example.test');
    await user.click(
      screen.getByRole('checkbox', { description: 'Школьные группы и прогресс участников' }),
    );
    await user.click(screen.getByRole('button', { name: 'Создать приглашение' }));

    await waitFor(() => expect(transport).toHaveBeenCalledTimes(1));

    const [requestInput, requestInit] = transport.mock.calls[0]!;
    const requestUrl =
      typeof requestInput === 'string'
        ? requestInput
        : requestInput instanceof URL
          ? requestInput.toString()
          : requestInput.url;

    expect(requestUrl).toBe(`https://api.example/api/v1/org/${orgId}/members/invitations`);
    expect(requestInit?.method).toBe('POST');
    expect(JSON.parse(String(requestInit?.body))).toEqual({
      fullName: 'Анна Смирнова',
      email: 'anna@example.test',
      subRoles: ['CURATOR'],
    });

    const expectedLink = `${window.location.origin}/org-invitation#invite-token-123`;
    expect(await screen.findByLabelText('Ссылка на приглашение')).toHaveValue(expectedLink);
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onSaved).toHaveBeenCalledWith({
      id: 'invite-1',
      status: 'INVITED',
      invitedAt: '2026-12-01T10:00:00Z',
      subRoles: ['CURATOR'],
      user: {
        fullName: 'Анна Смирнова',
        email: 'anna@example.test',
      },
    });
    expect(onClose).not.toHaveBeenCalled();
  });

  test('fails local validation without subroles and sends no request', async () => {
    const { user, onSaved } = openInviteDialog();

    await user.type(screen.getByLabelText('Имя и фамилия'), 'Анна Смирнова');
    await user.type(screen.getByLabelText('Электронная почта'), 'anna@example.test');
    await user.click(screen.getByRole('button', { name: 'Создать приглашение' }));

    expect(within(screen.getByRole('dialog')).getByRole('alert')).toBeVisible();
    expect(transport).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Электронная почта')).toHaveValue('anna@example.test');
  });

  test('fails local validation on invalid email and sends no request', async () => {
    const { user, onSaved } = openInviteDialog();
    const curatorCheckbox = screen.getByRole('checkbox', {
      description: 'Школьные группы и прогресс участников',
    });

    await user.type(screen.getByLabelText('Имя и фамилия'), 'Анна Смирнова');
    await user.type(screen.getByLabelText('Электронная почта'), 'invalid-email');
    await user.click(curatorCheckbox);
    await user.click(screen.getByRole('button', { name: 'Создать приглашение' }));

    expect(within(screen.getByRole('dialog')).getByRole('alert')).toBeVisible();
    expect(transport).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Электронная почта')).toHaveValue('invalid-email');
    expect(curatorCheckbox).toBeChecked();
  });

  test.each(ORG_FORM_FAILURE_MATRIX)(
    'retains email and subroles and shows top error toast on %s',
    async (failure) => {
      transport.mockImplementationOnce((_input, init) => failFormRequest(failure, init?.signal));

      const { user, onClose, onSaved } = openInviteDialog();
      const methodistCheckbox = screen.getByRole('checkbox', {
        description: 'Подготовка и публикация профпроб',
      });
      const curatorCheckbox = screen.getByRole('checkbox', {
        description: 'Школьные группы и прогресс участников',
      });

      await user.type(screen.getByLabelText('Имя и фамилия'), 'Анна Смирнова');
      await user.type(screen.getByLabelText('Электронная почта'), 'anna@example.test');
      await user.click(methodistCheckbox);
      await user.click(curatorCheckbox);
      await user.click(screen.getByRole('button', { name: 'Создать приглашение' }));

      await waitFor(() => expect(transport).toHaveBeenCalledTimes(1));

      const toastList = await screen.findByRole('list', { name: 'Уведомления' });
      expect(within(toastList).getByText(genericSaveError)).toBeInTheDocument();

      expect(screen.getByLabelText('Имя и фамилия')).toHaveValue('Анна Смирнова');
      expect(screen.getByLabelText('Электронная почта')).toHaveValue('anna@example.test');
      expect(methodistCheckbox).toBeChecked();
      expect(curatorCheckbox).toBeChecked();
      expect(screen.getByRole('button', { name: 'Создать приглашение' })).toBeEnabled();
      expect(onSaved).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    },
  );
});
