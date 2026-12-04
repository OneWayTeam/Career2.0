# ADR-001: Workspace Monorepo & Shared Packages Architecture

- **Status:** Accepted (Updated during Phase 2 scaffolding)
- **Date:** 2026-12-04
- **Context:** Career Navigator 2.0 (Карьерный навигатор ГУАП) проектируется как мультиплатформенный продукт: мобильное приложение (`apps/mobile`, React Native + Expo) реализуется сейчас, а веб-платформа (`apps/web`, Next.js App Router) — в следующей фазе. Обе платформы обязаны разделять единую доменную модель, RBAC-логику, Zod-валидацию, API-контракты и дизайн-токены `Navigator v02`.

## Decision

Организовать репозиторий как единый **workspace monorepo** с 5 предметными shared-пакетами:
- `@career-nav/design-tokens` — цветовые токены Light/Dark, типографика, spacing, radii, motion.
- `@career-nav/shared-types` — строгие TypeScript-сущности домена и роли.
- `@career-nav/shared-validation` — Zod-схемы форм, DTO и deep links.
- `@career-nav/api-contracts` — REST DTO, `ApiError`, `PaginatedResult` и интерфейсы репозиториев.
- `@career-nav/domain` — чистые доменные сервисы (RBAC, калькулятор поступления, скоринг диагностики, коды доступа).

> **Примечание о среде сборки (Windows Corepack `EPERM`):** Изначально рассматривалась активация `pnpm` через Corepack, однако в не-административной сессии Windows Corepack не может создать симлинки в `C:\Program Files\nodejs` (`EPERM`). Поэтому монорепозиторий сконфигурирован на нативных **`npm workspaces`** (`npm 10.9.8`, `"workspaces": ["apps/*", "packages/*"]` в корневом `package.json`), не требующих глобальной установки или прав администратора и штатно поддерживаемых Metro Bundler (`apps/mobile/metro.config.js`).

Пакеты не содержат платформенного кода (`react-native`, `expo-*`, `next/*`, DOM) и образуют строго ациклический граф (DAG). Пустые «заглушечные» пакеты запрещены.

## Alternatives Considered

1. **Отдельный репозиторий только под Mobile:** быстрее на старте, но неизбежно приводит к дублированию и рассинхронизации типов, токенов и RBAC-правил при запуске Web.
2. **`pnpm` через Corepack:** требует прав записи в системный каталог Node.js на Windows (`corepack enable` завершается с `EPERM`), тогда как `npm workspaces` работают из коробки в любой среде Node 22 LTS.

## Consequences

- **Плюсы:** 100% консистентность контрактов, RBAC и токенов между Mobile и Web; нулевая зависимость от глобальных пакетных менеджеров; быстрое модульное тестирование доменной логики без запуска Metro.
- **Минусы / Требования:** `apps/mobile/metro.config.js` настраивает `watchFolders` и `nodeModulesPaths` на корень монорепозитория для корректного резолва `@career-nav/*`.
