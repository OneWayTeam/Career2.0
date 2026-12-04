import { Module } from '@nestjs/common';
import {
  FallbackMockAdapter,
  GeminiAdapter,
  GigaChatAdapter,
  LlmProviderRegistry,
  OpenAiAdapter,
} from '../../integrations/llm';
import { AiController, OrgAiGradingController } from './ai.controller';
import { AiGradingService } from './ai-grading.service';
import { AiPromptService } from './ai-prompt.service';
import { AiSafetyService } from './ai-safety.service';
import { AiService } from './ai.service';
import { AiToolsService } from './ai-tools.service';
import { StudentContextBuilder } from './student-context.builder';

@Module({
  controllers: [AiController, OrgAiGradingController],
  providers: [
    OpenAiAdapter,
    GeminiAdapter,
    GigaChatAdapter,
    FallbackMockAdapter,
    LlmProviderRegistry,
    StudentContextBuilder,
    AiSafetyService,
    AiPromptService,
    AiToolsService,
    AiGradingService,
    AiService,
  ],
  exports: [AiService, AiGradingService, LlmProviderRegistry, AiToolsService],
})
export class AiModule {}
