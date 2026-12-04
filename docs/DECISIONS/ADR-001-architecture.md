# ADR-001: pnpm Monorepo & Shared Packages Architecture

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** Career Navigator 2.0 (Карьерный навигатор ГУАП) проектируется как мультиплатформенный продукт: мобильное приложение (`apps/mobile`, React Native + Expo) реализуется сейчас, а веб-платформа (`apps/web`, Next.js App Router) — в следующей фазе. Обе платформы обязаны разделять единую доменную модель, RBAC-логику, Zod-валидацию, API-контракты и дизайн-токены `Navigator v02`.

## Decision

Организовать репозиторий как **`pnpm` workspace monorepo** (активируется через встроенный в Node 22 `Corepack` без глобальной установки) с 5 предметными shared-пакетами:
- `@career-nav/design-tokens` — цветовые токены Light/Dark, типографика, spacing, radii, motion.
- `@career-nav/shared-types` — строгие TypeScript-сущности домена и роли.
- `@career-nav/shared-validation` — Zod-схемы форм, DTO и deep links.
- `@career-nav/api-contracts` — REST DTO, `ApiErrorEnvelope`, `PaginatedResponse` и интерфейсы репозиториев.
- `@career-nav/domain` — чистые доменные сервисы (RBAC, калькулятор поступления, скоринг диагностики).

Пакеты не содержат платформенного кода (`react-native`, `expo-*`, `next/*`, DOM) и образуют строго ациклический граф (DAG). Пустые «заглушечные» пакеты запрещены.

## Alternatives Considered

1. **Отдельный репозиторий только под Mobile:** быстрее на старте, но неизбежно приводит к дублированию и рассинхронизации типов, токенов и RBAC-правил при запуске Web в Phase 4.
2. **npm workspaces / Yarn Classic:** хуже изоляция фантомных зависимостей; `pnpm` обеспечивает строгий resolution, высокую скорость на Windows и экономию диска, а `Corepack` уже доступен в среде (`TOOLING_AUDIT.md`).

## Consequences

- **Плюсы:** 100% консистентность контрактов, RBAC и токенов между Mobile и Web; быстрое модульное тестирование доменной логики без запуска Metro.
- **Минусы / Требования:** `apps/mobile/metro.config.js` должен быть настроен для работы с `pnpm` workspaces (`watchFolders`, `nodeModulesPaths`, `unstable_enablePackageExports`); перед установкой требуется `corepack enable pnpm`.
