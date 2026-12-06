import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../../database/prisma.service';
import { OrganizationsService } from '../../organizations/organizations.service';
import { LearningService } from '../learning.service';

describe('Organization review workflows', () => {
  it('fills a page with active appeals first and applies the active trial scope', async () => {
    const appeal = {
      id: 'appeal',
      status: 'MANUAL_PENDING',
      appealReason: 'Прошу проверить повторно',
      totalScore: null,
      rubricScores: [],
      aiGradingJob: null,
    };
    const submission = {
      ...appeal,
      id: 'ordinary',
      status: 'SUBMITTED',
      appealReason: null,
    };
    const count = jest
      .fn()
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(1)
      .mockResolvedValueOnce(0);
    const findMany = jest.fn().mockResolvedValueOnce([appeal]).mockResolvedValueOnce([submission]);
    const tx = {
      assignmentSubmission: { count, findMany },
      course: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const prisma = { $transaction: (fn: (value: typeof tx) => unknown) => fn(tx) };
    const service = new LearningService(
      prisma as unknown as PrismaService,
      {} as never,
      {} as never,
    );

    const result = await service.listOrgReviews('organization', { limit: 2 });
    expect(result.data.items.map(({ id, isAppeal }) => ({ id, isAppeal }))).toEqual([
      { id: 'appeal', isAppeal: true },
      { id: 'ordinary', isAppeal: false },
    ]);
    expect(result.data.stats).toEqual({ manualPending: 2, appeals: 1, checkedToday: 0 });
    expect(findMany).toHaveBeenNthCalledWith(1, expect.objectContaining({ skip: 0, take: 1 }));
    expect(findMany).toHaveBeenNthCalledWith(2, expect.objectContaining({ skip: 0, take: 1 }));
    expect(count).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: 'organization',
          assignment: {
            deletedAt: null,
            course: { organizationId: 'organization', isProTrial: true, deletedAt: null },
          },
        }),
      }),
    );
  });

  it.each(['DRAFT', 'ACCEPTED'])('blocks grading a submission with status %s', async (status) => {
    const transaction = jest.fn();
    const prisma = {
      assignmentSubmission: { findFirst: jest.fn().mockResolvedValue({ id: 'work', status }) },
      $transaction: transaction,
    };
    const service = new LearningService(
      prisma as unknown as PrismaService,
      {} as never,
      {} as never,
    );
    await expect(
      service.evaluateOrgSubmission('org', 'work', 'reviewer', {
        decision: 'ACCEPTED',
        feedbackComment: '',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(transaction).not.toHaveBeenCalled();
  });

  it('updates only the author’s note for a student still in the active class', async () => {
    const updateMany = jest
      .fn()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const prisma = { curatorNote: { updateMany } };
    const service = new OrganizationsService(prisma as unknown as PrismaService, {} as never);
    const dto = { groupId: 'class', noteId: 'note', content: 'Обсудить профпробу' };
    await expect(service.updateStudentCuratorNote('org', 'pupil', 'curator', dto)).resolves.toEqual(
      { id: 'note', content: dto.content },
    );
    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: 'note',
        studentId: 'pupil',
        organizationId: 'org',
        groupId: 'class',
        authorUserId: 'curator',
        group: { deletedAt: null, memberships: { some: { studentId: 'pupil' } } },
      },
      data: { content: dto.content },
    });
    await expect(
      service.updateStudentCuratorNote('org', 'pupil', 'other', dto),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
