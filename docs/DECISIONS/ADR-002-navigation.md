# ADR-002: React Navigation v7 for Typed Multi-Role Mobile Navigation

- **Status:** Accepted (уточняет и заменяет предварительное упоминание Expo Router в `FIGMA_DESIGN_AUDIT.md`)
- **Date:** 2026-12-04
- **Context:** Мобильное приложение Career Navigator 2.0 обслуживает 4 основные роли (`STUDENT`, `PARENT`, `ORGANIZATION`, `PLATFORM_ADMIN`), причём роль `ORGANIZATION` имеет **5 строго различных подролей** (`ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER`) с динамическим составом вкладок, а `PLATFORM_ADMIN` требует 2FA и 30-минутной сессии. Требуются строгая типизация параметров, надёжный RBAC-скоупинг, deep linking (`careernav://`) и быстрая тестируемость в Jest + RNTL.

## Decision

Использовать **React Navigation v7** (`@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`) с явными типизированными `ParamList` и декларативным корневым переключателем `RootNavigator`:
- `RootNavigator` монтирует **только** навигатор текущей активной роли/подроли — экраны чужих ролей не существуют в дереве.
- `linking.ts` описывает все deep links `careernav://` и валидирует входящие параметры через `@career-nav/shared-validation` (Zod).
- Восстановление `NavigationState` привязано к `userId` и `role` и сбрасывается при смене роли или logout.

## Alternatives Considered

1. **Expo Router (file-based routing):** удобен для простых контент-приложений и web-подобных URL, но усложняет динамическое переключение tab-навигаторов по 5 подролям `Organization`, ослабляет статическую типизацию сложных вложенных параметров и требует тяжёлого мокинга файлового роутера в Jest/RNTL-тестах.

## Consequences

- **Плюсы:** детерминированная RBAC-изоляция на уровне графа навигации; 100% проверка `navigate(...)` через `tsc --noEmit`; тривиальное тестирование экранов и потоков в RNTL через `<NavigationContainer>`; зрелая поддержка нативных переходов iOS/Android.
- **Минусы:** маршруты и `linking.ts` поддерживаются вручную (компенсируется единой спецификацией `NAVIGATION_MAP.md` и строгими типами).
