# Figma Design Audit — Career Navigator 2.0 (Карьерный навигатор ГУАП)

> **Источник правды:** Figma file `ohznKR2wwoJZMHWuNwy5tW` (`Navigator v02`), извлечено через Figma MCP (`get_metadata` по всем 16 страницам, `get_variable_defs` и `get_design_context` по репрезентативным узлам `46:73`, `53:18548`, `53:30448`, `53:7437`, `53:12799`).
> **Связанные документы:** [FIGMA_SCREEN_INVENTORY.md](./FIGMA_SCREEN_INVENTORY.md), [ANTI_SLOP_RULES.md](./ANTI_SLOP_RULES.md).

---

## 1. Цветовая система и Light / Dark Parity

В Figma-переменных `Navigator v02` определена светлая семантическая палитра с фирменным синим ГУАП (`#005AAA`), малиновым акцентом (`#E72B70`) и графитовой поверхностью ИИ-навигатора «Нави» (`#202329`). В соответствии с [ANTI_SLOP_RULES.md](./ANTI_SLOP_RULES.md), приложение реализует **строгий Light + Dark parity** с контрастностью >= WCAG AA через единый слой семантических токенов.

### 1.1 Семантическая палитра (Exact Figma Light Tokens + Dark Parity)

| Token Name | Figma Light (Exact) | Dark Parity (Proposed) | Назначение |
| --- | --- | --- | --- |
| `brand/blue` | `#005AAA` | `#3B8CE0` | Фирменный синий ГУАП (основной акцент, логотип) |
| `brand/raspberry` | `#E72B70` | `#F25C92` | Фирменный малиновый акцент ГУАП (выделение, ревизия, бейджи) |
| `action/primary` | `#005AAA` | `#2E82D6` | Primary CTA, активная вкладка, выбранный чекбокс |
| `action/hover` | `#004C91` | `#4494E4` | Hover-состояние Primary CTA |
| `action/pressed` | `#003D75` | `#226BB5` | Pressed-состояние Primary CTA |
| `action/disabled` | `#E2E5E9` | `#2A2F38` | Фон неактивных кнопок и контролов |
| `focus/ring` | `#005AAA` | `#5BA4F0` | Кольцо фокуса (accessibility / keyboard focus) |
| `bg/page` | `#F7F8FA` | `#0F1216` | Основной фон экрана |
| `bg/surface` | `#FFFFFF` | `#171B22` | Карточки, шапка, нижняя навигация, поля ввода |
| `bg/subtle` | `#F0F2F5` | `#1F242D` | Вторичные панели, Loading/Skeleton/Disabled/Offline StatePanel |
| `bg/goal` | `#EDF1F6` | `#1B2330` | Акцентный блок текущей цели, панель сравнения, операторский инфо-блок |
| `bg/assistant` | `#202329` | `#12151B` | Тёмная карточка ИИ-навигатора «Нави» (Assistant prompt) |
| `text/primary` | `#1B1D21` | `#F1F3F6` | Основной текст и заголовки |
| `text/secondary` | `#626974` | `#9CA4B0` | Вторичный текст, подписи, неактивные вкладки |
| `text/disabled` | `#7C838D` | `#636B78` | Текст неактивных кнопок и заблокированных полей |
| `text/inverse` | `#FFFFFF` | `#FFFFFF` | Текст на `action/primary` и `bg/assistant` |
| `text/inverse-muted` | `#C2C7D0` | `#B2B9C5` | Вторичный текст на тёмных поверхностях (`bg/assistant`) |
| `border/subtle` | `#E1E5EA` | `#2B313C` | Тонкие разделители (`1px`), обводка Secondary Button и полей |
| `status/success` | `#137548` | `#34C07F` | Успешное выполнение, пройденный этап |
| `status/success-bg` | `#EAF5EF` | `#132B20` | Фон успешного StatePanel / статуса |
| `status/revision` | `#AA2457` | `#E85B8E` | Статус «На доработку», метка контура платформы (`ПЛАТФОРМА / 01`) |
| `status/warning-bg` | `#FFF4DB` | `#2E2513` | Фон состояний `NoAccess` и `Confirmation` |
| `status/error` | `#BA2830` | `#F0646C` | Ошибка валидации, сбой загрузки |
| `status/error-bg` | `#FDECEE` | `#31181C` | Фон состояний `Error` и `ValidationError` |
| `chart/secondary` | `#8AA7C6` | `#5B7C9F` | Вторичные серии диаграмм и сравнительные шкалы |
| `chart/track` | `#DEE4ED` | `#28303D` | Трек прогресс-баров и полос Skeleton |

> **Запреты из `ANTI_SLOP_RULES.md`:** 0 хардкодных hex-значений в фича-экранах, 0 градиентов/неоновых свечений, в тёмной теме — ступени поверхностей и hairline-бордеры вместо тяжёлых теней.

---

## 2. Типографика (`Navigator v02`)

Используется пара шрифтов: **Manrope** (заголовки, названия разделов, крупные числовые метрики) + **Inter** (основной текст, формы, метаданные, кнопки, навигация).

| Style Token | Font Family | Weight | Size / LineHeight | Letter Spacing | Применение |
| --- | --- | ---: | --- | ---: | --- |
| `Navigator v02 / Display` | Manrope | 700 (Bold) | `44 / 50` | `-1.4%` (`-0.62px`) | Hero-заголовки (Desktop / Promo) |
| `Navigator v02 / Goal` | Manrope | 700 (Bold) | `32 / 38` | `-0.8%` | Заголовок текущей цели |
| `Navigator v02 / Metric` | Manrope | 600 (SemiBold) | `32 / 36` | `-1.0%` (`-0.32px`) | Крупные показатели (XP, прогресс, баллы) |
| `Navigator v02 / Mobile title` | Manrope | 700 (Bold) | `30 / 36` | `-1.0%` (`-0.30px`) | Главный заголовок мобильного экрана (`H1`) |
| `Navigator v02 / Section` | Manrope | 700 (Bold) | `24 / 30` | `-0.5%` (`-0.12px`) | Заголовок секции / карточки формы (`H2`) |
| `Navigator v02 / Title` | Manrope | 600 (SemiBold) | `20 / 26` | `-0.3%` (`-0.06px`) | Заголовок элемента списка / карточки (`H3`) |
| `Navigator v02 / Brand` | Manrope | 700 (Bold) | `18 / 21` | `-0.4%` (`-0.07px`) | Название экрана в мобильной шапке |
| `Navigator v02 / Body` | Inter | 400 (Regular) | `16 / 24` | `0` | Основной текст, значение в полях ввода |
| `Navigator v02 / Body small` | Inter | 400 (Regular) | `14 / 20` | `0` | Описания карточек, подписи пунктов |
| `Navigator v02 / Label` | Inter | 500 (Medium) | `14 / 20` | `0` | Лейблы полей, статусы, системная строка |
| `Navigator v02 / Action` | Inter | 600 (SemiBold) | `14 / 20` | `0` | Текст кнопок (`Primary` / `Secondary`) |
| `Navigator v02 / Caption` | Inter | 500 (Medium) | `12 / 16` | `+0.1%` | Подсказки полей, метаданные, коды специальностей |
| `Navigator v02 / Micro` | Inter | 500 (Medium) | `11 / 14` | `+0.1%` | Подписи вкладок нижней навигации |

**Правила реализации:**
- Все числовые метрики, проценты совпадения, баллы, XP и даты используют `fontVariant: ['tabular-nums']`.
- Подключить `@expo-google-fonts/manrope` и `@expo-google-fonts/inter` (веса `400`, `500`, `600`, `700`).

---

## 3. Сетка, отступы и радиусы

- **Базовый мобильный viewport:** `393×852` (iPhone 15/16) и `360×800` (Android baseline, проверено на `01 — Visual reset`).
- **Spacing scale (строго кратно 4px):** `0, 4, 8, 12, 16, 20, 24, 32, 40`.
  - Внешний padding скроллируемого контента: `20px` (Student / Admin) или `16px` (Organization forms).
  - Вертикальный шаг между секциями: `24px`, внутри карточек: `16px`, между лейблом и полем: `8px`.
- **Radii:**
  - `6px` (`radius/6`): мелкие образцы, элементы навигации, полосы скелетона.
  - `10px` (`radius/10`): кнопки (`48px` height), поля ввода (`min-h 48px`), компактные панели.
  - `16px` (`radius/16`): карточки контента, блок цели (`bg/goal`), карточка ИИ-навигатора (`bg/assistant`), `StatePanel`.
  - `4px`: чекбоксы (`20×20`).
- **Touch targets & Chrome:**
  - Мобильная шапка: `56px` height, кнопки `Bell` и `User` — `44×44pt` с иконкой `24×24`.
  - Нижняя панель навигации: `80px` height (с учётом safe area / home indicator), элементы `48px` height.
  - Кнопки и поля ввода: фиксированная минимальная высота `48px`.

---

## 4. Навигационная архитектура по ролям

Навигация строится на **Expo Router** с разделением по auth-контуру и роли активного пользователя:

### 4.1 Auth & Guest Stack (`04 — Public Website` Mobile)
- Стек без нижней навигации: Главная (`53:692`), Вход (`53:3466`), Регистрация (`53:3375`), Восстановление пароля (`53:3541`), Подтверждение почты (`53:4045`), Гостевой старт (`53:7061`), Помощь и документы (`53:7196`).

### 4.2 Student (`06 — Student Mobile` + `01 — Visual reset`)
- **Bottom Tabs (5 вкладок):**
  1. `Маршрут` — Личная траектория (`46:68`), Roadmap (`S42`), Node Detail (`S43`), Reward (`S44`), Диагностика (`S09–S20`), Результаты (`S21–S22`, `S26`).
  2. `Пробы` — Каталог профпроб (`S23`), Детали (`S24`), Уроки (`S25`, `S27–S29`), Задания и проверки (`S30–S41`).
  3. `Каталог` — Специальности (`SE|specialtyCatalog`, `SE|specialtyDetail`, `SE|specialtyCompare`), Сравнение курсов (`SE|courseCompare`), Калькулятор поступления (`SE|calculator*`), Поступление (`SE|enrollment*`).
  4. `Нави` — ИИ-навигатор чат (`SE|aiChat` / `Generating` / `Answer`), История диалогов (`SE|aiHistory`).
  5. `Ещё` — открывает overlay/sheet `Ещё возможности` (`49:986`): **Карьера** (Рынок профессий, Вакансии, Сохранённые), **Профиль** (Обзор, Личные данные, Интересы, Сертификаты, Код родителя, Безопасность, Согласия), **Уведомления** (Центр, Каналы), **Помощь**.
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
7. `Navigator / Assistant prompt` (тёмная карточка «Нави» `#202329`, `radius/16`)
8. `Navigator / Current goal` (блок текущей цели на `#EDF1F6`)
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
| **Sprint 4** | **Student Career, Specialties & AI «Нави»** | Каталог/детали/сравнение специальностей и курсов (`SE|specialty*`, `SE|courseCompare`), Калькулятор поступления (`SE|calculator*`), Карьерный рынок и Вакансии (`SE|careerMarket`, `SE|vacancy*`, `SE|savedVacancies`), Поступление (`SE|enrollment*`), ИИ-навигатор «Нави» (`SE|ai*`). |
| **Sprint 5** | **Student Profile, Settings & Parent Role** | Профиль студента, интересы, сертификаты, код родителя, безопасность, согласия, центр и каналы уведомлений (`SE|profile*`, `SE|parentLinkCode`, `SE|securitySettings`, `SE|legalConsents`, `SE|notification*`) + полный мобильный контур Родителя (`07 — Parent`: `P01–P08` + filter sheet). |
| **Sprint 6** | **Organization Role (5 Sub-roles)** | `ORG_ADMIN` (`O01–O07`), `METHODIST` (`O08–O15`), `TEACHER_REVIEWER` (`O16–O20`), `CURATOR` (`O21–O24`), `ADMISSIONS_CAREER` (`O25–O30`) + единый переиспользуемый `FilterBottomSheet` для 7 реестров. |
| **Sprint 7** | **Platform Admin Role, Polish & QA** | Операторский вход 2FA + 14 мобильных экранов консоли (`OperatorLogin`, `PlatformDashboard`, `Organization*`, `DiagnosticBank`, `QuestionEditor`, `ImportExport`, `Legal*`, `ConsentRegistry`, `AI*`, `AuditLog`, `SystemAnalytics`), полный аудит 5 UI-состояний, Light/Dark проверка и E2E-тестирование. |

### Вне мобильного скоупа (Web / Desktop / Documentation)
- **Не реализуются как нативные мобильные экраны:**
  - `53-28496` (`SE|pwaInstallGuide`) — Web/PWA-специфичная инструкция установки; в нативном iOS/Android-приложении не нужна.
  - 8 Desktop-примеров состояний из Group E (`53-16762`, `53-16882`, `53-16996`, `53-17106`, `53-17220`, `53-17334`, `53-17442`, `53-17576`) — покрываются их Mobile-парами и единым `StatePanel`.
  - 18 матриц `State coverage / *` из Group E и 2 холста `03 — Design System` — справочные доски дизайн-системы, а не отдельные экраны.
  - Desktop-страницы `05 — Student Desktop`, `08 — Organization Desktop`, `10 — Platform Admin Desktop` (используются только как справочник бизнес-логики при необходимости).
