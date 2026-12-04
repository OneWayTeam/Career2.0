import {
  Body,
  Controller,
  Delete,
  Get,
  MessageEvent,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  Res,
  Sse,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { Observable } from 'rxjs';
import {
  AuthenticatedUser,
  CurrentUser,
  OrgMembershipGuard,
  OrgSubRoles,
  RequestWithUser,
  Roles,
  RolesGuard,
  ZodValidationPipe,
} from '../../common';
import {
  ChatRequestDto,
  chatRequestSchema,
  CreateConversationDto,
  createConversationSchema,
  StreamChatQueryDto,
  streamChatQuerySchema,
  TestAiGradingDto,
  testAiGradingSchema,
} from './ai.dto';
import { AiGradingService } from './ai-grading.service';
import { AiService } from './ai.service';

@Controller('ai')
@UseGuards(RolesGuard)
@Roles('STUDENT', 'PLATFORM_ADMIN')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('conversations')
  async listConversations(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.listConversations(user.id);
  }

  @Post('conversations')
  async createConversation(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createConversationSchema)) dto: CreateConversationDto,
  ) {
    return this.aiService.createConversation(user.id, dto);
  }

  @Get('conversations/:id')
  async getConversation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.aiService.getConversation(user.id, id);
  }

  @Delete('conversations/:id')
  async deleteConversation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.aiService.deleteConversation(user.id, id);
  }

  @Post('chat')
  async chat(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(chatRequestSchema)) dto: ChatRequestDto,
    @Req() req: RequestWithUser,
  ) {
    return this.aiService.chat(user.id, dto, req.correlationId);
  }

  @Sse('chat/stream')
  streamChatGet(
    @CurrentUser() user: AuthenticatedUser,
    @Query(new ZodValidationPipe(streamChatQuerySchema)) query: StreamChatQueryDto,
    @Req() req: RequestWithUser,
  ): Observable<MessageEvent> {
    return new Observable<MessageEvent>((subscriber) => {
      void (async () => {
        try {
          for await (const event of this.aiService.streamChat(user.id, query, req.correlationId)) {
            subscriber.next({ type: event.type, data: event.data });
          }
          subscriber.complete();
        } catch (error) {
          subscriber.error(error);
        }
      })();
    });
  }

  @Post('chat/stream')
  async streamChatPost(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(chatRequestSchema)) dto: ChatRequestDto,
    @Req() req: RequestWithUser,
    @Res() res: Response,
  ): Promise<void> {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      for await (const event of this.aiService.streamChat(user.id, dto, req.correlationId)) {
        res.write(`event: ${event.type}\ndata: ${JSON.stringify(event.data)}\n\n`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Streaming error';
      res.write(`event: error\ndata: ${JSON.stringify({ message })}\n\n`);
    } finally {
      res.end();
    }
  }

  @Get('skill-plan')
  async getSkillPlan(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.getSkillPlan(user.id);
  }

  @Get('usage')
  async getUsage(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.getUsage(user.id);
  }

  @Get('memory')
  async getMemory(@CurrentUser() user: AuthenticatedUser) {
    return this.aiService.getMemory(user.id);
  }

  @Delete('memory/:factId')
  async deleteMemory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('factId', ParseUUIDPipe) factId: string,
  ) {
    return this.aiService.deleteMemory(user.id, factId);
  }
}

@Controller('org/:orgId/assignments')
@UseGuards(OrgMembershipGuard)
export class OrgAiGradingController {
  constructor(private readonly aiGradingService: AiGradingService) {}

  @Post(':id/test-ai-grading')
  @OrgSubRoles('METHODIST', 'ORG_ADMIN')
  async testAiGrading(
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('id', ParseUUIDPipe) assignmentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(testAiGradingSchema)) dto: TestAiGradingDto,
    @Req() req: RequestWithUser,
  ) {
    return this.aiGradingService.testAiGradingDryRun(
      orgId,
      assignmentId,
      dto,
      user.id,
      req.correlationId,
    );
  }
}
