import {
  ApiError,
  type EducationRepository,
  type PaginatedResult,
  type TrialsFilterParams,
} from '@career-nav/api-contracts';
import type {
  Assignment,
  AssignmentSubmission,
  Course,
  Lesson,
  ProfessionalTrial,
  RubricScore,
  SubmissionMessage,
} from '@career-nav/shared-types';
import {
  appealSubmissionSchema,
  assignmentSubmissionSchema,
  type AssignmentSubmissionInput,
} from '@career-nav/shared-validation';
import {
  getActiveReviewerUser,
  getActiveStudentId,
  getMockDb,
  nextMockId,
  paginateItems,
  type StudentTrialProgressState,
} from './seedData';
import { advanceRoadmapByCategory } from './studentRepo';

function getOrInitStudentTrialProgress(
  studentId: string,
  courseId: string,
): StudentTrialProgressState {
  const db = getMockDb();
  let studentMap = db.trialProgressByStudent[studentId];
  if (!studentMap) {
    studentMap = {};
    db.trialProgressByStudent[studentId] = studentMap;
  }
  let state = studentMap[courseId];
  if (!state) {
    state = {
      status: 'NOT_STARTED',
      progressPercent: 0,
      completedLessonIds: [],
    };
    studentMap[courseId] = state;
  }
  return state;
}

export function hydrateTrialForStudent(course: Course, studentId: string): ProfessionalTrial {
  const state = getOrInitStudentTrialProgress(studentId, course.id);
  return {
    ...course,
    specialtyIds: [...course.specialtyIds],
    skillTags: [...course.skillTags],
    studentStatus: state.status,
    progressPercent: state.progressPercent,
    certificateId: state.certificateId,
  };
}

export function markLessonCompletedForStudent(
  studentId: string,
  courseId: string,
  lessonId: string,
): Lesson {
  const db = getMockDb();
  const course = db.courses.find((c) => c.id === courseId);
  const lessons = db.lessonsByCourseId[courseId];
  if (!course || !lessons) {
    throw new ApiError({
      code: 'NOT_FOUND',
      message: 'Профпроба или список уроков не найдены',
      statusCode: 404,
    });
  }

  const lesson = lessons.find((l) => l.id === lessonId);
  if (!lesson) {
    throw new ApiError({
      code: 'NOT_FOUND',
      message: 'Урок не найден',
      statusCode: 404,
    });
  }

  const state = getOrInitStudentTrialProgress(studentId, courseId);
  if (!state.completedLessonIds.includes(lessonId)) {
    state.completedLessonIds.push(lessonId);
  }

  if (lesson.checklistItems) {
    lesson.checklistItems = lesson.checklistItems.map((item) => ({ ...item, checked: true }));
  }

  const totalLessons = Math.max(1, lessons.length);
  const completedCount = lessons.filter((l) => state.completedLessonIds.includes(l.id)).length;
  state.progressPercent = Math.min(100, Math.round((completedCount / totalLessons) * 100));

  if (completedCount >= totalLessons) {
    state.status = 'COMPLETED';
    state.progressPercent = 100;
    if (course.hasCertificate && !state.certificateId) {
      const certId = nextMockId('ach_cert');
      state.certificateId = certId;
      db.achievements.unshift({
        id: certId,
        studentId,
        type: 'CERTIFICATE',
        title: `Сертификат «${course.title}»`,
        subtitle: `Успешно пройдены все модули профпробы (${course.organizationName})`,
        issuedBy: course.organizationName,
        certificateDownloadUrl: `https://navigator.guap.ru/certificates/${certId}.pdf`,
        earnedAt: new Date().toISOString(),
        progressPercent: 100,
      });
    }
    advanceRoadmapByCategory(studentId, 'TRIAL');
  } else {
    state.status = 'IN_PROGRESS';
  }

  return {
    ...lesson,
    checklistItems: lesson.checklistItems?.map((c) => ({ ...c })),
    isCompleted: true,
  };
}

/**
 * Explicitly enrolls active student into a course/trial (sets IN_PROGRESS if NOT_STARTED).
 */
export async function enrollStudentInTrial(trialId: string): Promise<ProfessionalTrial> {
  const db = getMockDb();
  const course = db.courses.find((c) => c.id === trialId);
  if (!course) {
    throw new ApiError({
      code: 'NOT_FOUND',
      message: 'Профпроба не найдена',
      statusCode: 404,
    });
  }
  const studentId = getActiveStudentId();
  const state = getOrInitStudentTrialProgress(studentId, course.id);
  if (state.status === 'NOT_STARTED') {
    state.status = 'IN_PROGRESS';
  }
  return hydrateTrialForStudent(course, studentId);
}

export const mockEducationRepository: EducationRepository = {
  async listTrials(params: TrialsFilterParams): Promise<PaginatedResult<ProfessionalTrial>> {
    const db = getMockDb();
    const studentId = getActiveStudentId();

    const latestResult = [...db.diagnosticResults]
      .reverse()
      .find((res) => res.studentId === studentId);
    const recommendedIds = new Set(latestResult?.recommendedTrialIds ?? []);

    const trials = db.courses
      .filter((course) => course.status === 'PUBLISHED')
      .filter((course) => (params.level ? course.level === params.level : true))
      .filter((course) =>
        params.organizationId ? course.organizationId === params.organizationId : true,
      )
      .filter((course) =>
        params.skillTag
          ? course.skillTags.some((t) => t.toLowerCase() === params.skillTag?.toLowerCase())
          : true,
      )
      .filter((course) => (params.onlyRecommended ? recommendedIds.has(course.id) : true))
      .map((course) => hydrateTrialForStudent(course, studentId));

    return paginateItems(
      trials,
      params,
      (item, q) =>
        item.title.toLowerCase().includes(q) ||
        item.shortDescription.toLowerCase().includes(q) ||
        item.organizationName.toLowerCase().includes(q),
    );
  },

  async getTrialDetail(trialId: string): Promise<{
    trial: ProfessionalTrial;
    lessons: Lesson[];
  }> {
    const db = getMockDb();
    const course = db.courses.find((c) => c.id === trialId);
    if (!course) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Профпроба не найдена',
        statusCode: 404,
      });
    }

    const studentId = getActiveStudentId();
    const state = getOrInitStudentTrialProgress(studentId, course.id);
    const rawLessons = db.lessonsByCourseId[course.id] ?? [];

    const lessons: Lesson[] = rawLessons
      .slice()
      .sort((a, b) => a.order - b.order)
      .map((lesson) => ({
        ...lesson,
        checklistItems: lesson.checklistItems?.map((c) => ({ ...c })),
        isCompleted: state.completedLessonIds.includes(lesson.id),
      }));

    return {
      trial: hydrateTrialForStudent(course, studentId),
      lessons,
    };
  },

  async completeLesson(trialId: string, lessonId: string): Promise<Lesson> {
    const studentId = getActiveStudentId();
    return markLessonCompletedForStudent(studentId, trialId, lessonId);
  },

  async getAssignment(assignmentId: string): Promise<Assignment> {
    const db = getMockDb();
    const assignment = db.assignments.find((a) => a.id === assignmentId);
    if (!assignment) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Практическое задание не найдено',
        statusCode: 404,
      });
    }
    return {
      ...assignment,
      rubric: assignment.rubric.map((r) => ({ ...r })),
    };
  },

  async submitAutoTest(
    assignmentId: string,
    answers: Record<string, string[]>,
  ): Promise<AssignmentSubmission> {
    const db = getMockDb();
    const assignment = db.assignments.find((a) => a.id === assignmentId);
    if (!assignment) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Автотест не найден',
        statusCode: 404,
      });
    }

    const studentId = getActiveStudentId();
    const studentUser = db.users.find((u) => u.id === studentId);
    const trialState = getOrInitStudentTrialProgress(studentId, assignment.courseId);
    if (trialState.status === 'NOT_STARTED') {
      trialState.status = 'IN_PROGRESS';
    }

    const answerKey = db.autoTestAnswerKeys[assignmentId];
    let ratio = 1;
    if (answerKey) {
      const keys = Object.keys(answerKey);
      let correct = 0;
      for (const qKey of keys) {
        const expected = [...(answerKey[qKey] ?? [])].sort().join(',');
        const actual = [...(answers[qKey] ?? [])].sort().join(',');
        if (expected === actual) {
          correct += 1;
        }
      }
      ratio = keys.length > 0 ? correct / keys.length : 1;
    } else {
      ratio = Object.keys(answers).length > 0 ? 1 : 0;
    }

    const totalScore = Math.round(assignment.maxScore * ratio);
    const passed = totalScore >= assignment.passingScore;
    const nowIso = new Date().toISOString();

    const prevAttempts = db.submissions.filter(
      (s) => s.assignmentId === assignmentId && s.studentId === studentId,
    ).length;

    const rubricScores: RubricScore[] = assignment.rubric.map((crit) => ({
      criterionId: crit.id,
      score: Math.round(crit.maxScore * ratio),
      comment: passed
        ? 'Критерий автотеста выполнен успешно.'
        : 'Рекомендуется повторить теоретический материал урока.',
    }));

    const submission: AssignmentSubmission = {
      id: nextMockId('sub'),
      assignmentId,
      studentId,
      studentName: studentUser?.fullName ?? 'Ученик ГУАП',
      attemptNumber: prevAttempts + 1,
      textAnswer: `Автотест: ${Object.keys(answers).length} отв.`,
      attachmentUrls: [],
      status: passed ? 'ACCEPTED' : 'REVISION_REQUIRED',
      totalScore,
      rubricScores,
      feedbackComment: passed
        ? `Автотест пройден (${totalScore}/${assignment.maxScore} б.).`
        : `Набрано ${totalScore} из ${assignment.maxScore} б. Проходной порог: ${assignment.passingScore} б.`,
      submittedAt: nowIso,
      reviewedAt: nowIso,
    };

    db.submissions.unshift(submission);
    if (passed) {
      markLessonCompletedForStudent(studentId, assignment.courseId, assignment.lessonId);
    }

    return {
      ...submission,
      attachmentUrls: [...submission.attachmentUrls],
      rubricScores: submission.rubricScores.map((r) => ({ ...r })),
    };
  },

  async submitAssignment(
    assignmentId: string,
    input: AssignmentSubmissionInput,
  ): Promise<AssignmentSubmission> {
    const parsed = assignmentSubmissionSchema.safeParse(input);
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Добавьте решение задания',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const assignment = db.assignments.find((a) => a.id === assignmentId);
    if (!assignment) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Практическое задание не найдено',
        statusCode: 404,
      });
    }

    const studentId = getActiveStudentId();
    const studentUser = db.users.find((u) => u.id === studentId);
    const trialState = getOrInitStudentTrialProgress(studentId, assignment.courseId);
    if (trialState.status === 'NOT_STARTED') {
      trialState.status = 'IN_PROGRESS';
    }

    const prevAttempts = db.submissions.filter(
      (s) => s.assignmentId === assignmentId && s.studentId === studentId,
    ).length;
    const nowIso = new Date().toISOString();

    if (assignment.checkMode === 'AI_RUBRIC') {
      const textLen = parsed.data.textAnswer?.trim().length ?? 0;
      const qualityFactor = textLen >= 80 || parsed.data.attachmentUrls.length > 0 ? 0.88 : 0.72;
      const rubricScores: RubricScore[] = assignment.rubric.map((crit) => ({
        criterionId: crit.id,
        score: Math.round(crit.maxScore * qualityFactor),
        comment: `ИИ-проверка по критерию «${crit.title}»: аргументация раскрыта корректно.`,
      }));
      const totalScore = rubricScores.reduce((acc, item) => acc + item.score, 0);

      const aiSubmission: AssignmentSubmission = {
        id: nextMockId('sub'),
        assignmentId,
        studentId,
        studentName: studentUser?.fullName ?? 'Ученик ГУАП',
        attemptNumber: prevAttempts + 1,
        textAnswer: parsed.data.textAnswer,
        attachmentUrls: [...parsed.data.attachmentUrls],
        status: 'AI_SCORED',
        totalScore,
        rubricScores,
        feedbackComment:
          'ИИ-ассистент проверил работу по рубрике кафедры ГУАП. При несогласии с оценкой вы можете подать апелляцию преподавателю.',
        submittedAt: nowIso,
        reviewedAt: nowIso,
      };

      db.submissions.unshift(aiSubmission);
      if (totalScore >= assignment.passingScore) {
        markLessonCompletedForStudent(studentId, assignment.courseId, assignment.lessonId);
      }

      return {
        ...aiSubmission,
        attachmentUrls: [...aiSubmission.attachmentUrls],
        rubricScores: aiSubmission.rubricScores.map((r) => ({ ...r })),
      };
    }

    const manualSubmission: AssignmentSubmission = {
      id: nextMockId('sub'),
      assignmentId,
      studentId,
      studentName: studentUser?.fullName ?? 'Ученик ГУАП',
      attemptNumber: prevAttempts + 1,
      textAnswer: parsed.data.textAnswer,
      attachmentUrls: [...parsed.data.attachmentUrls],
      status: 'MANUAL_PENDING',
      rubricScores: [],
      submittedAt: nowIso,
    };

    db.submissions.unshift(manualSubmission);
    return {
      ...manualSubmission,
      attachmentUrls: [...manualSubmission.attachmentUrls],
      rubricScores: [],
    };
  },

  async appealAiResult(submissionId: string, reason: string): Promise<AssignmentSubmission> {
    const parsed = appealSubmissionSchema.safeParse({ reason });
    if (!parsed.success) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Укажите причину апелляции',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const submission = db.submissions.find((s) => s.id === submissionId);
    if (!submission) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Отправленная работа не найдена',
        statusCode: 404,
      });
    }

    submission.status = 'APPEALED';
    submission.appealReason = parsed.data.reason;
    return {
      ...submission,
      attachmentUrls: [...submission.attachmentUrls],
      rubricScores: submission.rubricScores.map((r) => ({ ...r })),
    };
  },

  async getSubmissionMessages(submissionId: string): Promise<SubmissionMessage[]> {
    const db = getMockDb();
    return db.submissionMessages
      .filter((m) => m.submissionId === submissionId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((m) => ({ ...m }));
  },

  async sendSubmissionMessage(submissionId: string, body: string): Promise<SubmissionMessage> {
    const trimmed = body.trim();
    if (!trimmed) {
      throw new ApiError({
        code: 'VALIDATION_ERROR',
        message: 'Введите текст сообщения',
        statusCode: 400,
      });
    }

    const db = getMockDb();
    const submission = db.submissions.find((s) => s.id === submissionId);
    if (!submission) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Работа не найдена',
        statusCode: 404,
      });
    }

    const currentUser = db.users.find((u) => u.id === db.currentUserId);
    const isReviewer = currentUser?.role === 'ORGANIZATION';
    const sender = isReviewer ? getActiveReviewerUser() : currentUser;

    const msg: SubmissionMessage = {
      id: nextMockId('smsg'),
      submissionId,
      senderId: sender?.id ?? submission.studentId,
      senderName: sender?.fullName ?? submission.studentName,
      senderRole: isReviewer ? 'TEACHER_REVIEWER' : 'STUDENT',
      body: trimmed,
      createdAt: new Date().toISOString(),
    };

    db.submissionMessages.push(msg);
    return { ...msg };
  },
};
