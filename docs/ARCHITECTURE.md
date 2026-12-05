# Monorepo & System Architecture — Career Navigator 2.0

> **Связанные ADR:** [ADR-001-architecture.md](./DECISIONS/ADR-001-architecture.md), [ADR-004-design-system-and-theming.md](./DECISIONS/ADR-004-design-system-and-theming.md), [ADR-005-mock-repository-and-api-layer.md](./DECISIONS/ADR-005-mock-repository-and-api-layer.md)

---

## 1. Архитектурные принципы

1. **Single Source of Truth для Web и Mobile:** доменные модели, валидация, контракты API, бизнес-правила и токены дизайн-системы живут в общих пакетах и переиспользуются обеими платформами без копипасты.
2. **Никаких пустых «заглушечных» пакетов:** каждый пакет в `packages/` имеет чёткую границу ответственности, собственный `package.json`, строгий `tsconfig.json`, публичный `src/index.ts` и реальный код, используемый приложением.
3. **Инверсия зависимостей на границе данных:** UI и feature-хуки зависят только от типизированных интерфейсов `Repository` и `api-contracts`, а не от конкретной реализации сети или моков. Замена Mock Repositories на реальный backend происходит в одном месте (composition root).
4. **Строгий TypeScript и границы валидации:** `strict: true`, запрет `any` и `@ts-ignore`, обязательная валидация входящих DTO, форм и параметров deep links через Zod.
5. **Платформенная изоляция:** `packages/*` содержат **только платформенно-независимый TypeScript** (никакого `react-native`, `expo-*`, `next/*`, `window` или DOM API внутри shared packages).

---

## 2. Топология монорепозитория (`npm workspaces`)

Менеджер пакетов и воркспейсов: **`npm workspaces`** (`npm 10.9.8`, встроен в Node `v22.22.3`). Изначально рассматривался `pnpm` через Corepack, однако из-за системного ограничения прав записи Corepack в защищённый каталог `C:\Program Files\nodejs` на Windows (`EPERM`) монорепозиторий развёрнут на стандартных `npm workspaces` (`"workspaces": ["apps/*", "packages/*"]` в корневом `package.json`) с единым `package-lock.json`.

```text
navigate_mobile/
├── apps/
│   ├── mobile/                    # Expo + React Native + TypeScript strict (реализовано и протестировано)
│   └── web/                       # Next.js App Router (спроектировано в WEB_ARCHITECTURE.md, следующая фаза)
├── packages/
│   ├── design-tokens/             # @career-nav/design-tokens — палитра Light/Dark, типографика, spacing, radii, motion
│   ├── shared-types/              # @career-nav/shared-types — доменные сущности, enum ролей, брендированные ID
│   ├── shared-validation/         # @career-nav/shared-validation — Zod-схемы форм, DTO, deep links, согласий
│   ├── api-contracts/             # @career-nav/api-contracts — REST DTO, ApiError, Pagination, Repository-интерфейсы
│   └── domain/                    # @career-nav/domain — чистые доменные сервисы (RBAC, калькулятор СПО GPA, адаптивный скоринг, roadmap)
├── docs/                          # Проектная документация, аудит Figma, ADR, отчёт о тестировании
├── tsconfig.base.json             # Общие строгие настройки TypeScript для всех пакетов и приложений
├── eslint.config.mjs              # Единая flat-конфигурация ESLint + Anti-Slop правила
├── .prettierrc.json
├── package-lock.json
└── package.json                   # Корневая конфигурация npm workspaces и скрипты (typecheck, lint, test, format)
```

---

## 3. Назначение каждого пакета и граф зависимостей

### 3.1 Пакеты `packages/*`

| Пакет | Назначение | Что содержит | Зависимости |
| --- | --- | --- | --- |
| `@career-nav/design-tokens` | Единый источник визуальных токенов `Navigator v02` для Mobile (StyleSheet) и Web (CSS Variables / Tailwind) | Семантическая палитра Light + Dark (26 токенов), шкала типографики (13 стилей `Manrope` + `Inter`), spacing (`0..40` кратно 4), radii (`4/6/10/16`), длительности анимаций, touch-target константы | Нет внешних runtime-зависимостей |
| `@career-nav/shared-types` | Общий словарь типов домена, исключающий рассинхронизацию моделей между экранами, моками и API | Все доменные сущности из [DATA_MODEL.md](./DATA_MODEL.md), `UserRole`, `OrgSubRole`, `Permission`, статусы state machines (`EnrollmentStatus`, `SubmissionStatus`, `RoadmapNodeStatus`), брендированные ID (`UserId`, `OrgId` и др.) | Нет внешних runtime-зависимостей |
| `@career-nav/shared-validation` | Единые правила валидации на входе в приложение (формы, API-ответы, deep links) | Zod-схемы для Auth (вход, регистрация, 2FA оператора), онбординга студента (возраст, согласие, средний балл `2.00–5.00`), привязки родителя по коду (`6–8` символов), калькулятора СПО (`3.00–5.00`), форм методиста/админа, фильтров и ответов API | `zod`, `@career-nav/shared-types` |
| `@career-nav/api-contracts` | Контракт между клиентом и сервером, а также интерфейсы репозиториев | Request/Response DTO, `ApiSuccessResponse<T>` (`{ success, data, meta, correlationId }`), `PaginatedResult<T>`, `ApiErrorEnvelope`, коды ошибок, контракты всех 10 репозиториев (`Auth`, `Student`, `Diagnostics`, `Education`, `Career`, `Parent`, `Organization`, `Admin`, `Notifications`, `AiAssistant`) | `@career-nav/shared-types`, `@career-nav/shared-validation` |
| `@career-nav/domain` | Чистая, детерминированная и легко тестируемая бизнес-логика без привязки к UI и транспорту | RBAC-движок (`hasPermission`, `canAccessRoute`, `getVisibleWebNav`, `canAccessVacancies`, `isMinorAtDate`), калькулятор СПО (`calculateCollegeGpa`, `calculateCollegeAdmissionChance`, `calculateAdmissionChance`: `HIGH`/`BORDERLINE`/`BELOW`), адаптивная диагностика (`evaluateAdaptiveStep`, `scoreDiagnosticAttempt`), прогресс маршрута и генерация кодов доступа | `@career-nav/shared-types` |

### 3.2 Граф зависимостей (строго ациклический — DAG)

```mermaid
flowchart TD
    Mobile["apps/mobile (Expo RN)"] --> Tokens["@career-nav/design-tokens"]
    Mobile --> Contracts["@career-nav/api-contracts"]
    Mobile --> Domain["@career-nav/domain"]
    Mobile --> Validation["@career-nav/shared-validation"]
    Mobile --> Types["@career-nav/shared-types"]

    Web["apps/web (Planned Next.js)"] --> Tokens
    Web --> Contracts
    Web --> Domain
    Web --> Validation
    Web --> Types

    Contracts --> Validation
    Contracts --> Types
    Validation --> Types
    Domain --> Types
```

**Правила графа:**
- Запрещены циклические зависимости между пакетами.
- `@career-nav/design-tokens` и `@career-nav/shared-types` — листовые пакеты с нулём внутренних зависимостей.
- Пакеты экспортируют TypeScript-исходники напрямую (internal packages pattern для Metro и Next.js `transpilePackages`) либо собираются через `tsc --build` для проверки границ типов.

---

## 4. Сквозные архитектурные слои

Внутри каждого приложения (`apps/mobile` и будущего `apps/web`) применяется единая слоистая архитектура:

1. **Presentation / UI Layer (`components/ui`, `features/*/screens`):**
   - Примитивы дизайн-системы `Navigator v02` (`Button`, `Field`, `Selection`, `Status`, `Metric`, `StatePanel` на 12 состояний, `BottomSheet`, `Modal`, `Toast`, `CourseCard`, `ChatMessage`, `ScoreRubricRow`).
   - Экраны композируют примитивы и feature-хуки; прямой вызов `fetch` или обращение к хранилищу токенов из JSX запрещены.
2. **Application / State Layer (`store/`, `features/*/hooks`):**
   - Серверное состояние: **TanStack Query v5** (кэширование, инвалидация, оптимистичные обновления, пагинация, retry, stale-while-revalidate).
   - Клиентское состояние: **Zustand** (сессия, активная роль/подроль, выбранный ребёнок у родителя, тема Light/Dark/System, незавершённый черновик диагностики, UI-фильтры).
   - Состояние форм: **React Hook Form + `@hookform/resolvers/zod`** со схемами из `@career-nav/shared-validation`.
3. **Domain Layer (`@career-nav/domain`):**
   - Проверки RBAC, расчёт калькулятора поступления, вычисление прогресса маршрута и правил переходов статусов.
4. **Data / Infrastructure Layer (`data/repositories`, `data/http`, `data/mocks`):**
   - Реализация интерфейсов из `@career-nav/api-contracts`.
   - Конфигурируемый провайдер (`MockRepositoryContainer` vs `HttpRepositoryContainer`), переключаемый переменной окружения `EXPO_PUBLIC_DATA_SOURCE=mock|api` (или `NEXT_PUBLIC_DATA_SOURCE` в Web).

---

## 5. Безопасность, защита данных и наблюдаемость

- **Хранение секретов:** access/refresh токены и флаг 2FA-сессии оператора хранятся исключительно в защищённом хранилище (Mobile: `Expo SecureStore`; Web: `HttpOnly; SameSite=Lax` cookies через `cn_access_token`/`cn_refresh_token` и/или BFF).
- **Изоляция сессии Platform Admin:** короткий TTL (30 минут), обязательная TOTP 2FA (`/auth/operator/login`, скользящее продление `/auth/operator/extend-session`), принудительная очистка TanStack Query кэша при смене роли или выходе.
- **Персональные данные несовершеннолетних:** хранение и аудит версий юридических документов, проверка возраста при онбординге студента (`isMinorAtDate`), явная модель родительских согласий (`SIGNED`, `WITHDRAWN`, `PENDING`).
- **Наблюдаемость и ошибки:** единый интерфейс `Logger` (без утечки PII/токенов в логи), React Error Boundaries на уровне приложения и отдельных фич, типизированный `ApiErrorEnvelope` с `requestId` для трассировки инцидентов.

---

## 6. Инженерные ворота качества (Quality Gates)

Корневые команды `npm` проверяют весь монорепозиторий перед любым коммитом:
- `npm run typecheck` — `tsc --noEmit` по всем `packages/*` и `apps/*` (0 ошибок).
- `npm run lint` — ESLint с запретом `any`, `@ts-ignore` и неиспользуемых импортов.
- `npm run test` — Jest + React Native Testing Library для `apps/mobile` и Jest для `packages/domain`.
- `npm run format:check` — Prettier.
