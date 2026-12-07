# Матрица реализации экранов — Career Navigator 2.0 (Mobile & Web)

Мастер-таблица фактической реализации и тестового покрытия экранов приложения **Career Navigator 2.0 (Карьерный навигатор ГУАП)** в `apps/mobile` и `apps/web` (Группы 1–4).

> **Связанные документы:** [TESTING_REPORT.md](./TESTING_REPORT.md), [WEB_ARCHITECTURE.md](./WEB_ARCHITECTURE.md), [FIGMA_SCREEN_INVENTORY.md](./FIGMA_SCREEN_INVENTORY.md), [FIGMA_DESIGN_AUDIT.md](./FIGMA_DESIGN_AUDIT.md), [NAVIGATION_MAP.md](./NAVIGATION_MAP.md).

## Правила ведения матрицы

- **Статусы (`Status`):**
  - `Tested` — экран реализован в `apps/mobile/src/...`, подключён к навигационному дереву `React Navigation v7`, проверен в светлой и тёмной темах (`Light: Да`, `Dark: Да`) и покрыт автоматическими тестами `Jest + RNTL` (`Tests: Да`).
  - `Mapped to Web` / `DS Reference` — узлы Figma, относящиеся к публичному веб-контуру (`apps/web`) или справочным полотнам дизайн-системы и матриц состояний.
- **Консолидация мульти-состояний:** узлы Figma, представляющие шаги одного мастера, вкладки или шторки фильтров/редакторов (`BottomSheet`, `ModalDialog`, `SegmentedTabs`), реализованы в единых типизированных экранах `apps/mobile/src/features/*` без дублирования маршрутов.

---

## Сводка фактической реализации

| Контур / Роль | Узлов Figma (Mobile & Overlays) | Реализованные модули в `apps/mobile/src/` | Покрытие Jest (`Light` + `Dark`) | Текущий статус |
| --- | ---: | --- | --- | --- |
| **0. UI Kit & Системные оверлеи** | 21 (`12 — States & Overlays`) | 27 компонентов `components/ui/*` + `app/ErrorBoundary.tsx` | `ui-kit.test.tsx` (16), `App.test.tsx` (5) | **`Tested`** |
| **1. Auth & Onboarding** | 8 (`04 — Public`) + 8 (`S01–S08`) | 8 экранов в `features/auth/*` + `AuthNavigator.tsx` | `auth-student.test.tsx`, `App.test.tsx`, `integration-flows.test.tsx` | **`Tested`** |
| **2. Student (Маршрут, Диагностика, Профпробы, Карьера, ИИ «Нави», Профиль)** | 63 (`06 — Student`) + 4 (`01 — Visual reset`) | 24 экрана (`*Screen.tsx`) в `features/student/*`, `diagnostics/*`, `education/*`, `career/*`, `assistant/*` + `StudentNavigator.tsx` | `auth-student.test.tsx`, `edu-diagnostics.test.tsx`, `career-ai.test.tsx`, `integration-flows.test.tsx` | **`Tested`** |
| **3. Parent (Родитель)** | 9 (`07 — Parent`: 8 экранов + 1 шторка) | 5 экранов (`*Screen.tsx`) в `features/parent/*` + общие `Notifications`/`Settings`/`Profile` + `ParentNavigator.tsx` | `parent.test.tsx`, `integration-flows.test.tsx` | **`Tested`** |
| **4. Organization (5 подролей RBAC)** | 37 (`09 — Org Mobile`: 30 экранов + 7 шторок) | 8 экранов (`*Screen.tsx`) в `features/organization/*` + `OrgNavigator.tsx` | `org-admin.test.tsx`, `integration-flows.test.tsx` | **`Tested`** |
| **5. Platform Admin (Оператор)** | 15 (`11 — Platform Admin Mobile`) | 5 экранов (`*Screen.tsx`) в `features/admin/*` + 2FA в `LoginScreen.tsx` + `AdminNavigator.tsx` | `org-admin.test.tsx`, `repositories.test.ts`, `integration-flows.test.tsx` | **`Tested`** |
| **Итого в `apps/mobile`** | **165 мобильных и оверлейных узлов** | **50 файлов экранов (`*Screen.tsx`) в 9 фича-папках + 27 UI-примитивов + 6 навигаторов** | **10 наборов (`Jest + RNTL`, 100% PASS)** | **`Tested`** |

---

## 1. Auth, Onboarding & Shared Overlays (`Public` / `Shared`)

| Экран / Флоу | Figma Node | Роль | Файл реализации | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Экран инициализации сессии (`Splash` / `S01 Loading`) | `53:38042` | Auth / Shared | `apps/mobile/src/features/auth/SplashScreen.tsx` | Да | Да | Да | `Tested` |
| Онбординг и первичная настройка профиля (`S02–S08`) | `53:38114`, `53:38199`, `53:38283`, `53:38361`, `53:38444`, `53:38532`, `53:38614` | Auth / Student | `apps/mobile/src/features/auth/OnboardingScreen.tsx`, `apps/mobile/src/features/auth/ProfileSetupScreen.tsx` | Да | Да | Да | `Tested` |
| Главная / Стартовый экран и демо-старт по ролям (`01 · Главная`, `08 · Гостевой старт`) | `53:692`, `53:7061` | Auth / Guest | `apps/mobile/src/features/auth/WelcomeScreen.tsx` | Да | Да | Да | `Tested` |
| Выбор роли и регистрация аккаунта (`02 · Регистрация`, `05 · Аккаунт создан`, `06 · Подтверждение`, `O01_Registration`, согласия УПС/ОПД) | `53:3375`, `53:3977`, `53:4045`, `53:30448` | Auth / All Roles | `apps/mobile/src/features/auth/RegisterRoleScreen.tsx`, `apps/mobile/src/features/auth/RegisterFormScreen.tsx` | Да | Да | Да | `Tested` |
| Вход в аккаунт и 2FA-вход оператора (`03 · Вход`, `OperatorLogin`) | `53:3466`, `53:7437` | Auth / Admin | `apps/mobile/src/features/auth/LoginScreen.tsx` | Да | Да | Да | `Tested` |
| Восстановление пароля и статус отправленного письма (`04 · Восстановление`, `07 · Письмо`) | `53:3541`, `53:4115` | Auth / Guest | `apps/mobile/src/features/auth/ForgotPasswordScreen.tsx` | Да | Да | Да | `Tested` |
| Универсальная панель состояний и глобальный перехват ошибок (`StatePanel` + 8 моб. состояний) | `53:12799`, `53:27951`, `53:16819`, `53:16936`, `53:17048`, `53:17160`, `53:17274`, `53:17385`, `53:17506`, `53:17635` | Shared | `apps/mobile/src/components/ui/StatePanel.tsx`, `apps/mobile/src/app/ErrorBoundary.tsx` | Да | Да | Да | `Tested` |
| Системные оверлеи и элементы управления (`ModalDialog`, `BottomSheet`, `Toast`, `Select`, `SearchInput`, `FilterChips`, `SegmentedTabs`) | `53:13188`, `53:13208`, `53:13220`, `53:13248`, `53:13279`, `53:13280`, `53:13303`, `53:13420`, `53:13520` | Shared | `apps/mobile/src/components/ui/*` | Да | Да | Да | `Tested` |

> **Примечание по страницам `04 — Public Website` (`53:7131`, `53:7196`, `53:10505`, `53:10605`):** данные 4 фрейма относятся к публичному веб-сайту (см. Раздел 6). В нативном приложении валидация некорректных deep links реализована через `sanitizeDeepLinkParam` в `apps/mobile/src/navigation/linking.ts`, а просмотр и подписание согласий на обработку данных встроены в `RegisterFormScreen.tsx`, `ParentConsentsScreen.tsx` и `AdminContentDiagnosticsScreen.tsx`.

---

## 2. Student — Школьник / Абитуриент / Студент (`01 — Visual reset` & `06 — Student Mobile`)

### 2.1 Главная траектория, маршрут и меню «Ещё»

| Экран / Флоу | Figma Node | Роль | Файл реализации | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Личная траектория — главный дашборд вкладки «Маршрут» (iOS & Android) | `46:68`, `49:883` | Student | `apps/mobile/src/features/student/StudentDashboardScreen.tsx` | Да | Да | Да | `Tested` |
| Карьерный маршрут в стиле Duolingo с S-кривой, HUD серии/XP, поповерами и финальным трофеем (`S42\|roadmap`, `S43\|nodeDetail`) | `53:50353`, `53:50557` | Student | `apps/mobile/src/features/student/CareerRoadmapScreen.tsx` | Да | Да | Да | `Tested` |
| Достижения, награды этапов и портфолио сертификатов (`S44\|reward`, `S41\|certificate`, `SE\|profileCertificates`) | `53:50674`, `53:50254`, `53:25220` | Student | `apps/mobile/src/features/student/AchievementsScreen.tsx` | Да | Да | Да | `Tested` |
| Меню «Ещё» (переходы в Карьеру, Профиль, Достижения, Уведомления, Настройки) | `49:986`, `49:1039` | Student | `apps/mobile/src/features/student/MoreScreen.tsx` | Да | Да | Да | `Tested` |

### 2.2 Профориентационная диагностика и профиль компетенций

| Экран / Флоу | Figma Node | Роль | Файл реализации | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Центр диагностики: вводный обзор, инструкции, методология и возобновление (`S9`, `S10`, `S17`, `S26`) | `53:38679`, `53:38734`, `53:39339`, `53:46542` | Student | `apps/mobile/src/features/diagnostics/DiagnosticsHubScreen.tsx` | Да | Да | Да | `Tested` |
| Адаптивный 5-фазный движок диагностики (`CORE/CLARIFYING/DEEP/SOFT_SKILL/READY`, 7–16 вопросов из 20, шкала уверенности) | `53:38807..53:39510` | Student | `apps/mobile/src/features/diagnostics/DiagnosticRunnerScreen.tsx` | Да | Да | Да | `Tested` |
| Обзор результатов диагностики и рекомендованных направлений (`S21\|resultsOverview`) | `53:45789` | Student | `apps/mobile/src/features/diagnostics/DiagnosticResultsScreen.tsx` | Да | Да | Да | `Tested` |
| Детальный профиль предметных и гибких навыков (`S22\|resultsSkills`) | `53:45927` | Student | `apps/mobile/src/features/diagnostics/SkillsProfileScreen.tsx` | Да | Да | Да | `Tested` |

### 2.3 Профпробы, курсы, уроки и проверка заданий

| Экран / Флоу | Figma Node | Роль | Файл реализации | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Каталог профессиональных проб с поиском и фильтрами (`S23\|trialsCatalog`) | `53:46048` | Student | `apps/mobile/src/features/education/TrialsListScreen.tsx` | Да | Да | Да | `Tested` |
| Детальная карточка профпробы, запись и программа (`S24\|trialDetail`, `S25\|lessonOutline`) | `53:46244`, `53:46425` | Student | `apps/mobile/src/features/education/TrialDetailScreen.tsx` | Да | Да | Да | `Tested` |
| Каталог и сравнение образовательных курсов (`SE\|courseCompare`) | `53:24901` | Student | `apps/mobile/src/features/education/CoursesCatalogScreen.tsx` | Да | Да | Да | `Tested` |
| Детальная страница курса и модулей | `53:46425` | Student | `apps/mobile/src/features/education/CourseDetailScreen.tsx` | Да | Да | Да | `Tested` |
| Экран урока: теория, видео-материал, чек-лист и мини-тест (`S27–S31`) | `53:48738`, `53:48860`, `53:48987`, `53:49100`, `53:49214` | Student | `apps/mobile/src/features/education/LessonScreen.tsx` | Да | Да | Да | `Tested` |
| Практическое задание: отправка, ожидание, рубрика ИИ/преподавателя, обратная связь и повторная отправка (`S32–S40`) | `53:49309`, `53:49410`, `53:49510`, `53:49617`, `53:49724`, `53:49835`, `53:49928`, `53:50026`, `53:50142` | Student | `apps/mobile/src/features/education/AssignmentScreen.tsx` | Да | Да | Да | `Tested` |

### 2.4 Специальности ГУАП, калькулятор поступления, карьера и ИИ «Нави»

| Экран / Флоу | Figma Node | Роль | Файл реализации | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Каталог специальностей СПО/ВО ГУАП с поиском и фильтрами (`SE\|specialtyCatalog`) | `53:18548` | Student | `apps/mobile/src/features/career/SpecialtiesListScreen.tsx` | Да | Да | Да | `Tested` |
| Детальная карточка специальности и избранное (`SE\|specialtyDetail`) | `53:18694` | Student | `apps/mobile/src/features/career/SpecialtyDetailScreen.tsx` | Да | Да | Да | `Tested` |
| Подбор и сравнение направлений по профилю (`SE\|specialtyCompare`) | `53:18827` | Student | `apps/mobile/src/features/career/SpecialtyMatchingScreen.tsx` | Да | Да | Да | `Tested` |
| Калькулятор поступления Колледжа ГУАП (СПО, аттестат `3.00–5.00`, после 9/11 кл., бюджет/контракт: `High`, `Borderline`, `Below`) | `53:18992`, `53:19117`, `53:19242` | Student | `apps/mobile/src/features/career/AdmissionCalculatorScreen.tsx` | Да | Да | Да | `Tested` |
| Аналитика приёма и статус заявки на поступление (`SE\|enrollmentRequest`, `Pending`, `Confirmed`) | `53:20121`, `53:23670`, `53:23810` | Student | `apps/mobile/src/features/career/AdmissionAnalyticsScreen.tsx` | Да | Да | Да | `Tested` |
| Карьерная аналитика и обзор рынка профессий (`SE\|careerMarket`) | `53:19487` | Student | `apps/mobile/src/features/career/CareerAnalyticsScreen.tsx` | Да | Да | Да | `Tested` |
| Диалог с ИИ-навигатором «Нави» + локальный роутер `naviLocalRouter` (эскалация к LLM на 3-м повторе) | `53:23948`, `53:24101`, `53:24245`, `53:24404` | Student | `apps/mobile/src/features/assistant/AiAssistantScreen.tsx` | Да | Да | Да | `Tested` |

### 2.5 Профиль, код родителя, настройки темы/безопасности и уведомления

| Экран / Флоу | Figma Node | Роль | Файл реализации | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Профиль: обзор, редактирование данных, интересы, код привязки родителя (`GUAP26`) и переключатель демо-ролей (`SE\|profileOverview`, `profilePersonal`, `profileInterests`, `parentLinkCode`) | `53:24569`, `53:24740`, `53:25053`, `53:25381` | Shared / Student | `apps/mobile/src/features/student/ProfileScreen.tsx` | Да | Да | Да | `Tested` |
| Настройки темы (`System`/`Light`/`Dark`), каналов уведомлений, безопасности и согласий (`SE\|securitySettings`, `legalConsents`, `notificationChannels`) | `53:27624`, `53:27792`, `53:28312` | Shared / Student | `apps/mobile/src/features/student/SettingsScreen.tsx` | Да | Да | Да | `Tested` |
| Центр уведомлений (`SE\|notificationCenter`, `NotificationCenter`, `NotificationItem`) | `53:28142`, `53:13588`, `53:13551` | Shared / All Roles | `apps/mobile/src/features/student/NotificationsScreen.tsx` | Да | Да | Да | `Tested` |

---

## 3. Parent — Родитель (`07 — Parent Desktop & Mobile`)

| Экран / Флоу | Figma Node | Роль | Файл реализации | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Дашборд родителя, переключение детей и привязка ребёнка по коду через `BottomSheet` (`P01_Dashboard`, `P08_AddChild`) | `53:4528`, `53:6122` | Parent | `apps/mobile/src/features/parent/ParentDashboardScreen.tsx` | Да | Да | Да | `Tested` |
| Прогресс ребёнка: маршрут, диагностика и профпробы с фильтрацией (`P03_Trials` + шторка `53:37114`) | `53:5008`, `53:37114` | Parent | `apps/mobile/src/features/parent/ParentProgressScreen.tsx` | Да | Да | Да | `Tested` |
| Аналитический отчёт и рекомендации для родителя (`P02_ChildReport`) | `53:4773` | Parent | `apps/mobile/src/features/parent/ParentReportsScreen.tsx` | Да | Да | Да | `Tested` |
| Реестр родительских согласий: подписание и отзыв с подтверждением (`P04_Consents`, `P05_SignConsent`, `P06_WithdrawConsent`) | `53:5259`, `53:5471`, `53:5665` | Parent | `apps/mobile/src/features/parent/ParentConsentsScreen.tsx` | Да | Да | Да | `Tested` |
| Меню «Ещё» родителя + уведомления, профиль и настройки (`P07_Notifications`) | `53:5897` | Parent | `apps/mobile/src/features/parent/ParentMoreScreen.tsx` + `NotificationsScreen.tsx` | Да | Да | Да | `Tested` |

---

## 4. Organization — Учебная организация, 5 подролей RBAC (`09 — Organization Mobile`)

| Экран / Флоу | Figma Node | Подроли (`OrgSubRole`) | Файл реализации | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Дашборд организации, статус верификации, реквизиты и быстрый переключатель 5 подролей (`O02`, `O03`, `O07`) | `53:30573`, `53:30700`, `53:31469` | Все 5 подролей (`ORG_ADMIN` и др.) | `apps/mobile/src/features/organization/OrgDashboardScreen.tsx` | Да | Да | Да | `Tested` |
| Управление сотрудниками, редактор подролей и инвайт-ссылки со шторкой фильтров (`O04` + sheet, `O05`, `O06`) | `53:30952`, `53:31186`, `53:31258`, `53:31361` | `ORG_ADMIN` (RBAC-защита от иных подролей) | `apps/mobile/src/features/organization/OrgStaffScreen.tsx` | Да | Да | Да | `Tested` |
| Каталог и rich-конструктор курсов/профпроб (уроки с фото, пресетами ГУАП, вложениями и Markdown-сниппетами), задания и публикация (`O08–O15`) | `53:31592..53:33108` | `METHODIST`, `ORG_ADMIN` | `apps/mobile/src/features/organization/OrgCoursesScreen.tsx` | Да | Да | Да | `Tested` |
| Очередь работ студентов на ручную проверку с фильтрами (`O16` + sheet) | `53:33175`, `53:33428` | `TEACHER_REVIEWER`, `ORG_ADMIN` | `apps/mobile/src/features/organization/OrgReviewsScreen.tsx` | Да | Да | Да | `Tested` |
| Проверка работы по рубрике, принятие, возврат на доработку и комментарии (`O17`, `O18`, `O19`, `O20`) | `53:33504`, `53:33776`, `53:33874`, `53:33976` | `TEACHER_REVIEWER`, `ORG_ADMIN` | `apps/mobile/src/features/organization/OrgReviewDetailScreen.tsx` | Да | Да | Да | `Tested` |
| Учебные группы куратора, прогресс студентов и инвайт-коды групп (`O21`, `O22` + sheet, `O23`, `O24`) | `53:34078`, `53:34339`, `53:34574`, `53:34646`, `53:34767` | `CURATOR`, `ORG_ADMIN` | `apps/mobile/src/features/organization/OrgGroupsStudentsScreen.tsx` | Да | Да | Да | `Tested` |
| Приёмная кампания, реестр заявок, квоты СПО (бюджет/платно) и справочник проходных баллов аттестата (`O25–O30`) | `53:35025..53:36122` | `ADMISSIONS_CAREER`, `ORG_ADMIN` | `apps/mobile/src/features/organization/OrgAdmissionsScreen.tsx` | Да | Да | Да | `Tested` |
| Аналитика организации и приёмной кампании Колледжа ГУАП | — | `ORG_ADMIN`, `ADMISSIONS_CAREER` | `apps/mobile/src/features/organization/OrgAnalyticsScreen.tsx` | Да | Да | Да | `Tested` |

---

## 5. Platform Admin — Оператор Платформы (`11 — Platform Admin Mobile`)

| Экран / Флоу | Figma Node | Роль | Файл реализации | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Операторский вход с обязательным кодом 2FA (`OperatorLogin`) | `53:7437` | Platform Admin | `apps/mobile/src/features/auth/LoginScreen.tsx` (`operatorLogin` + TOTP `123456`) | Да | Да | Да | `Tested` |
| Обзор платформы и системная аналитика KPI/SLA (`PlatformDashboard`, `SystemAnalytics`) | `53:7551`, `53:9899` | Platform Admin | `apps/mobile/src/features/admin/AdminOverviewScreen.tsx` | Да | Да | Да | `Tested` |
| Реестр организаций, карточка проверки, верификация/блокировка и пользователи (`OrganizationList`, `OrganizationDetail`, `ApproveOrganization`) | `53:7761`, `53:7953`, `53:8110` | Platform Admin | `apps/mobile/src/features/admin/AdminOrgsUsersScreen.tsx` | Да | Да | Да | `Tested` |
| Банк вопросов диагностики, редактор вопросов, импорт/экспорт, юр. документы и реестр согласий (`DiagnosticBank`, `QuestionEditor`, `ImportExport`, `LegalDocuments`, `LegalVersionEditor`, `ConsentRegistry`) | `53:8222`, `53:8427`, `53:8684`, `53:8860`, `53:9014`, `53:9151` | Platform Admin | `apps/mobile/src/features/admin/AdminContentDiagnosticsScreen.tsx` | Да | Да | Да | `Tested` |
| Мониторинг AI-сервисов «Нави» и инспекция конкретных запросов (`AIMonitor`, `AIRequestDetail`) | `53:9341`, `53:9545` | Platform Admin | `apps/mobile/src/features/admin/AdminAiMonitorScreen.tsx` | Да | Да | Да | `Tested` |
| Журнал аудита критических событий и действий операторов (`AuditLog`) | `53:9702` | Platform Admin | `apps/mobile/src/features/admin/AdminAuditLogScreen.tsx` | Да | Да | Да | `Tested` |

---

## 6. Web-only и справочные узлы дизайн-системы (вне нативных маршрутов `apps/mobile`)

Следующие узлы из `FIGMA_SCREEN_INVENTORY.md` и дополнительных страниц файла Figma относятся к веб-контуру (`apps/web`, см. [WEB_ARCHITECTURE.md](./WEB_ARCHITECTURE.md)) или справочным спецификациям дизайн-системы (`DS Reference`):

| Категория | Узлы Figma | Назначение и статус |
| --- | --- | --- |
| **Web / PWA (`Group A`)** | `53:28496` (`SE\|pwaInstallGuide`) | Инструкция установки PWA из браузера — `Mapped to Web` (`apps/web`) |
| **Desktop State Screens (`Group E`, 8 узлов)** | `53:16762`, `53:16882`, `53:16996`, `53:17106`, `53:17220`, `53:17334`, `53:17442`, `53:17576` | Десктопные пары состояний — `Mapped to Web` (мобильные пары покрыты `StatePanel.tsx`) |
| **Public Website Pages (`04 — Public`, 4 моб. фрейма)** | `53:7131`, `53:7196`, `53:10505`, `53:10605` | Страницы публичного портала; в Mobile deep link санитизация работает в `linking.ts`, а согласия на обработку данных встроены в экраны ролей |
| **Design System & State Coverage (`Group B` + `Group E`, 20 узлов)** | `46:73`, `53:43410` + 18 досок `State coverage / *` (`53:39540..53:43195`) | `DS Reference` (`Analyzed`) — реализованы в `@career-nav/design-tokens` и `apps/mobile/src/components/ui/*` |

---

## 7. Матрица реализации веб-экранов (`apps/web`, Группы 1–4)

Веб-приложение реализовано на **Vite 6 + React 19 + React Router 7 + TanStack Query 5 + Zustand** с полной поддержкой тем `Light / Dark / System` (Zero-FOUC) и тестами **Vitest + React Testing Library + Playwright**.

| Контур / Группа | Маршрут (`apps/web`) | Роль / Подроль | Файл реализации | Light / Dark | Tests (Vitest / E2E) | Статус (`main`) |
| --- | --- | --- | --- | --- | --- | --- |
| **Публичный лендинг** | `/` | Guest / All | `apps/web/src/features/landing/LandingPage.tsx` | Да / Да | `LandingPage.test.tsx`, `e2e/` | `Tested` |
| **Авторизация и 2FA** | `/login`, `/login?dev=1`, `/operator/login` | All / Admin | `apps/web/src/features/auth/LoginPage.tsx`, `AuthShell.tsx` | Да / Да | `AuthFlow.test.tsx`, `AppRouter.test.tsx`, `e2e/` | `Tested` |
| **Регистрация и восстановление** | `/register`, `/forgot-password`, `/reset-password` | Guest | `apps/web/src/features/auth/{Register,ForgotPassword,ResetPassword}Page.tsx` | Да / Да | `AuthFlow.test.tsx` | `Tested` |
| **Онбординг и профиль школьника** | `/student/onboarding`, `/student/profile-setup` | `STUDENT` | `apps/web/src/features/onboarding/{Onboarding,ProfileSetup}Page.tsx` | Да / Да | `OnboardingPage.test.tsx` | `Tested` |
| **Уведомления и настройки** | `/*/notifications`, `/*/settings`, `/org/profile` | All Roles | `apps/web/src/features/{notifications/NotificationsPage,settings/SettingsPage}.tsx` | Да / Да | `NotificationsPage.test.tsx`, `SettingsPage.test.tsx` | `Tested` |
| **Приглашение в организацию (2.1)** | `/org-invitation` | Guest / Auth | `apps/web/src/router/OrgInvitationPage.tsx` | Да / Да | `AppRouter.test.tsx`, `e2e/` | `Tested` |
| **Дашборд организации и сотрудники (2.1)** | `/org`, `/org/team` | Все 5 подролей / `ORG_ADMIN` | `apps/web/src/router/{OrgDashboardPage,OrgStaffPage,OrgStaffDialog,OrgLayout}.tsx` | Да / Да | `AppRouter.test.tsx`, `e2e/` | `Tested` |
| **Конструктор профпроб и выделенный редактор уроков (2.2 + 4.1.1)** | `/org/courses`, `/org/courses/new`, `/org/courses/:courseId/edit`, `/org/courses/:courseId/lessons/:lessonId` | `METHODIST`, `ORG_ADMIN` (просмотр списка) | `apps/web/src/router/{OrgCoursesPage,OrgTrialEditor,OrgTrialLessons,LessonContentEditor,LessonMediaEditor,LessonAssignmentEditor,useEditorNavigationGuard}.tsx` | Да / Да | `OrgTrialEditor.integration.test.tsx`, `LessonAssignmentEditor.test.tsx`, `useCourseEditorActions.test.tsx`, `e2e/session.spec.ts` | `Tested` |
| **Очередь и проверка работ (2.3)** | `/org/reviews`, `/org/reviews/:id` | `TEACHER_REVIEWER`, `ORG_ADMIN` | `apps/web/src/router/{OrgReviewsPage,OrgReviewDetailPage}.tsx` | Да / Да | `OrgReviewAndGroups.integration.test.tsx` | `Tested` |
| **Учебные группы и заметки куратора (2.3)** | `/org/groups` | `CURATOR`, `ORG_ADMIN` | `apps/web/src/router/OrgGroupsStudentsPage.tsx` | Да / Да | `OrgReviewAndGroups.integration.test.tsx` | `Tested` *(редизайн групп — Группа 4.1.2)* |
| **Приёмная комиссия и квоты СПО (2.4)** | `/org/admissions` | `ADMISSIONS_CAREER`, `ORG_ADMIN` | `apps/web/src/router/{OrgAdmissionsPage,OrgApplicationsQueue}.tsx` | Да / Да | `OrgAdmissionsAnalytics.integration.test.tsx` + PG `org-admissions.integration.spec.ts` | `Tested` *(чипы-фильтры статусов — Группа 4.1.3)* |
| **Аналитика организации (2.4)** | `/org/analytics`, `/org/reports` | `ORG_ADMIN`, `ADMISSIONS_CAREER` | `apps/web/src/router/OrgAnalyticsPage.tsx` | Да / Да | `OrgAdmissionsAnalytics.integration.test.tsx` | `Tested` |
| **Кабинет родителя — база (3.1)** | `/parent`, `/parent/overview`, `/parent/progress`, `/parent/more` | `PARENT` | `apps/web/src/features/parent/{ParentLayout,ParentDashboardPage,ParentProgressPage,ParentMorePage,ChildSwitcherBar,LinkChildModal}.tsx` | Да / Да | `ParentWorkspace.test.tsx` | `Tested` |
| **Кабинет родителя — отчёты и согласия (3.2)** | `/parent/reports`, `/parent/consents` | `PARENT` | `apps/web/src/features/parent/{ParentReportsPage,ParentConsentsPage}.tsx` | Да / Да | `ParentReportsConsents.test.tsx`, API `flows.e2e-spec.ts` | `Tested` |
| **Консоль оператора — обзор, организации и пользователи (3.3)** | `/admin/overview`, `/admin/organizations`, `/admin/settings` | `PLATFORM_ADMIN` | `apps/web/src/features/admin/{AdminLayout,AdminOverviewPage,AdminOrgsUsersPage,AdminUsersTab,operatorSessionTimer}.tsx` | Да / Да | `AdminWorkspace.test.tsx`, API `auth-rbac.spec.ts` + `flows.e2e-spec.ts` | `Tested` |
| **Консоль оператора — контент, AI-монитор и аудит (3.4)** | `/admin/content`, `/admin/ai`, `/admin/audit` | `PLATFORM_ADMIN` | В PR #18 (`feat/web-subgroup-3-4`) | Да / Да | Vitest + API Unit/E2E | `In Review (PR #18)` |
| **Полный веб-кабинет школьника (Группа 1)** | `/student/roadmap`, `/student/diagnostics`, `/student/trials`, `/student/specialties`, `/student/navi` | `STUDENT` | В разработке (Группа 1) | — | — | `In Progress` |
