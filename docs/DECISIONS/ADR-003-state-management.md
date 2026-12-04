# ADR-003: State Management Strategy (TanStack Query v5 + Zustand + RHF/Zod)

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** Приложение сочетает большое количество серверных данных (каталоги специальностей, профпроб, вакансий, очереди проверок, реестры поступлений, журнал аудита) с чувствительным клиентским состоянием (сессия, роль/подроль, тема, локальный черновик диагностики, UI-фильтры) и сложными формами (онбординг, редактор курсов/рубрик, заявка организации, 2FA).

## Decision

Разделить управление состоянием строго по его природе на 3 специализированных инструмента:
1. **Server State -> TanStack Query v5 (`@tanstack/react-query`):** все асинхронные данные из репозиториев (`useQuery`, `useInfiniteQuery`, `useMutation`), единая фабрика `queryKeys`, фоновое обновление, оптимистичные апдейты, offline-кэширование через AsyncStorage persister и автоматическая очистка кэша (`queryClient.clear()`) при logout или смене роли.
2. **Client / App State -> Zustand v5:** минимальные атомарные сторы (`authStore`, `themeStore`, `diagnosticDraftStore`, `uiStore`) без boilerplate Redux.
3. **Form State -> React Hook Form + `@hookform/resolvers/zod`:** неконтролируемые/оптимизированные формы с валидацией через общие схемы из `@career-nav/shared-validation`.

## Alternatives Considered

1. **Redux Toolkit + RTK Query:** избыточный boilerplate для клиентского состояния и привязка серверного слоя к `fetchBaseQuery`, что усложняет чистый Repository-интерфейс (Mock vs HTTP).
2. **Только React Context:** вызывает каскадные ререндеры на мобильных устройствах и не решает задачи кэширования, дедупликации запросов и ретраев.

## Consequences

- **Плюсы:** чёткая граница между серверным и клиентским состоянием; минимальные ререндеры на Android/iOS; переиспользование `queryKeys` и Zod-схем между Mobile и будущим Web; простое тестирование хуков.
- **Минусы:** дисциплина команды не дублировать серверные данные внутри Zustand-сторов (контролируется код-ревью).
