# Figma Design Audit — Career Navigator 2.0 (Карьерный навигатор ГУАП)

> **Источник правды:** Figma file `ohznKR2wwoJZMHWuNwy5tW` (`Navigator v02`), извлечено через Figma MCP (`get_metadata` по всем 16 страницам, `get_variable_defs` и `get_design_context` по репрезентативным узлам `46:73`, `53:18548`, `53:30448`, `53:7437`, `53:12799`).
> **Связанные документы:** [FIGMA_SCREEN_INVENTORY.md](./FIGMA_SCREEN_INVENTORY.md), [ANTI_SLOP_RULES.md](./ANTI_SLOP_RULES.md).

---

## 1. Цветовая система и Light / Dark Parity

В исходном аудите Figma `Navigator v02` определена светлая семантическая палитра с фирменным синим ГУАП (`#005AAA`), малиновым акцентом (`#E72B70`) и палитрой поверхностей для Light и Dark тем. После финальной доработки в коде источником истины является пакет `@career-nav/design-tokens` (`packages/design-tokens/src/colors.ts`), реализующий **строгий Light + Dark parity** с контрастностью >= WCAG AA через единый слой семантических токенов.

### 1.1 Семантическая палитра (Synced with `@career-nav/design-tokens`)

| Token Name | Light (`lightColors`) | Dark (`darkColors`) | Назначение |
| --- | --- | --- | --- |
| `brand/blue` | `#005AAA` | `#3B93F5` | Фирменный синий ГУАП (основной акцент, логотип) |
| `brand/raspberry` | `#E72B70` | `#F0568C` | Фирменный малиновый акцент ГУАП (выделение, ревизия, бейджи) |
| `action/primary` | `#005AAA` | `#3B93F5` | Primary CTA, активная вкладка, выбранный чекбокс |
| `action/hover` | `#004A8E` | `#5AA6F8` | Hover-состояние Primary CTA |
| `action/pressed` | `#003B73` | `#2579D9` | Pressed-состояние Primary CTA |
| `action/disabled` | `#E4E7EE` | `#1C2436` | Фон неактивных кнопок и контролов |
| `focus/ring` | `#005AAA` | `#5AA6F8` | Кольцо фокуса (accessibility / keyboard focus) |
| `bg/page` | `#F2F4F8` | `#0A0E17` | Основной фон экрана |
| `bg/surface` | `#FFFFFF` | `#131926` | Карточки, шапка, нижняя навигация, поля ввода |
| `bg/elevated` | `#FFFFFF` | `#1C2436` | Поднятые оверлеи (`ModalDialog`, `BottomSheet`, `Toast`) |
| `bg/subtle` | `#ECEFF5` | `#182032` | Вторичные панели, Loading/Skeleton/Disabled/Offline `StatePanel` |
| `bg/goal` | `#EAF2FC` | `#111B2E` | Акцентный блок текущей цели, панель сравнения, операторский инфо-блок |
| `bg/assistant` | `#FFFFFF` | `#0D1220` | Поверхность карточки ИИ-навигатора «Нави» (`surfaceAssistant`) |
| `text/primary` | `#111827` | `#EEF1F6` | Основной текст и заголовки |
| `text/secondary` | `#4B5565` | `#98A2B3` | Вторичный текст, подписи, неактивные вкладки |
| `text/disabled` | `#768091` | `#667085` | Текст неактивных кнопок и заблокированных полей |
| `text/inverse` | `#FFFFFF` | `#FFFFFF` | Текст на `action/primary` и фото-баннерах `HeroBanner` |
| `text/inverse-muted` | `#CBD2DF` | `#B4BECA` | Вторичный текст на тёмных поверхностях |
| `border/subtle` | `rgba(15, 23, 42, 0.08)` | `rgba(238, 242, 248, 0.08)` | Тонкие разделители (`1px`), обводка Secondary Button и полей |
| `status/success` | `#15803D` | `#4CC38A` | Успешное выполнение, пройденный этап |
| `status/success-bg` | `#EBF7F0` | `rgba(76, 195, 138, 0.12)` | Фон успешного `StatePanel` / статуса |
| `status/warning` | `#A16207` | `#EAB348` | Предупреждение, ожидание, на границе ориентира |
| `status/warning-bg` | `#FEF5E3` | `rgba(234, 179, 72, 0.12)` | Фон состояний `NoAccess` и `Confirmation` |
| `status/revision` | `#B81F58` | `#F0568C` | Статус «На доработку», метка контура платформы (`ПЛАТФОРМА`) |
| `status/error` | `#DC2626` | `#E5484D` | Ошибка валидации, сбой загрузки |
| `status/error-bg` | `#FDECEC` | `rgba(229, 72, 77, 0.13)` | Фон состояний `Error` и `ValidationError` |
| `chart/secondary` | `#7D96B5` | `#64748B` | Вторичные серии диаграмм и сравнительные шкалы |
| `chart/track` | `#E2E7F0` | `rgba(238, 242, 248, 0.09)` | Трек прогресс-баров и полос `Skeleton` |

### 1.2 Категориальная палитра и градиенты `HeroBanner`

- **5 категориальных тонов (`QuickActionGrid`):** `cobalt` (`#005AAA` / `#4DA3FF`, фон `#E5F1FF` / `rgba(59,147,245,0.18)`), `emerald` (`#0D8A55` / `#3DD68C`, фон `#E2F7EE` / `rgba(61,214,140,0.16)`), `indigo` (`#4F46E5` / `#818CF8`, фон `#ECEBFF` / `rgba(129,140,248,0.18)`), `amber` (`#D97706` / `#FBBF24`, фон `#FEF3DC` / `rgba(251,191,36,0.16)`), `raspberry` (`#E72B70` / `#F46296`, фон `#FDE7F0` / `rgba(244,98,150,0.18)`).
- **4 градиента `HeroBanner` (`hero*Start` → `hero*End`):** `cobalt` (`#005AAA→#0A2E6E` / `#124899→#0A1D42`), `emerald` (`#0D7A4E→#074231` / `#0F5E42→#082921`), `indigo` (`#3B3FA8→#1C205C` / `#2D3182→#13163D`), `navy` (`#102347→#1E1038` / `#122042→#1C1030`).

> **Запреты из `ANTI_SLOP_RULES.md`:** 0 хардкодных hex-значений в фича-экранах, 0 градиентов/неоновых свечений на обычных карточках и кнопках (градиентные подложки применяются только в `HeroBanner`), в тёмной теме — ступени поверхностей и hairline-бордеры вместо тяжёлых теней.

---

## 2. Типографика (`Navigator v02`)

Используется пара шрифтов: **Manrope** (заголовки, названия разделов, крупные числовые метрики) + **Inter** (основной текст, формы, метаданные, кнопки, навигация).

| Style Token | Font Family | Weight | Size / LineHeight | Letter Spacing | Применение |
| --- | --- | ---: | --- | ---: | --- |
| `Navigator v02 / Display` | Manrope | 600 (SemiBold) | `38 / 44` | `-0.4px` | Hero-заголовки (Desktop / Promo) |
| `Navigator v02 / Goal` | Manrope | 600 (SemiBold) | `30 / 36` | `-0.24px` | Заголовок текущей цели (`tabular-nums`) |
| `Navigator v02 / Metric` | Manrope | 600 (SemiBold) | `28 / 32` | `-0.2px` | Крупные показатели (XP, прогресс, баллы, `tabular-nums`) |
| `Navigator v02 / Mobile title` | Manrope | 600 (SemiBold) | `28 / 34` | `-0.2px` | Главный заголовок мобильного экрана (`H1`) |
| `Navigator v02 / Section` | Manrope | 600 (SemiBold) | `22 / 28` | `-0.1px` | Заголовок секции / карточки формы (`H2`) |
| `Navigator v02 / Title` | Manrope | 600 (SemiBold) | `18 / 24` | `-0.05px` | Заголовок элемента списка / карточки (`H3`) |
| `Navigator v02 / Brand` | Manrope | 600 (SemiBold) | `17 / 22` | `0` | Название экрана в мобильной шапке |
| `Navigator v02 / Body` | Inter | 400 (Regular) | `15 / 22` | `0` | Основной текст, значение в полях ввода |
| `Navigator v02 / Body small` | Inter | 400 (Regular) | `14 / 20` | `0` | Описания карточек, подписи пунктов |
| `Navigator v02 / Label` | Inter | 500 (Medium) | `14 / 20` | `0` | Лейблы полей, статусы, системная строка |
| `Navigator v02 / Action` | Inter | 600 (SemiBold) | `14 / 20` | `0` | Текст кнопок (`Primary` / `Secondary`) |
| `Navigator v02 / Caption` | Inter | 500 (Medium) | `12 / 16` | `+0.05px` | Подсказки полей, метаданные, коды специальностей СПО |
| `Navigator v02 / Micro` | Inter | 500 (Medium) | `11 / 14` | `+0.05px` | Подписи вкладок нижней навигации |

**Правила реализации:**
- Все числовые метрики, проценты совпадения, баллы аттестата, XP и даты используют `fontVariant: ['tabular-nums']`.
- В Mobile подключены `@expo-google-fonts/manrope` (`500`, `600`, `700`) и `@expo-google-fonts/inter` (`400`, `500`, `600`); в Web — `next/font/google` с `subsets: ['cyrillic', 'latin']`.

---

## 3. Сетка, отступы и радиусы

- **Базовый мобильный viewport:** `393×852` (iPhone 15/16) и `360×800` (Android baseline, проверено на `01 — Visual reset`).
- **Spacing scale (строго кратно 4px, плюс микро-шаг `2px`):** `0, 2, 4, 8, 12, 16, 20, 24, 32, 40`.
  - Внешний padding скроллируемого контента: `20px` (Student / Admin) или `16px` (Organization forms).
  - Вертикальный шаг между секциями: `24px`, внутри карточек: `16px`, между лейблом и полем: `8px`.
- **Radii (`packages/design-tokens/src/layout.ts`):**
  - `4px` (`radii.xs`): чекбоксы (`20×20`).
  - `8px` (`radii.sm`): бейджи (`Badge`), полосы скелетона, внутренние сегменты табов.
  - `12px` (`radii.md`): кнопки (`48px` height), поля ввода (`min-h 48px`), `FilterChips`, `Select`.
  - `16px` (`radii.lg`): карточки контента, блок цели (`bg/goal`), карточка ИИ-навигатора (`bg/assistant`), `StatePanel`, `ModalDialog`, верхние углы `BottomSheet`. (`HeroBanner` использует `20px`, `LiquidGlassTabBar` — `33px`).
  - `9999px` (`radii.full`): `Avatar`, `Switch`, `RadioGroup`, `ProgressBar`, `HubSwitcher`, `IconButton`.
- **Touch targets & Chrome:**
  - Мобильная шапка `AppHeader`: `54px` (`headerHeight: 52`), кнопки `Bell` и `User` — `44×44pt` (`IconButton` `40px` + `hitSlop: 4`) с иконкой `20–24px`.
  - Нижняя панель навигации: `66px` плавающая капсула `LiquidGlassTabBar` (`bottomNavHeight: 62` + `insets.bottom`).
  - Кнопки и поля ввода: минимальная высота `48px`.

---

## 4. Навигационная архитектура по ролям

Навигация строится на **Expo Router** с разделением по auth-контуру и роли активного пользователя:

### 4.1 Auth & Guest Stack (`04 — Public Website` Mobile)
- Стек без нижней навигации: Главная (`53:692`), Вход (`53:3466`), Регистрация (`53:3375`), Восстановление пароля (`53:3541`), Подтверждение почты (`53:4045`), Гостевой старт (`53:7061`), Помощь и документы (`53:7196`).

### 4.2 Student (`06 — Student Mobile` + `01 — Visual reset`)
- **Bottom Tabs (5 вкладок):**
  1. `Маршрут` — Личная траектория (`46:68`), Roadmap (`S42`), Node Detail (`S43`), Reward (`S44`), Диагностика (`S09–S20`), Результаты (`S21–S22`, `S26`).
  2. `Пробы` — Каталог профпроб (`S23`), Детали (`S24`), Уроки (`S25`, `S27–S29`), Задания и проверки (`S30–S41`).
  3. `Карьера` (`Каталог`) — Специальности СПО (`SE|specialtyCatalog`, `SE|specialtyDetail`, `SE|specialtyCompare`), Калькулятор поступления по среднему баллу аттестата СПО (`3.00–5.00`, после 9/11 класса, бюджет/контракт — `SE|calculator*`), Поступление (`SE|enrollment*`).
  4. `Нави` — ИИ-навигатор чат (`SE|aiChat` / `Generating` / `Answer`), История диалогов (`SE|aiHistory`).
  5. `Сервисы` (`Ещё`) — открывает меню возможностей (`49:986`): Диагностика и Профиль навыков, Онлайн-профпробы, Специальности СПО и Калькулятор аттестата, Аналитика приёма и Рынок профессий (`CareerAnalytics`), **Профиль**, **Достижения**, **Уведомления**, **Настройки**.
- **Header actions:** `Bell` -> Центр уведомлений, `User` -> Профиль.

### 4.3 Parent (`07 — Parent Desktop & Mobile`)
- **Bottom Tabs (4 вкладки):**
  1. `Обзор` (`P01_Dashboard`) -> переход в `P02_ChildReport` и `P08_AddChild`.
  2. `Пробы` (`P03_Trials`) + `FilterBottomSheet` (`53:37114`).
  3. `Согласия` (`P04_Consents`) -> `P05_SignConsent`, `P06_WithdrawConsent`.
  4. `Уведомления` (`P07_Notifications`).

### 4.4 Organization (`09 — Organization Mobile`, 5 подролей)
- **Bottom Tabs (4 ролевых вкладки)** в зависимости от подроли:
  - `ORG_ADMIN`: `Обзор` (`O03`), `Команда` (`O04`, `O05`), `Ссылки` (`O06`), `Профиль` (`O07`, `O01`, `O02`).
  - `METHODIST`: `Курсы` (`O08–O14`), `Специальности` (`O15`), `Публикация`, `Профиль`.
  - `TEACHER_REVIEWER`: `Очередь` (`O16–O19`), `Сообщения` (`O20`), `Профиль`.
  - `CURATOR`: `Группы` (`O21–O23`), `Инвайты` (`O24`), `Профиль`.
  - `ADMISSIONS_CAREER`: `Обзор` (`O25`), `Реестр` (`O26–O28`), `Баллы` (`O29–O30`), `Профиль`.
- **Overlays:** `FilterBottomSheet` (`393×760`) на 7 экранах списков (`O04`, `O08`, `O15`, `O16`, `O22`, `O26`, `O29`).

### 4.5 Platform Admin (`11 — Platform Admin Mobile`)
- **Auth screen:** `OperatorLogin` (`53:7437`, обязательная 2FA, 30-минутная сессия).
- **Bottom Tabs (5 вкладок):**
  1. `Обзор` (`PlatformDashboard`, `SystemAnalytics`)
  2. `Организ.` (`OrganizationList`, `OrganizationDetail`, `ApproveOrganization`)
  3. `Контент` (`DiagnosticBank`, `QuestionEditor`, `ImportExport`, `LegalDocuments`, `LegalVersionEditor`, `ConsentRegistry`)
  4. `AI` (`AIMonitor`, `AIRequestDetail`)
  5. `Аудит` (`AuditLog`)

---

## 5. Инвентарь компонентов (`03 — Design System` & `12 — States & Overlays`)

### 5.1 Базовое ядро (`46:73` — `Navigator v02 / Компоненты экрана`)
1. `Navigator / Icon` (24px, 12 базовых глифов: `Arrow`, `Bell`, `Route`, `Book`, `Grid`, `Chart`, `Chat`, `More`, `Check`, `Lock`, `Spinner`, `User`)
2. `Navigator / Button` (height `48px`, `Primary` + `Secondary`, 6 состояний: `Default`, `Hover`, `Focus`, `Pressed`, `Disabled`, `Loading`)
3. `Navigator / Status` (`Active`, `Completed`, `Revision`, `Locked` — смысловой статус без декоративных капсул)
4. `Navigator / Metric` (`value` Manrope 32/36 + `label` Inter 12/16, tabular-nums)
5. `Navigator / Navigation item` (Mobile `72×48` & Desktop `144×44`, состояния `Default`, `Active`, `Hover`, `Focus`)
6. `Navigator / Route step` (`Completed`, `Active`, `Locked` — Mobile `353×64` & Desktop)
7. `Navigator / Assistant prompt` (карточка «Нави» `surfaceAssistant` `#FFFFFF` / `#0D1220`, `radii.lg` `16px`)
8. `Navigator / Current goal` (блок текущей цели на `#EAF2FC` / `#111B2E`)
9. `Navigator / Field` (`Text`, `Password`, `Select`, `Textarea` × 4 состояния: `Default`, `Focus`, `Error`, `Disabled`)
10. `Navigator / Selection` (`Checkbox`, `Radio`, `Switch` × 4 состояния: `Off`, `On`, `Disabled`, `Error`)

### 5.2 Расширение платформы (`53:43410` — `DS extension`)
11. `CourseCard` (`Default`, `InProgress`, `Completed`, `Locked` — Mobile `393px`)
12. `TableHeader`, `TableRow` (`Default`, `Selected` — Mobile stacked card `393px`) & `Pagination` (`First`, `Last`)
13. `Progress` (`Linear` & `Circular`, вычисляемые значения `0 / 25 / 75 / 100%`)
14. `Tabs` (height `48px`: `Default`, `Active`, `Focus`, `Disabled`) & `Breadcrumbs`
15. `ListRow` (`Default`, `Selected`, `Disabled`) & `SearchFilter` (`Default`, `Empty`, `Loading`)
16. `Avatar` (`48px` / `64px`: `Placeholder`, `Unavailable`, `Uploading` — без случайных инициалов) & `Sidebar`
17. `CertificatesCard` (`Earned`, `InProgress`)
18. `ChatMessage` (`User`, `Assistant`, `Generating` — для ИИ-навигатора и чата с преподавателем)
19. `ScoreRubricRow` (`Unscored`, `Scored`, `Error` — для ИИ- и ручной проверки)

### 5.3 Состояния и оверлеи (`12 — States & Overlays`)
20. `StatePanel` (`53:12799`) — **12 обязательных состояний**: `Default`, `Loading`, `Skeleton`, `Empty`, `Error`, `Success`, `Disabled`, `Locked`, `NoAccess`, `Offline`, `Confirmation`, `ValidationError`.
21. Оверлеи и системные контролы: `Modal confirmation` (`53:13188`), `Drawer` (`53:13208`), `Mobile bottom sheet` (`53:13220`), `Tooltip` (`53:13248`), `Toast` (`53:13279`), `Dropdown` (`53:13280`), `Date picker` (`53:13303`), `Search pagination tabs filters` (`53:13420`), `FileUpload` (`53:13520`: Default/Link/Uploading/Error), `NotificationItem` (`53:13551`: Unread/Read/ActionRequired), `NotificationCenter` (`53:13588`).

---

## 6. План реализации мобильных экранов (Sprint 1–7) и скоуп Desktop

Из 173 узлов Master Prompt **131 узел** напрямую маппится на Mobile (с учётом объединения мульти-состояний и 7 filter-шторок — это ~**95 уникальных экранов/флоу**), плюс **21 мобильный экран** из дополнительных страниц (`01 — Visual reset`, `04 — Public Website`, `07 — Parent`).

| Sprint | Фокус и роль | Экраны и компоненты |
| --- | --- | --- |
| **Sprint 1** | **Foundation, Design System & Auth** | Тема Light/Dark (`Navigator v02`), шрифты Manrope+Inter, ядро DS (`Button`, `Field`, `Selection`, `Status`, `Metric`, `StatePanel` 12 состояний, `BottomSheet`, `Toast`, `Modal`), Expo Router shell, Auth/Guest стек (`04 — Public Website` Mobile: Вход, Регистрация, Восстановление, Гостевой старт) + Student Onboarding (`S01–S08`). |
| **Sprint 2** | **Student Core: Trajectory, Diagnostic & Results** | Личная траектория (`46:68`), `Ещё` overlay (`49:986`), Roadmap (`S42–S44`), Diagnostic Intro/Instructions (`S09–S10`), единый Diagnostic Runner (`S11–S20`), Results Overview/Skills/Methodology (`S21–S22`, `S26`). |
| **Sprint 3** | **Student Learning: Trials, Lessons & Assessments** | Каталог и карточка профпробы (`S23–S24`), Уроки (`S25`, `S27–S29`), Автотест (`S30–S31`), ИИ-проверка и апелляция (`S32–S35`), Ручная проверка, чат и доработка (`S36–S40`), Сертификат (`S41`). |
| **Sprint 4** | **Student Career, Specialties & AI «Нави»** | Каталог/детали/сравнение специальностей и курсов (`SE|specialty*`, `SE|courseCompare`), Калькулятор поступления (`SE|calculator*`), Карьерная аналитика рынка профессий (`SE|careerMarket` / `CareerAnalytics`), Поступление (`SE|enrollment*`), ИИ-навигатор «Нави» (`SE|ai*`). |
| **Sprint 5** | **Student Profile, Settings & Parent Role** | Профиль студента, интересы, сертификаты, код родителя, безопасность, согласия, центр и каналы уведомлений (`SE|profile*`, `SE|parentLinkCode`, `SE|securitySettings`, `SE|legalConsents`, `SE|notification*`) + полный мобильный контур Родителя (`07 — Parent`: `P01–P08` + filter sheet). |
| **Sprint 6** | **Organization Role (5 Sub-roles)** | `ORG_ADMIN` (`O01–O07`), `METHODIST` (`O08–O15`), `TEACHER_REVIEWER` (`O16–O20`), `CURATOR` (`O21–O24`), `ADMISSIONS_CAREER` (`O25–O30`) + единый переиспользуемый `FilterBottomSheet` для 7 реестров. |
| **Sprint 7** | **Platform Admin Role, Polish & QA** | Операторский вход 2FA + 14 мобильных экранов консоли (`OperatorLogin`, `PlatformDashboard`, `Organization*`, `DiagnosticBank`, `QuestionEditor`, `ImportExport`, `Legal*`, `ConsentRegistry`, `AI*`, `AuditLog`, `SystemAnalytics`), полный аудит 5 UI-состояний, Light/Dark проверка и E2E-тестирование. |

### Вне мобильного скоупа (Web / Desktop / Documentation)
- **Не реализуются как нативные мобильные экраны:**
  - `53-28496` (`SE|pwaInstallGuide`) — Web/PWA-специфичная инструкция установки; в нативном iOS/Android-приложении не нужна.
  - 8 Desktop-примеров состояний из Group E (`53-16762`, `53-16882`, `53-16996`, `53-17106`, `53-17220`, `53-17334`, `53-17442`, `53-17576`) — покрываются их Mobile-парами и единым `StatePanel`.
  - 18 матриц `State coverage / *` из Group E и 2 холста `03 — Design System` — справочные доски дизайн-системы, а не отдельные экраны.
  - Desktop-страницы `05 — Student Desktop`, `08 — Organization Desktop`, `10 — Platform Admin Desktop` (используются только как справочник бизнес-логики при необходимости).
