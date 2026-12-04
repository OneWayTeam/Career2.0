# ADR-005: Repository Pattern & Stateful Mock Layer for Seamless Backend Swap

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** В Phase 2–3 мобильное приложение Career Navigator 2.0 разрабатывается и тестируется с полной бизнес-логикой всех 4 ролей до финального подключения production-бэкенда (Phase 4). При этом по `ANTI_SLOP_RULES.md` запрещены «мёртвые кнопки», фейковые хардкодные `setTimeout` прямо в экранах и нереалистичные заглушки (`Lorem ipsum`).

## Decision

1. Определить все операции с данными через **строгие интерфейсы `Repository`** в `@career-nav/api-contracts` (`AuthRepository`, `StudentRepository`, `TrialsRepository`, `CatalogAndCareerRepository`, `AiNavigatorRepository`, `ParentRepository`, `OrganizationRepository`, `AdminRepository`, `NotificationRepository`).
2. Передавать конкретную реализацию через `RepositoryProvider` (Dependency Injection) в корне приложения, выбирая источник по переменной `EXPO_PUBLIC_DATA_SOURCE=mock | api`.
3. Реализовать **`MockRepositories`** как **stateful in-memory слой** с реалистичными русскоязычными seed-данными ГУАП (институты, специальности `09.02.07`, `09.03.01`, `10.05.03`, профпробы, работодатели Санкт-Петербурга, все 4 роли и 5 подролей). Все мутации реально обновляют состояние в памяти и валидируются теми же Zod-схемами, что и реальный API.
4. Ни один UI-экран не вызывает `fetch` и не знает, работает ли он с `MockRepository` или `HttpRepository`.

## Alternatives Considered

1. **MSW (Mock Service Worker) в React Native:** нестабильная работа перехвата сети в Hermes/Expo на Windows и Android, дополнительная сложность отладки.
2. **Хардкод массивов прямо в экранах:** нарушает архитектуру, делает невозможным тестирование мутаций и требует переписывания всех экранов при подключении backend.

## Consequences

- **Плюсы:** бесшовный переход на реальный REST API заменой провайдера в одном файле; 100% живые сквозные сценарии (например, студент отправляет работу -> `TEACHER_REVIEWER` проверяет -> студент видит фидбек; студент генерирует код -> `PARENT` привязывает ребёнка); удобная симуляция `Empty`, `Error` и `Offline` состояний для QA.
- **Минусы:** требуется поддерживать актуальность seed-данных при расширении DTO в `@career-nav/api-contracts`.
