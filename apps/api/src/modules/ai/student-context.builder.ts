import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

export interface SafeStudentContext {
  studentId: string;
  isMinor: boolean;
  educationStage: string;
  gradeOrCourse: string | null;
  city: string | null;
  gpaOrExamScore: number;
  enrollmentStatus: string;
  xp: number;
  level: number;
  interests: string[];
  diagnostic: {
    summary: string;
    dominantTracks: unknown;
    scoresSnapshot: unknown;
    recommendedSpecialtyIds: string[];
    calculatedAt: string;
  } | null;
  skills: {
    hardSkills: unknown;
    softSkills: unknown;
    dominantTracks: unknown;
  } | null;
  admissionSnapshots: Array<{
    specialtyCode: string;
    specialtyTitle: string;
    baseGrade: string;
    fundingType: string;
    examScore: number;
    status: string;
  }>;
  trials: Array<{
    courseId: string;
    title: string;
    isProTrial: boolean;
    status: string;
    progressPercent: number;
  }>;
  recentEvaluations: Array<{
    assignmentTitle: string;
    status: string;
    totalScore: number | null;
    maxScore: number;
    feedbackComment: string | null;
  }>;
  roadmap: {
    goalTitle: string;
    goalSpecialtyCode: string | null;
    completionPercent: number;
    activeSteps: string[];
    completedCount: number;
    totalCount: number;
  } | null;
  laborMarketSummary: {
    region: string;
    snapshotDate: string;
    topDemandTracks: unknown;
  } | null;
  memoryFacts: Array<{
    key: string;
    value: string;
    confidence: number;
  }>;
  recentMessages: Array<{
    sender: string;
    content: string;
  }>;
}

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_PATTERN = /(?:\+7|8)[\s\-()]*(?:\d[\s\-()]*){10}/g;
const PASSPORT_PATTERN = /\b\d{4}\s?\d{6}\b/g;

export function stripSensitivePiiText(text: string): string {
  return text
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]')
    .replace(PHONE_PATTERN, '[REDACTED_PHONE]')
    .replace(PASSPORT_PATTERN, '[REDACTED_ID]');
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => stripSensitivePiiText(item).slice(0, 120));
}

@Injectable()
export class StudentContextBuilder {
  constructor(private readonly prisma: PrismaService) {}

  async buildContext(studentId: string, conversationId?: string): Promise<SafeStudentContext> {
    const [
      profile,
      latestDiagnostic,
      skillProfile,
      enrollmentRequests,
      courseEnrollments,
      recentSubmissions,
      roadmap,
      marketSnapshot,
      memories,
      recentMessages,
    ] = await Promise.all([
      this.prisma.studentProfile.findUnique({
        where: { userId: studentId },
        select: {
          userId: true,
          isMinor: true,
          educationStage: true,
          gradeOrCourse: true,
          city: true,
          gpaOrExamScore: true,
          interests: true,
          enrollmentStatus: true,
          xp: true,
          level: true,
        },
      }),
      this.prisma.diagnosticResult.findFirst({
        where: { studentId },
        orderBy: { calculatedAt: 'desc' },
        select: {
          summary: true,
          dominantTracks: true,
          scoresSnapshot: true,
          recommendedSpecialtyIds: true,
          calculatedAt: true,
        },
      }),
      this.prisma.studentSkillProfile.findUnique({
        where: { studentId },
        select: {
          hardSkills: true,
          softSkills: true,
          dominantTracks: true,
        },
      }),
      this.prisma.enrollmentRequest.findMany({
        where: { studentId },
        orderBy: { submittedAt: 'desc' },
        take: 3,
        select: {
          baseGrade: true,
          fundingType: true,
          examScore: true,
          status: true,
          specialty: {
            select: { code: true, title: true },
          },
        },
      }),
      this.prisma.courseEnrollment.findMany({
        where: { studentId },
        orderBy: { updatedAt: 'desc' },
        take: 8,
        select: {
          courseId: true,
          status: true,
          progressPercent: true,
          course: {
            select: { title: true, isProTrial: true },
          },
        },
      }),
      this.prisma.assignmentSubmission.findMany({
        where: { studentId },
        orderBy: { submittedAt: 'desc' },
        take: 5,
        select: {
          status: true,
          totalScore: true,
          feedbackComment: true,
          assignment: {
            select: { title: true, maxScore: true },
          },
        },
      }),
      this.prisma.careerRoadmap.findUnique({
        where: { studentId },
        select: {
          currentGoalTitle: true,
          completionPercent: true,
          currentGoalSpecialty: {
            select: { code: true },
          },
          steps: {
            orderBy: { orderIndex: 'asc' },
            select: { title: true, status: true },
          },
        },
      }),
      this.prisma.marketAnalyticsSnapshot.findFirst({
        orderBy: { snapshotDate: 'desc' },
        select: {
          region: true,
          snapshotDate: true,
          topDemandTracks: true,
        },
      }),
      this.prisma.aiUserMemory.findMany({
        where: { studentId },
        orderBy: { updatedAt: 'desc' },
        take: 15,
        select: {
          memoryKey: true,
          memoryValue: true,
          confidence: true,
        },
      }),
      conversationId
        ? this.prisma.aiMessage.findMany({
            where: { conversationId },
            orderBy: { createdAt: 'desc' },
            take: 10,
            select: {
              sender: true,
              content: true,
            },
          })
        : Promise.resolve([]),
    ]);

    return {
      studentId,
      isMinor: profile?.isMinor ?? false,
      educationStage: profile?.educationStage ?? 'SCHOOL_10_11',
      gradeOrCourse: profile?.gradeOrCourse ?? null,
      city: profile?.city ?? null,
      gpaOrExamScore: profile ? Number(profile.gpaOrExamScore) : 0,
      enrollmentStatus: profile?.enrollmentStatus ?? 'NOT_APPLIED',
      xp: profile?.xp ?? 0,
      level: profile?.level ?? 1,
      interests: toStringArray(profile?.interests),
      diagnostic: latestDiagnostic
        ? {
            summary: stripSensitivePiiText(latestDiagnostic.summary).slice(0, 600),
            dominantTracks: latestDiagnostic.dominantTracks,
            scoresSnapshot: latestDiagnostic.scoresSnapshot,
            recommendedSpecialtyIds: toStringArray(latestDiagnostic.recommendedSpecialtyIds),
            calculatedAt: latestDiagnostic.calculatedAt.toISOString(),
          }
        : null,
      skills: skillProfile
        ? {
            hardSkills: skillProfile.hardSkills,
            softSkills: skillProfile.softSkills,
            dominantTracks: skillProfile.dominantTracks,
          }
        : null,
      admissionSnapshots: enrollmentRequests.map((req) => ({
        specialtyCode: req.specialty.code,
        specialtyTitle: req.specialty.title,
        baseGrade: req.baseGrade,
        fundingType: req.fundingType,
        examScore: Number(req.examScore),
        status: req.status,
      })),
      trials: courseEnrollments.map((ce) => ({
        courseId: ce.courseId,
        title: ce.course.title,
        isProTrial: ce.course.isProTrial,
        status: ce.status,
        progressPercent: ce.progressPercent,
      })),
      recentEvaluations: recentSubmissions.map((sub) => ({
        assignmentTitle: sub.assignment.title,
        status: sub.status,
        totalScore: sub.totalScore !== null ? Number(sub.totalScore) : null,
        maxScore: Number(sub.assignment.maxScore),
        feedbackComment: sub.feedbackComment
          ? stripSensitivePiiText(sub.feedbackComment).slice(0, 300)
          : null,
      })),
      roadmap: roadmap
        ? {
            goalTitle: roadmap.currentGoalTitle,
            goalSpecialtyCode: roadmap.currentGoalSpecialty?.code ?? null,
            completionPercent: roadmap.completionPercent,
            activeSteps: roadmap.steps
              .filter((s) => s.status === 'ACTIVE')
              .map((s) => s.title)
              .slice(0, 3),
            completedCount: roadmap.steps.filter((s) => s.status === 'COMPLETED').length,
            totalCount: roadmap.steps.length,
          }
        : null,
      laborMarketSummary: marketSnapshot
        ? {
            region: marketSnapshot.region,
            snapshotDate: marketSnapshot.snapshotDate.toISOString().slice(0, 10),
            topDemandTracks: marketSnapshot.topDemandTracks,
          }
        : null,
      memoryFacts: memories.map((m) => ({
        key: m.memoryKey,
        value: stripSensitivePiiText(m.memoryValue).slice(0, 300),
        confidence: Number(m.confidence),
      })),
      recentMessages: [...recentMessages].reverse().map((msg) => ({
        sender: msg.sender,
        content: stripSensitivePiiText(msg.content).slice(0, 800),
      })),
    };
  }

  formatContextForPrompt(context: SafeStudentContext): string {
    const payload = {
      isMinor: context.isMinor,
      educationStage: context.educationStage,
      gradeOrCourse: context.gradeOrCourse,
      city: context.city,
      gpaOrExamScore: context.gpaOrExamScore,
      enrollmentStatus: context.enrollmentStatus,
      xp: context.xp,
      level: context.level,
      interests: context.interests,
      diagnostic: context.diagnostic
        ? {
            summary: context.diagnostic.summary.slice(0, 320),
            dominantTracks: context.diagnostic.dominantTracks,
            recommendedSpecialtyIds: context.diagnostic.recommendedSpecialtyIds.slice(0, 4),
          }
        : null,
      skills: context.skills,
      admissionSnapshots: context.admissionSnapshots.slice(0, 3),
      trials: context.trials.slice(0, 5),
      recentEvaluations: context.recentEvaluations.slice(0, 3),
      roadmap: context.roadmap,
      laborMarketSummary: context.laborMarketSummary,
      memoryFacts: context.memoryFacts.slice(0, 8),
    };
    return `КОНТЕКСТ ПРОФИЛЯ СТУДЕНТА (БЕЗ ПЕРСОНАЛЬНЫХ ДАННЫХ):\n${JSON.stringify(payload)}`;
  }
}
