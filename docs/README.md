# Документация проекта — Career Navigator 2.0 (Карьерный навигатор ГУАП)

Единый навигационный индекс инженерной, архитектурной, продуктовой и дизайн-документации платформы **Career Navigator 2.0 (Карьерный навигатор ГУАП)**.

> **Принцип единого источника правды (Single Source of Truth):**
> 1. Визуальная система, сетка, типографика и иерархия экранов определяются файлом Figma `ohznKR2wwoJZMHWuNwy5tW` (`Navigator v02`), зафиксированным в [FIGMA_DESIGN_AUDIT.md](./FIGMA_DESIGN_AUDIT.md), [FIGMA_SCREEN_INVENTORY.md](./FIGMA_SCREEN_INVENTORY.md) и [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).
> 2. Архитектура монорепозитория, доменная модель, RBAC-права и контракты данных определяются документами архитектурного контура и ADR (`docs/DECISIONS/`).
> 3. Качество кода, отсутствие визуального и архитектурного «слопа», доступность, производительность и безопасность контролируются обязательными гейтами из [ANTI_SLOP_RULES.md](./ANTI_SLOP_RULES.md), [TESTING_STRATEGY.md](./TESTING_STRATEGY.md), [ACCESSIBILITY.md](./ACCESSIBILITY.md), [PERFORMANCE.md](./PERFORMANCE.md) и [SECURITY.md](./SECURITY.md).

---

## 1. Обзор продукта и архитектура системы

| Документ | Назначение и содержание | Аудитория |
| --- | --- | --- |
| [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) | Видение продукта, контекст экосистемы ГУАП (школа → СПО/ВО → карьера), 4 базовые роли и 5 подролей организации, стратегия Web + Mobile, текущая фаза проекта. | Все участники |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Архитектура монорепозитория (`npm workspaces`: `apps/mobile`, `apps/web`, общие пакеты `design-tokens`, `shared-types`, `shared-validation`, `api-contracts`, `domain`), границы слоёв и правила зависимостей. | Архитекторы, Mobile, Web |
| [MOBILE_ARCHITECTURE.md](./MOBILE_ARCHITECTURE.md) | Архитектура мобильного приложения (`React Native` + `Expo` + `TypeScript strict`): `React Navigation v7`, `TanStack Query v5`, `Zustand`, `React Hook Form + Zod`, `Reanimated`, `SecureStore`, офлайн-кеш, пуш-уведомления. | Mobile-инженеры |
| [WEB_ARCHITECTURE.md](./WEB_ARCHITECTURE.md) | Архитектурный чертёж веб-платформы (`Next.js App Router`, адаптивная сетка, SSR/CSR состояние, общий слой токенов и валидации, RBAC middleware). Спроектировано сейчас для реализации в следующей фазе. | Web-инженеры, Архитекторы |
| [DATA_MODEL.md](./DATA_MODEL.md) | Полная доменная модель TypeScript: пользователи, сессии, профили студента и родителя, связка по коду доступа, согласия, диагностика, навыки, маршрут, профпробы, курсы, задания, специальности СПО, калькулятор аттестата, ИИ-чат «Нави», организации, группы, аудит. | Backend, Mobile, Web |
| [USER_ROLES.md](./USER_ROLES.md) | Ролевая модель и матрица прав доступа (RBAC): `STUDENT`, `PARENT` (включая привязку ребёнка по коду), `ORGANIZATION` (`ORG_ADMIN`, `METHODIST`, `TEACHER_REVIEWER`, `CURATOR`, `ADMISSIONS_CAREER`) и `PLATFORM_ADMIN` (разграничение Mobile vs Desktop). | Все участники, QA, Security |
| [NAVIGATION_MAP.md](./NAVIGATION_MAP.md) | Полные деревья навигации по каждой роли и подроли, вложенные стеки, модальные окна, нижние шторки (`BottomSheet`), схема deep links (`careernav://`) и route guards. | Mobile-инженеры, QA |
| [API_CONTRACTS.md](./API_CONTRACTS.md) | Типизированные REST API контракты, DTO, стандартный формат ошибок, пагинация и паттерн `Repository` для бесшовного переключения между реалистичными ГУАП `MockRepository` и боевым API. | Backend, Mobile, Web |

---

## 2. Архитектурные решения (ADR)

| ADR | Заголовок решения | Ключевой выбор |
| --- | --- | --- |
| [ADR-001-architecture.md](./DECISIONS/ADR-001-architecture.md) | Структура монорепозитория и выделение общих пакетов | Монорепозиторий воркспейсов (`npm workspaces` на Windows из-за `Corepack EPERM`) с 5 прикладными пакетами без заглушек |
| [ADR-002-navigation.md](./DECISIONS/ADR-002-navigation.md) | Навигационная система мобильного приложения | `React Navigation v7` со строгой типизацией маршрутов и мгновенным переключением RBAC-деревьев |
| [ADR-003-state-management.md](./DECISIONS/ADR-003-state-management.md) | Управление серверным, клиентским состоянием и формами | `TanStack Query v5` (серверный кеш) + `Zustand` (сессия/тема/UI) + `React Hook Form` & `Zod` |
| [ADR-004-design-system-and-theming.md](./DECISIONS/ADR-004-design-system-and-theming.md) | Дизайн-система и движок темизации Light / Dark | Единый пакет `@career-nav/design-tokens` + семантическая палитра `Navigator v02` (`system` / `light` / `dark`) |
| [ADR-005-mock-repository-and-api-layer.md](./DECISIONS/ADR-005-mock-repository-and-api-layer.md) | Слой репозиториев и демо-данных до готовности бэкенда | Интерфейсные репозитории с реалистичными данными ГУАП без фейковых сетевых вызовов в UI |

---

## 3. Дизайн-система `Navigator v02`, аудит Figma и план разработки

| Документ | Назначение и содержание | Аудитория |
| --- | --- | --- |
| [FIGMA_DESIGN_AUDIT.md](./FIGMA_DESIGN_AUDIT.md) | Результаты аудита файла Figma (`ohznKR2wwoJZMHWuNwy5tW`): извлечённые переменные, типографика, сетка, навигация по ролям, инвентарь компонентов и распределение по спринтам. | Дизайнеры, Mobile, Web |
| [FIGMA_SCREEN_INVENTORY.md](./FIGMA_SCREEN_INVENTORY.md) | Дедуплицированный реестр всех **173 уникальных узлов** из Master Prompt + дополнительные мобильные страницы (`01 — Visual reset`, `04 — Public Website`, `07 — Parent`), группировка мульти-состояний. | Все участники, QA |
| [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | Полная спецификация дизайн-системы `Navigator v02` для Web и Mobile: бренд ГУАП, полные таблицы токенов Light & Dark, темизация, типографика `Manrope` + `Inter`, сетка `4px`, каталог из 30 семейств UI-компонентов во всех состояниях. | Mobile, Web, UI/UX |
| [ANTI_SLOP_RULES.md](./ANTI_SLOP_RULES.md) | Обязательные визуальные, архитектурные и продуктовые правила чистоты: запрет `any`, эмодзи-иконок, градиентного шума, мёртвых кнопок; требование 5 состояний данных и строгого паритета Light/Dark. | Все разработчики, Code Review |
| [MOBILE_IMPLEMENTATION_PLAN.md](./MOBILE_IMPLEMENTATION_PLAN.md) | Детальный пошаговый план реализации мобильного приложения с **Sprint 0 по Sprint 8**: цели, точный скоуп экранов и пакетов, критерии приёмки и тесты на каждый спринт. | Tech Lead, Mobile, QA |
| [SCREEN_IMPLEMENTATION_MATRIX.md](./SCREEN_IMPLEMENTATION_MATRIX.md) | Мастер-матрица отслеживания готовности всех мобильных экранов, флоу и шторки фильтров по всем ролям (`Light`, `Dark`, `Tests`, `Status`). Обновляется по мере закрытия спринтов. | Все участники, PM, QA |

---

## 4. Инженерное качество, доступность, производительность и безопасность

| Документ | Назначение и содержание | Аудитория |
| --- | --- | --- |
| [TESTING_STRATEGY.md](./TESTING_STRATEGY.md) | Пирамида тестирования: статические проверки (`tsc --noEmit`, `ESLint`, `Prettier`), модульные тесты домена, компонентные и экранные тесты (`Jest` + `RNTL` в `Light` и `Dark`), сквозные пользовательские сценарии. | Mobile, Web, QA |
| [TESTING_REPORT.md](./TESTING_REPORT.md) | Фактический отчёт независимой QA-верификации релиза (`7120ec4`): результаты `typecheck`, `lint`, `format:check`, всех 10 наборов Jest (82 теста), Anti-Slop скана и границы текущего релиза. | Все участники, QA, PM |
| [ACCESSIBILITY.md](./ACCESSIBILITY.md) | Стандарты доступности (WCAG 2.1 AA): контрастность в Light и Dark, зоны нажатия `>= 44×44pt`, разметка для VoiceOver / TalkBack, поддержка `Reduce Motion` и масштабирования шрифта. | Mobile, Web, QA |
| [PERFORMANCE.md](./PERFORMANCE.md) | Бюджеты и практики производительности: виртуализация списков (`FlashList` / `FlatList`), UI-поток анимаций (`Reanimated`), мемоизация, оптимизация изображений (`expo-image`), целевое время холодного старта. | Mobile-инженеры |
| [SECURITY.md](./SECURITY.md) | Безопасность клиента и данных: хранение токенов (`SecureStore` / `HttpOnly` cookies), запрет секретов в Git и логах, клиентские и серверные RBAC-барьеры, защита кодов родителя и 2FA оператора, валидация `careernav://` deep links, защита данных несовершеннолетних. | Security, Mobile, Backend |
| [TOOLING_AUDIT.md](./TOOLING_AUDIT.md) | Аудит локального окружения разработки: Git, Figma MCP, Node.js `v22.22.3`, Corepack/`pnpm`, JDK 21 vs PATH JDK 11, Android SDK `36.1` и рекомендованные официальные навыки. | Все разработчики, DevOps |
| [CHANGELOG.md](./CHANGELOG.md) | Структурированный журнал изменений репозитория с датами, описанием этапов, затронутыми модулями, выполненными проверками и точными хешами коммитов. | Все участники |

---

## 5. Рекомендуемый маршрут чтения по ролям

1. **Новый разработчик Mobile (`apps/mobile`):**
   [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) → [TOOLING_AUDIT.md](./TOOLING_AUDIT.md) → [ANTI_SLOP_RULES.md](./ANTI_SLOP_RULES.md) → [MOBILE_ARCHITECTURE.md](./MOBILE_ARCHITECTURE.md) → [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) → [NAVIGATION_MAP.md](./NAVIGATION_MAP.md) → [MOBILE_IMPLEMENTATION_PLAN.md](./MOBILE_IMPLEMENTATION_PLAN.md).
2. **Разработчик Web (`apps/web`) и общих пакетов (`packages/*`):**
   [PROJECT_OVERVIEW.md](./PROJECT_OVERVIEW.md) → [ARCHITECTURE.md](./ARCHITECTURE.md) → [WEB_ARCHITECTURE.md](./WEB_ARCHITECTURE.md) → [DATA_MODEL.md](./DATA_MODEL.md) → [API_CONTRACTS.md](./API_CONTRACTS.md) → [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md).
3. **Инженер по качеству (QA) и ревьюер кода:**
   [USER_ROLES.md](./USER_ROLES.md) → [FIGMA_SCREEN_INVENTORY.md](./FIGMA_SCREEN_INVENTORY.md) → [SCREEN_IMPLEMENTATION_MATRIX.md](./SCREEN_IMPLEMENTATION_MATRIX.md) → [TESTING_STRATEGY.md](./TESTING_STRATEGY.md) → [TESTING_REPORT.md](./TESTING_REPORT.md) → [ACCESSIBILITY.md](./ACCESSIBILITY.md) → [SECURITY.md](./SECURITY.md).
