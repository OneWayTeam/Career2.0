import { ApiError, type DiagnosticsRepository } from '@career-nav/api-contracts';
import {
  evaluateAdaptiveStep,
  scoreDiagnosticAttempt,
  type AdaptiveDiagnosticState,
} from '@career-nav/domain';
import type {
  Diagnostic,
  DiagnosticAnswer,
  DiagnosticAttempt,
  DiagnosticQuestion,
  DiagnosticResult,
} from '@career-nav/shared-types';
import { getActiveStudentId, getMockDb, nextMockId } from './seedData';
import { advanceRoadmapByCategory } from './studentRepo';

function cloneQuestion(q: DiagnosticQuestion): DiagnosticQuestion {
  return {
    ...q,
    options: q.options?.map((opt) => ({
      ...opt,
      weightMap: { ...opt.weightMap },
    })),
  };
}

function cloneAttempt(attempt: DiagnosticAttempt): DiagnosticAttempt {
  return {
    ...attempt,
    answers: attempt.answers.map((a) => ({
      ...a,
      selectedOptionIds: a.selectedOptionIds ? [...a.selectedOptionIds] : undefined,
    })),
  };
}

function cloneResult(result: DiagnosticResult): DiagnosticResult {
  return {
    ...result,
    recommendedSpecialtyIds: [...result.recommendedSpecialtyIds],
    recommendedTrialIds: [...result.recommendedTrialIds],
    skillProfile: {
      ...result.skillProfile,
      hardSkills: result.skillProfile.hardSkills.map((h) => ({ ...h })),
      softSkills: result.skillProfile.softSkills.map((s) => ({ ...s })),
      dominantTracks: [...result.skillProfile.dominantTracks],
    },
  };
}

export const mockDiagnosticsRepository: DiagnosticsRepository = {
  async getActiveDiagnostic(): Promise<{
    diagnostic: Diagnostic;
    questions: DiagnosticQuestion[];
  }> {
    const db = getMockDb();
    const publishedQuestions = db.diagnosticQuestions
      .filter((q) => q.isPublished)
      .sort((a, b) => a.order - b.order)
      .map(cloneQuestion);

    return {
      diagnostic: {
        ...db.diagnostic,
        questionCount: publishedQuestions.length,
      },
      questions: publishedQuestions,
    };
  },

  async getCurrentAttempt(): Promise<DiagnosticAttempt | null> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const active = [...db.diagnosticAttempts]
      .reverse()
      .find(
        (att) =>
          att.studentId === studentId && (att.status === 'IN_PROGRESS' || att.status === 'PAUSED'),
      );
    return active ? cloneAttempt(active) : null;
  },

  async startAttempt(diagnosticId: string): Promise<DiagnosticAttempt> {
    const db = getMockDb();
    if (diagnosticId !== db.diagnostic.id) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Диагностический модуль не найден',
        statusCode: 404,
      });
    }

    const studentId = getActiveStudentId();
    const nowIso = new Date().toISOString();
    const attempt: DiagnosticAttempt = {
      id: nextMockId('att'),
      diagnosticId,
      studentId,
      status: 'IN_PROGRESS',
      currentQuestionIndex: 0,
      answers: [],
      startedAt: nowIso,
    };

    db.diagnosticAttempts.push(attempt);
    return cloneAttempt(attempt);
  },

  async saveAttemptProgress(attempt: DiagnosticAttempt): Promise<DiagnosticAttempt> {
    const db = getMockDb();
    const existingIndex = db.diagnosticAttempts.findIndex((item) => item.id === attempt.id);
    const saved = cloneAttempt(attempt);

    if (existingIndex >= 0) {
      db.diagnosticAttempts[existingIndex] = saved;
    } else {
      db.diagnosticAttempts.push(saved);
    }

    return cloneAttempt(saved);
  },

  async submitAttempt(attemptId: string): Promise<DiagnosticResult> {
    const db = getMockDb();
    const attempt = db.diagnosticAttempts.find((item) => item.id === attemptId);
    if (!attempt) {
      throw new ApiError({
        code: 'NOT_FOUND',
        message: 'Попытка диагностики не найдена',
        statusCode: 404,
      });
    }

    const nowIso = new Date().toISOString();
    attempt.status = 'COMPLETED';
    attempt.completedAt = nowIso;

    const allPublishedQuestions = [
      ...db.diagnosticQuestions,
      ...db.adaptiveDiagnosticQuestions,
    ].filter((q) => q.isPublished);
    const preliminary = scoreDiagnosticAttempt({
      attemptId: attempt.id,
      studentId: attempt.studentId,
      questions: allPublishedQuestions,
      answers: attempt.answers,
      specialties: db.specialties,
      nowIso,
    });

    const topSkillsSet = new Set(
      preliminary.skillProfile.dominantTracks.map((track) => track.toLowerCase()),
    );
    const matchedTrials = db.courses
      .filter((c) => c.status === 'PUBLISHED')
      .sort((a, b) => {
        const aHits = a.skillTags.filter((tag) => topSkillsSet.has(tag.toLowerCase())).length;
        const bHits = b.skillTags.filter((tag) => topSkillsSet.has(tag.toLowerCase())).length;
        return bHits - aHits;
      })
      .slice(0, 3)
      .map((c) => c.id);

    const finalResult: DiagnosticResult = {
      ...preliminary,
      recommendedTrialIds: matchedTrials,
    };

    db.diagnosticResults.push(finalResult);
    advanceRoadmapByCategory(attempt.studentId, 'DIAGNOSTIC');

    const hasMilestone = db.achievements.some(
      (ach) => ach.studentId === attempt.studentId && ach.type === 'DIAGNOSTIC_MILESTONE',
    );
    if (!hasMilestone) {
      db.achievements.unshift({
        id: nextMockId('ach'),
        studentId: attempt.studentId,
        type: 'DIAGNOSTIC_MILESTONE',
        title: 'Цифровой профиль компетенций сформирован',
        subtitle: 'Успешно завершена профориентационная диагностика ГУАП',
        issuedBy: 'Карьерный навигатор ГУАП',
        earnedAt: nowIso,
        progressPercent: 100,
      });
    }

    return cloneResult(finalResult);
  },

  async getLatestResult(): Promise<DiagnosticResult | null> {
    const db = getMockDb();
    const studentId = getActiveStudentId();
    const latest = [...db.diagnosticResults].reverse().find((res) => res.studentId === studentId);
    return latest ? cloneResult(latest) : null;
  },
};

export interface AdaptiveStepPayload {
  attempt: DiagnosticAttempt;
  state: AdaptiveDiagnosticState;
  nextQuestion: DiagnosticQuestion | null;
}

export async function getAdaptiveQuestionBank(): Promise<DiagnosticQuestion[]> {
  const db = getMockDb();
  return db.adaptiveDiagnosticQuestions
    .filter((q) => q.isPublished)
    .sort((a, b) => a.order - b.order)
    .map(cloneQuestion);
}

export async function getAdaptiveState(attemptId: string): Promise<AdaptiveStepPayload> {
  const db = getMockDb();
  const attempt = db.diagnosticAttempts.find((item) => item.id === attemptId);
  if (!attempt) {
    throw new ApiError({
      code: 'NOT_FOUND',
      message: 'Попытка диагностики не найдена',
      statusCode: 404,
    });
  }

  const publishedQuestions = db.adaptiveDiagnosticQuestions
    .filter((q) => q.isPublished)
    .sort((a, b) => a.order - b.order);

  const state = evaluateAdaptiveStep(publishedQuestions, attempt.answers);
  const nextQuestion = state.nextQuestionId
    ? (publishedQuestions.find((q) => q.id === state.nextQuestionId) ?? null)
    : null;

  return {
    attempt: cloneAttempt(attempt),
    state,
    nextQuestion: nextQuestion ? cloneQuestion(nextQuestion) : null,
  };
}

export async function submitAdaptiveAnswer(
  attemptId: string,
  answer: DiagnosticAnswer,
): Promise<AdaptiveStepPayload> {
  const db = getMockDb();
  const attempt = db.diagnosticAttempts.find((item) => item.id === attemptId);
  if (!attempt) {
    throw new ApiError({
      code: 'NOT_FOUND',
      message: 'Попытка диагностики не найдена',
      statusCode: 404,
    });
  }

  const sanitizedAnswer: DiagnosticAnswer = {
    questionId: answer.questionId,
    selectedOptionIds: answer.selectedOptionIds ? [...answer.selectedOptionIds] : undefined,
    scaleValue: answer.scaleValue,
    answeredAt: answer.answeredAt || new Date().toISOString(),
  };

  const existingIdx = attempt.answers.findIndex((a) => a.questionId === sanitizedAnswer.questionId);
  if (existingIdx >= 0) {
    attempt.answers[existingIdx] = sanitizedAnswer;
  } else {
    attempt.answers.push(sanitizedAnswer);
  }
  attempt.currentQuestionIndex = attempt.answers.length;
  attempt.status = 'IN_PROGRESS';

  return getAdaptiveState(attemptId);
}
