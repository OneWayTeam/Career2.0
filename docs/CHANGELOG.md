# Changelog — Career Navigator 2.0 (Карьерный навигатор ГУАП)

Структурированный журнал инженерных изменений репозитория (`develop`). Каждая запись фиксирует дату, краткое резюме этапа, затронутые модули и документы, выполненные проверки качества и точные хеши коммитов Git.

---

## [Phase 1 — Architecture, Design System & Documentation Foundation] — 2026-12-04

### 1.6 Дизайн-система `Navigator v02`, матрица экранов, план спринтов и стандарты качества
- **Commit:** *(текущий коммит — `docs: add design system, implementation matrix, quality guides, and changelog`)*
- **Резюме:** Оформлена полная спецификация дизайн-системы `Navigator v02` для Web и Mobile (триада ГУАП `#005AAA` / `#E72B70` / Dark Navy, таблицы семантических токенов Light & Dark с WCAG AA, переключение темы `system`/`light`/`dark`, типографика `Manrope` + `Inter`, сетка `4px`, каталог из 30 семейств UI-компонентов во всех состояниях), дорожная карта разработки `Sprint 0 – Sprint 8`, мастер-матрица всех мобильных экранов и флоу по 4 ролям и 5 подролям организации, а также руководства по тестированию, доступности, производительности, безопасности и корневой индекс `docs/README.md`.
- **Затронутые модули / файлы:**
  - `docs/README.md`
  - `docs/DESIGN_SYSTEM.md`
  - `docs/MOBILE_IMPLEMENTATION_PLAN.md`
  - `docs/SCREEN_IMPLEMENTATION_MATRIX.md`
  - `docs/TESTING_STRATEGY.md`
  - `docs/ACCESSIBILITY.md`
  - `docs/PERFORMANCE.md`
  - `docs/SECURITY.md`
  - `docs/CHANGELOG.md`
- **Проверки:** Сверка 100% ссылок между документами `docs/`, трассируемость всех 173 узлов Figma + 21 мобильного узла дополнительных страниц, согласованность имён пакетов `@career-nav/*` и контрактов навигации `React Navigation v7`.

---

### 1.5 Архитектура Web + Mobile монорепозитория, доменная модель, RBAC, контракты и ADR
- **Commit:** `a7380fb` (`docs: add web and mobile architecture, contracts, and ADRs`)
- **Резюме:** Спроектирована целевая архитектура `pnpm`-монорепозитория (через Corepack) с 5 платформенно-независимыми пакетами (`@career-nav/design-tokens`, `@career-nav/shared-types`, `@career-nav/shared-validation`, `@career-nav/api-contracts`, `@career-nav/domain`), полная архитектура мобильного клиента (`React Native` + `Expo` + `React Navigation v7` + `TanStack Query v5` + `Zustand` + `React Hook Form` & `Zod`), архитектурный чертёж веб-платформы (`Next.js App Router`), полная доменная модель, матрица прав RBAC для 4 ролей и 5 подролей организации, деревья навигации и `careernav://` deep links, контракты REST/Mock-репозиториев и 5 архитектурных решений (`ADR-001..005`).
- **Затронутые модули / файлы:**
  - `docs/PROJECT_OVERVIEW.md`
  - `docs/ARCHITECTURE.md`
  - `docs/WEB_ARCHITECTURE.md`
  - `docs/MOBILE_ARCHITECTURE.md`
  - `docs/DATA_MODEL.md`
  - `docs/USER_ROLES.md`
  - `docs/NAVIGATION_MAP.md`
  - `docs/API_CONTRACTS.md`
  - `docs/DECISIONS/ADR-001-architecture.md`
  - `docs/DECISIONS/ADR-002-navigation.md`
  - `docs/DECISIONS/ADR-003-state-management.md`
  - `docs/DECISIONS/ADR-004-design-system-and-theming.md`
  - `docs/DECISIONS/ADR-005-mock-repository-and-api-layer.md`
- **Проверки:** Проверка ацикличности графа зависимостей пакетов (DAG), полноты сущностей домена, строгого разделения 5 подролей организации и соответствия деревьев навигации макетам Figma.

---

### 1.4 Полный аудит Figma MCP и инвентаризация всех 173 уникальных макетов
- **Commit:** `ebcdbc9` (`docs: complete figma inventory and design audit for all 173 nodes`)
- **Резюме:** Через подключённый сервер Figma MCP (`figma_figma`, файл `ohznKR2wwoJZMHWuNwy5tW`, 16 верхнеуровневых страниц) извлечены метаданные, переменные палитры, типографические стили и компонентные спецификации. Все **173 уникальных узла** из Master Prompt сопоставлены на 100% (`0` пропусков), выявлены и сгруппированы мульти-состояния экранов, а также задокументированы дополнительные мобильные страницы (`01 — Visual reset`, `04 — Public Website`, `07 — Parent`).
- **Затронутые модули / файлы:**
  - `docs/FIGMA_DESIGN_AUDIT.md`
  - `docs/FIGMA_SCREEN_INVENTORY.md`
- **Проверки:** Программная сверка `173 / 173` идентификаторов узлов по XML-метаданным Figma MCP (`get_metadata`, `get_variable_defs`, `get_design_context`).

---

### 1.3 Инженерный аудит окружения и свод правил Anti-Slop
- **Commit:** `d2b58e5` (`docs: add tooling audit and anti-slop rules`)
- **Резюме:** Выполнен аудит локального инструментария разработки (Node.js `v22.22.3`, npm `10.9.8`, Corepack `0.34.6`, Git `2.42.0`, JDK 21 в `JAVA_HOME` vs JDK 11 в `PATH`, Android SDK `36.1`, статус плагина Figma MCP и установленных навыков `unslop` / `find-skills`) и утверждён стандарт визуальной, архитектурной и продуктовой чистоты `ANTI_SLOP_RULES.md`.
- **Затронутые модули / файлы:**
  - `docs/ANTI_SLOP_RULES.md`
  - `docs/TOOLING_AUDIT.md`
- **Проверки:** Read-only верификация версий CLI-инструментов, SSH-доступа к GitHub и аутентификации Figma MCP (`whoami`).

---

### 1.2 Дедупликация и первичный реестр макетов Figma
- **Commit:** `a8a9402` (`docs: add deduplicated figma screen inventory skeleton`)
- **Резюме:** Проведена программная дедупликация всех 5 групп ссылок Figma из Master Prompt: зафиксировано расхождение формулировки («72 макета» в тексте против фактически переданных `72 + 2 + 37 + 15 + 47 = 173` уникальных узлов, `0` дубликатов) и создан единый реестр `FIGMA_SCREEN_INVENTORY.md`.
- **Затронутые модули / файлы:**
  - `docs/FIGMA_SCREEN_INVENTORY.md`
- **Проверки:** Программная проверка уникальности `Node ID` по всем 5 входным группам (`173 raw -> 173 unique`).

---

### 1.1 Инициализация репозитория, ветки `develop` и базовой конфигурации
- **Commit:** `d9feeff` (`chore: initialize repository config and documentation base`)
- **Базовый коммит `main`:** `99ace02` (`Initial commit` — лицензия `MIT`, OneWayTeam)
- **Резюме:** Подключён удалённый репозиторий `git@github.com:OneWayTeam/Career2.0.git`, проверена ветка `origin/main` (`99ace02`), от неё создана рабочая ветка `develop`, добавлены полный `.gitignore` (Node, pnpm, Expo, React Native, Android/iOS, `.env*`, keystores) и корневой обзорный `README.md`.
- **Затронутые модули / файлы:**
  - `.gitignore`
  - `README.md`
- **Проверки:** Проверка `git status`, корректности правил игнорирования секретов и конфигурации автора Git.
