# ADR-B04: Мульти-провайдерный AI-модуль («Нави» и AI-проверка рубрик)

- **Статус:** Accepted
- **Дата:** 2026-12-04
- **Контекст:** Платформа использует LLM в двух критичных сценариях: (1) диалоговый ИИ-навигатор «Нави» с контекстом профиля студента, долговременной памятью, tool calling и структурированным планом действий; (2) автоматизированная проверка практических работ по рубрикам (`AI_RUBRIC`). Требуется независимость от одного вендора LLM (OpenAI / Anthropic / GigaChat / YandexGPT / локальный OpenAI-compatible), предсказуемая работа в CI/dev без внешних ключей, контроль квот и защита от небезопасного контента.

## Решение

Реализовать `AiModule` через **Strategy / Provider Registry Pattern**:

1. **Единый интерфейс `LlmProviderAdapter`:**
   - Методы `generateChat(request)` и `generateStructuredJson<T>(request, zodSchema)` с таймаутами, retry (exponential backoff на 429/5xx) и circuit breaker.
   - Реализации: `OpenAiCompatibleAdapter` (покрывает OpenAI, OpenRouter, локальные vLLM/Ollama), `AnthropicAdapter`, `GigaChatAdapter` (РФ-контур/152-ФЗ), и детерминированный `MockAiProvider` (включается по `AI_PROVIDER=mock` для локальной разработки и E2E-тестов без API-ключей).
2. **Версионированные промпты (`ai_prompt_templates`) и валидация выходов:**
   - Системные промпты и `model_config` хранятся в PostgreSQL и управляются без деплоя.
   - Все структурированные ответы (`structuredPlan` для «Нави» и `rubricScores[]` для проверки работ) валидируются Zod-схемами; при невалидном JSON выполняется 1 repair-попытка, после чего задача переводится в безопасный fallback (`MANUAL_PENDING` для работы).
3. **Асинхронная AI-проверка работ:**
   - `POST /api/v1/assignments/:id/submissions` для `AI_RUBRIC` не блокирует HTTP-поток: создаёт `assignment_submissions (AI_PENDING)` и `ai_grading_jobs (QUEUED)`, ставит задачу в BullMQ очередь `ai-grading` и возвращает `202 Accepted`.
4. **Безопасность, память и наблюдаемость:**
   - Перед отправкой в LLM выполняется PII-redaction и safety-проверка (prompt injection / запрещённый контент) с записью в `ai_safety_events`.
   - Каждый вызов фиксируется в `ai_usage_logs` (токены, latency, estimated cost, provider, model, correlationId) и отображается в `AdminAiMonitorScreen`.
   - Дневные и минутные квоты контролируются через Redis + `system_settings`.

## Альтернативы и почему отклонены

- **Жёсткая привязка к SDK одного провайдера (только OpenAI):** высокий риск блокировок, недоступности в РФ-контуре и сложности тестирования в CI.
- **Синхронная AI-проверка в HTTP-запросе:** таймауты мобильных клиентов (15–45с генерации) и риск дублирования проверок при сетевых повторах.

## Последствия

- Приложение полностью работоспособно локально и в CI через `MockAiProvider`, а в production переключается на целевой LLM-провайдер через переменные окружения / `feature_flags`.
