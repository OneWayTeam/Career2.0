import { z } from 'zod';

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(255).optional(),
});

export type CreateConversationDto = z.infer<typeof createConversationSchema>;

export const chatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1, 'Message cannot be empty').max(4000),
  preferredProvider: z.enum(['openai', 'gemini', 'gigachat', 'mock']).optional(),
});

export type ChatRequestDto = z.infer<typeof chatRequestSchema>;

export const streamChatQuerySchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(4000),
  preferredProvider: z.enum(['openai', 'gemini', 'gigachat', 'mock']).optional(),
});

export type StreamChatQueryDto = z.infer<typeof streamChatQuerySchema>;

export const testAiGradingSchema = z.object({
  sampleAnswer: z.string().trim().min(1, 'Sample answer is required').max(15000),
  customSystemPrompt: z.string().trim().max(4000).optional(),
  preferredProvider: z.enum(['openai', 'gemini', 'gigachat', 'mock']).optional(),
});

export type TestAiGradingDto = z.infer<typeof testAiGradingSchema>;

export const appealSubmissionSchema = z.object({
  reason: z.string().trim().min(5, 'Appeal reason must be at least 5 characters').max(2000),
});

export type AppealSubmissionDto = z.infer<typeof appealSubmissionSchema>;

export const aiGradingCriterionOutputSchema = z.object({
  criterionId: z.string().min(1),
  score: z.number().finite(),
  comment: z.string().max(2000).default(''),
});

export const aiGradingLlmOutputSchema = z.object({
  scores: z.array(aiGradingCriterionOutputSchema).min(1),
  totalScore: z.number().finite().optional(),
  overallFeedback: z.string().min(1).max(4000),
  strengths: z.array(z.string().max(500)).max(10).optional().default([]),
  improvements: z.array(z.string().max(500)).max(10).optional().default([]),
});

export type AiGradingLlmOutput = z.infer<typeof aiGradingLlmOutputSchema>;
