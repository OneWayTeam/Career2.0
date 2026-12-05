# Web Architecture Blueprint — Career Navigator 2.0

> **Важно (Scope Note):** Веб-платформа (`apps/web`) **полностью спроектирована сейчас** в данном документе для обеспечения единых контрактов, токенов и доменной модели с мобильным приложением. **Непосредственная реализация Web UI вынесена в будущую фазу (Phase 4)** после завершения мобильного приложения `apps/mobile`.

---

## 1. Назначение и целевой стек `apps/web`

Веб-приложение покрывает публичный сайт (`04 — Public Website` Desktop/Mobile), а также полноценные десктопные кабинеты (`05 — Student Desktop`, `07 — Parent Desktop`, `08 — Organization Desktop`, `10 — Platform Admin Desktop`), включая сценарии, требующие большого экрана (массовый импорт/экспорт банка вопросов, сложные таблицы реестров, многоколоночное сравнение специальностей, PWA-установка `SE|pwaInstallGuide`).

| Слой | Технология | Обоснование |
| --- | --- | --- |
| **Framework** | **Next.js 15+ (App Router)** + React 19 + TypeScript `strict: true` | SSR/SSG для публичного сайта и каталога специальностей (SEO), единые nested layouts для ролевых кабинетов, встроенный middleware для RBAC-защиты |
| **Styling & Tokens** | CSS Custom Properties (генерируемые из `@career-nav/design-tokens`) + Tailwind CSS v4 (strict token mapping) | 100% совпадение палитры Light/Dark, типографики `Manrope`+`Inter` и 4px-сетки с Mobile без ручного дублирования |
| **Server State** | **TanStack Query v5** | Единая модель кэширования, ключей запросов и мутаций с `apps/mobile` |
| **Client State** | **Zustand** | Минимальное состояние сессии, активной подроли, выбранного ребёнка, сайдбара и темы |
| **Forms & Validation** | **React Hook Form + Zod** (`@career-nav/shared-validation`) | Переиспользование 100% схем валидации и сообщений об ошибках |
| **Tables & Charts** | **TanStack Table v8** + доступные SVG-диаграммы (`Recharts` / custom SVG) | Виртуализация и сортировка/фильтрация больших реестров организаций, заявок и логов аудита |
| **Testing** | **Vitest** + **React Testing Library** + **Playwright** (E2E) | Быстрые компонентные тесты и сквозная проверка ролевых сценариев в браузере |

---

## 2. Структура маршрутов (App Router) и Nested Layouts

Маршрутизация использует Route Groups для чёткого разделения публичной части, аутентификации и 4 ролевых оболочек:

```text
apps/web/src/app/
├── (public)/                      # Публичный сайт без сайдбара (04 — Public Website)
│   ├── page.tsx                   # Главная промо-страница ГУАП
│   ├── help/page.tsx              # Помощь и юридические документы
│   ├── guest/page.tsx             # Гостевой старт диагностики
│   └── pwa-install/page.tsx       # Инструкция установки PWA (53-28496)
├── (auth)/                        # Авторизация и восстановление
│   ├── login/page.tsx
│   ├── register/page.tsx          # Студент / Родитель (по коду) / Заявка организации
│   ├── reset-password/page.tsx
│   ├── verify-email/page.tsx
│   └── operator/login/page.tsx    # Изолированный вход Platform Admin (2FA)
├── (student)/                     # Layout: Desktop Sidebar (240px) + Header + Main (max-w 1280px)
│   ├── trajectory/page.tsx        # Личная траектория + Duolingo-style Roadmap
│   ├── diagnostic/...             # Интро, адаптивный раннер, результаты, навыки
│   ├── trials/...                 # Каталог профпроб, уроки (с фото/вложениями), автотесты, ИИ/ручная проверка, сертификаты
│   ├── catalog/...                # Специальности СПО, сравнение, калькулятор аттестата (3.00–5.00), поступление
│   ├── navi/...                   # ИИ-навигатор «Нави» + история (split-view на xl)
│   ├── career/...                 # Карьерная аналитика (стажировки вынесены из основного UI; доступны по гейту)
│   └── profile/...                # Профиль, код родителя (6–8 симв.), безопасность, согласия, уведомления
├── (parent)/                      # Layout: Parent Sidebar (4 раздела)
│   └── parent/
│       ├── overview/page.tsx      # P01 + переключение детей + P08 добавление по коду
│       ├── children/[childId]/page.tsx # P02 детальный отчёт ребёнка
│       ├── trials/page.tsx        # P03 профпробы ребёнка
│       ├── consents/page.tsx      # P04–P06 подписание и отзыв согласий
│       └── notifications/page.tsx # P07 уведомления
├── (org)/                         # Layout: Dynamic Sidebar по OrgSubRole (getVisibleWebNav)
│   └── org/
│       ├── dashboard/page.tsx     # Обзор организации по активной подроли
│       ├── team/...               # ORG_ADMIN: сотрудники, роли, инвайт-ссылки
│       ├── courses/...            # METHODIST: конструктор курсов, rich-редактор уроков (фото/вложения), рубрики, публикация
│       ├── reviews/...            # TEACHER_REVIEWER: split-view очередь, проверка, возврат, чат
│       ├── groups/...             # CURATOR: группы, студенты, инвайт-коды
│       ├── admissions/...         # ADMISSIONS_CAREER: реестр поступлений, квоты и проходные баллы СПО
│       └── settings/page.tsx      # ORG_ADMIN: реквизиты организации
└── (admin)/                       # Layout: Operator Console (30-min session timer)
    └── admin/
        ├── overview/page.tsx      # Дашборд + системная аналитика
        ├── organizations/...      # Реестр, верификация, одобрение/отклонение
        ├── content/...            # Банк вопросов, импорт/экспорт, юр. документы, согласия
        ├── ai/...                 # Мониторинг ИИ «Нави» и детальный инспектор запросов
        └── audit/page.tsx         # Журнал аудита
```

---

## 3. Адаптивная система раскладок (Responsive Layout System)

- **Breakpoints (согласованы с Figma `1440×1000` Desktop и `393×852` Mobile):**
  - `sm`: `>= 640px` (крупные смартфоны)
  - `md`: `>= 768px` (планшеты — сворачиваемый `Drawer` вместо фиксированного сайдбара)
  - `lg`: `>= 1024px` (ноутбуки — фиксированный левый `Sidebar` `240px`)
  - `xl`: `>= 1280px` (десктоп `1440px` — двухколоночные рабочие области, например «Проверка работы + Рубрика» или «Чат Нави + История»)
- **Адаптация компонентов:**
  - Таблицы на `>= lg` отображаются как `TableHeader` + `TableRow` + `Pagination`, на `< md` автоматически складываются в мобильный stacked-card формат (`393px` из `DS extension`).
  - Фильтры на `>= lg` — встроенная верхняя панель (`SearchFilter`), на `< md` — нижняя шторка (`BottomSheet` / `Drawer`).

---

## 4. Аутентификация, RBAC и защита маршрутов

1. **Токены сессии (Cookie + Bearer + BFF):** бэкенд `apps/api` поддерживает как `Authorization: Bearer <token>`, так и `HttpOnly; SameSite=Lax` cookies (`cn_access_token`, `cn_refresh_token`, с флагом `Secure` в production), выставляемые на `/api/v1/auth/login`, `/api/v1/auth/operator/login`, `/api/v1/auth/refresh` и очищаемые на `/api/v1/auth/logout`. Для веб-приложения (`http://localhost:3001`, добавлен в `CORS_ORIGINS`) рекомендуется проксировать auth-запросы через Next.js BFF (`/api/auth/*`) либо работать с `HttpOnly` cookie напрямую с `credentials: 'include'` (запрещено хранить токены в `localStorage`).
2. **Next.js Middleware (`src/middleware.ts`):**
   - Проверяет наличие валидной сессии и роли/подроли через функции `@career-nav/domain` (`canAccessRoute(role, subRole, pathname)` и `getVisibleWebNav(role, subRole)`).
   - Неавторизованных пользователей перенаправляет на `/login` (или `/operator/login` для `/admin/*`).
   - При несоответствии роли или подроли возвращает экран `StatePanel (NoAccess)` без утечки данных маршрута.
3. **Операторская безопасность (`PLATFORM_ADMIN`):** вход через `/operator/login` с обязательным 6-значным TOTP 2FA (`POST /api/v1/auth/operator/login`, claim `mfaVerified: true`), скользящее окно неактивности `30 минут` (продление через `POST /api/v1/auth/operator/extend-session` с предупреждением за 2 минуты до выхода).

---

## 5. Единая система тем (Light / Dark) и библиотека компонентов

- **Инициализация без мерцания (Zero FOUC):** inline-скрипт в `app/layout.tsx` читает сохранённую тему (`light | dark | system`) и выставляет атрибут `data-theme="dark"` на `<html>` до первой отрисовки.
- **Маппинг токенов:** генератор в `@career-nav/design-tokens` выдаёт CSS-переменные (`--color-bg-page`, `--color-bg-surface`, `--color-action-primary`, `--color-bg-assistant` и т.д.), точно соответствующие 26 семантическим токенам из [FIGMA_DESIGN_AUDIT.md](./FIGMA_DESIGN_AUDIT.md).
- **Шрифты:** `next/font/google` загружает `Manrope` (600, 700) и `Inter` (400, 500, 600) с `display: 'swap'` и поддержкой кириллицы (`subsets: ['cyrillic', 'latin']`).
- **Компоненты UI (`apps/web/src/components/ui/`):** реализуют тот же набор из 21 базового и расширенного компонента `Navigator v02`, что и Mobile (включая `StatePanel` на 12 состояний), с полной поддержкой клавиатурной навигации, `focus/ring` (`#005AAA` / `#5BA4F0`) и WAI-ARIA атрибутов (на базе headless-примитивов вроде Radix UI).

---

## 6. API-клиент, валидация, Error Boundaries и структура модулей

- **API-клиент:** единый `HttpClient` с очередью single-flight `401 -> refresh -> retry`, поддержкой `credentials: 'include'`, валидацией ответов через Zod-схемы из `@career-nav/shared-validation` и реализацией интерфейсов `@career-nav/api-contracts`. На этапе разработки поддерживает те же `MockRepositories` (`NEXT_PUBLIC_DATA_SOURCE=mock|api`).
- **Конфигурация Next.js:** `transpilePackages` должен включать все 5 пакетов `@career-nav/*` (`design-tokens`, `shared-types`, `shared-validation`, `api-contracts`, `domain`), так как они экспортируют TS-исходники напрямую.
- **Error Boundaries:**
  - `app/global-error.tsx` — критический сбой приложения.
  - `error.tsx` внутри каждой Route Group — рендерит `StatePanel (Error)` с `requestId` и кнопкой «Повторить».
  - `loading.tsx` — структурные скелетоны (`StatePanel (Skeleton)`), повторяющие реальную сетку страницы.
- **Модульная структура `apps/web/src/`:**
  - `app/` — маршруты и layouts (тонкий слой без бизнес-логики)
  - `components/ui/` — примитивы дизайн-системы `Navigator v02`
  - `features/` — вертикальные модули (`auth`, `student-roadmap`, `diagnostic`, `trials`, `catalog`, `navi-ai`, `parent`, `org-admin`, `org-methodist`, `org-reviewer`, `org-curator`, `org-admissions`, `platform-admin`)
  - `data/` — HTTP-клиент, репозитории, адаптеры
  - `store/` — Zustand-сторы
  - `lib/` — i18n (`ru`), форматирование, аналитика, логгер.
