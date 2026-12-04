# Матрица реализации мобильных экранов — Career Navigator 2.0

Мастер-таблица отслеживания реализации **всех мобильных экранов, многошаговых флоу и оверлеев** приложения **Career Navigator 2.0 (Карьерный навигатор ГУАП)** в `apps/mobile`.

> **Связанные документы:** [FIGMA_SCREEN_INVENTORY.md](./FIGMA_SCREEN_INVENTORY.md), [FIGMA_DESIGN_AUDIT.md](./FIGMA_DESIGN_AUDIT.md), [MOBILE_IMPLEMENTATION_PLAN.md](./MOBILE_IMPLEMENTATION_PLAN.md), [NAVIGATION_MAP.md](./NAVIGATION_MAP.md).

## Правила ведения матрицы

- **Статусы (`Status`):** `Planned` → `In Progress` → `Implemented` → `Verified` (после прохождения `tsc`, `eslint`, Light/Dark ревью и тестов `Jest + RNTL`).
- **Колонки `Light` / `Dark` / `Tests`:** изначально `Planned`, переводятся в `Done` только после фактической проверки экрана в светлой теме, тёмной теме и написания автоматических тестов.
- **Объединение мульти-состояний:** узлы Figma, представляющие состояния одного экрана (например, `S01–S08`, `S11–S20`, 3 зоны калькулятора, 3 состояния поступления, 3 состояния ИИ-чата, 7 шторок фильтров организации), перечислены с точными `Node ID`, чтобы ни одно визуальное состояние не было потеряно при сборке единого типизированного React Native экрана.

---

## Сводка охвата

| Контур / Роль | Узлов Figma (Mobile & Overlays) | Уникальных экранов / флоу в `apps/mobile` | Целевой спринт | Текущий статус |
| --- | ---: | ---: | --- | --- |
| **1. Auth, Guest & Shared Overlays** | 12 (`04 — Public`) + 21 (`12 — States & Overlays`) | 12 экранов Auth + единый пакет оверлеев / `StatePanel` | Sprint 1 | `Planned` |
| **2. Student (Школьник / Абитуриент / Студент)** | 71 (`06 — Student`) + 4 (`01 — Visual reset`) | 46 экранов / stateful-флоу + шторка «Ещё» | Sprint 1–5 | `Planned` |
| **3. Parent (Родитель)** | 9 (`07 — Parent`: 8 экранов + 1 шторка) | 8 экранов + конфиг `FilterBottomSheet` | Sprint 5 | `Planned` |
| **4. Organization (5 подролей)** | 37 (`09 — Org Mobile`: 30 экранов + 7 шторок) | 30 экранов + 7 конфигов `FilterBottomSheet` | Sprint 6 | `Planned` |
| **5. Platform Admin (Оператор платформы)** | 15 (`11 — Platform Admin Mobile`) | 15 экранов | Sprint 7 | `Planned` |
| **Итого по мобильному приложению** | **169 мобильных и общих узлов Figma** | **111 экранов / флоу + общие оверлеи** | **Sprint 1–8** | **`Planned`** |

---

## 1. Auth, Guest & Shared Overlays (`Public` / `Shared`)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Главная / Стартовый экран (`01 · Главная`) | `53:692` | Auth / Guest | `WelcomeScreen` (`AuthStack`, Sprint 1) | Planned | Planned | Planned | Planned |
| Регистрация аккаунта (`02 · Регистрация`, все роли + код ребёнка) | `53:3375` | Auth / Guest | `RegisterScreen` (`AuthStack`, RHF + Zod, Sprint 1) | Planned | Planned | Planned | Planned |
| Вход в аккаунт (`03 · Вход`) | `53:3466` | Auth / Guest | `LoginScreen` (`AuthStack`, RHF + Zod, Sprint 1) | Planned | Planned | Planned | Planned |
| Восстановление пароля (`04 · Восстановление пароля`) | `53:3541` | Auth / Guest | `ForgotPasswordScreen` (`AuthStack`, Sprint 1) | Planned | Planned | Planned | Planned |
| Аккаунт успешно создан (`05 · Аккаунт создан`) | `53:3977` | Auth / Guest | `AccountCreatedScreen` (`AuthStack`, Sprint 1) | Planned | Planned | Planned | Planned |
| Подтверждение электронной почты (`06 · Подтверждение почты`) | `53:4045` | Auth / Guest | `VerifyEmailScreen` (`AuthStack`, Sprint 1) | Planned | Planned | Planned | Planned |
| Письмо для восстановления отправлено (`07 · Письмо`) | `53:4115` | Auth / Guest | `ResetEmailSentScreen` (`AuthStack`, Sprint 1) | Planned | Planned | Planned | Planned |
| Гостевой старт без регистрации (`08 · Гостевой старт`) | `53:7061` | Auth / Guest | `GuestStartScreen` (`AuthStack`, гостевая сессия, Sprint 1) | Planned | Planned | Planned | Planned |
| Ошибка или истечение ссылки (`09 · Ошибка ссылки`) | `53:7131` | Auth / Guest | `InvalidLinkScreen` (`AuthStack` / Deep Link fallback, Sprint 1) | Planned | Planned | Planned | Planned |
| Помощь и правовые документы (`10 · Помощь и документы`) | `53:7196` | Shared | `HelpAndLegalScreen` (доступен из Auth и «Ещё», Sprint 1) | Planned | Planned | Planned | Planned |
| Пользовательское соглашение (`11 · УПС · Проект`) | `53:10505` | Shared | `LegalDocumentReaderScreen` (`docType="terms"`, Sprint 1) | Planned | Planned | Planned | Planned |
| Политика обработки ПДн (`12 · ОПД · Проект`) | `53:10605` | Shared | `LegalDocumentReaderScreen` (`docType="privacy"`, Sprint 1) | Planned | Planned | Planned | Planned |
| Универсальная панель 12 состояний (`Navigator / StatePanel` + 8 моб. примеров) | `53:12799`, `53:27951`, `53:16819`, `53:16936`, `53:17048`, `53:17160`, `53:17274`, `53:17385`, `53:17506`, `53:17635` | Shared | `StatePanel` (`shared/ui/StatePanel`, 12 вариантов, Sprint 1) | Planned | Planned | Planned | Planned |
| Системные оверлеи (`Modal`, `Drawer`, `BottomSheet`, `Tooltip`, `Toast`, `Dropdown`, `DatePicker`, `SearchFilter`, `FileUpload`) | `53:13188`, `53:13208`, `53:13220`, `53:13248`, `53:13279`, `53:13280`, `53:13303`, `53:13420`, `53:13520` | Shared | Переиспользуемые компоненты `shared/ui/*` (Sprint 1) | Planned | Planned | Planned | Planned |

---

## 2. Student — Школьник / Абитуриент / Студент (`01 — Visual reset` & `06 — Student Mobile`)

### 2.1 Онбординг, главная траектория и маршрут (Sprint 1–2)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Онбординг студента: 8-шаговый мастер (`S01` Loading → `S02` Welcome → `S03` Status → `S04` Birth → `S05` Class → `S06` City → `S07` Mean GPA → `S08` Ready) | `53:38042`, `53:38114`, `53:38199`, `53:38283`, `53:38361`, `53:38444`, `53:38532`, `53:38614` | Student | `StudentOnboardingWizardScreen` (8 шагов + черновик, Sprint 1) | Planned | Planned | Planned | Planned |
| Личная траектория — главный экран вкладки «Маршрут» (iOS `393×852` & Android `360×800`) | `46:68`, `49:883` | Student | `PersonalTrajectoryScreen` (`RouteTab` root, Sprint 2) | Planned | Planned | Planned | Planned |
| Меню «Ещё возможности» (Карьера, Профиль, Уведомления, Помощь) | `49:986`, `49:1039` | Student | `StudentMoreSheet` (`MoreTab` overlay / `BottomSheet`, Sprint 2) | Planned | Planned | Planned | Planned |
| Карьерный маршрут (`S42\|roadmap` — этапы `Completed`, `Active`, `Locked`) | `53:50353` | Student | `CareerRoadmapScreen` (`RouteStack`, Sprint 2) | Planned | Planned | Planned | Planned |
| Детальная карточка узла маршрута (`S43\|nodeDetail`) | `53:50557` | Student | `RoadmapNodeDetailScreen` (`RouteStack`, Sprint 2) | Planned | Planned | Planned | Planned |
| Награда за завершение этапа маршрута (`S44\|reward`) | `53:50674` | Student | `RoadmapRewardScreen` (`RouteStack` modal, Sprint 2) | Planned | Planned | Planned | Planned |

### 2.2 Профориентационная диагностика и результаты (Sprint 2)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Вводный экран диагностики (`S9 / diagnosticIntro`) | `53:38679` | Student | `DiagnosticIntroScreen` (`DiagnosticStack`, Sprint 2) | Planned | Planned | Planned | Planned |
| Инструкции перед стартом диагностики (`S10 / diagnosticInstructions`) | `53:38734` | Student | `DiagnosticInstructionsScreen` (`DiagnosticStack`, Sprint 2) | Planned | Planned | Planned | Planned |
| Движок прохождения вопросов диагностики (`S11` Single, `S12` Multi, `S13` Scale, `S15` Case, `S16` Scenario) | `53:38807`, `53:38900`, `53:39007`, `53:39175`, `53:39267` | Student | `DiagnosticRunnerScreen` (5 типов вопросов + автосохранение, Sprint 2) | Planned | Planned | Planned | Planned |
| Пауза, возобновление и досрочный выход из диагностики (`S14` Pause, `S17` Resume, `S18` Exit) | `53:39097`, `53:39339`, `53:39398` | Student | `DiagnosticSessionModals` + `DiagnosticResumeBanner` (Sprint 2) | Planned | Planned | Planned | Planned |
| Завершение и расчёт результатов диагностики (`S19` Done, `S20` Processing) | `53:39457`, `53:39510` | Student | `DiagnosticCompletionScreen` (`Done` → `Processing`, Sprint 2) | Planned | Planned | Planned | Planned |
| Обзор результатов диагностики (`S21\|resultsOverview`) | `53:45789` | Student | `DiagnosticResultsOverviewScreen` (`RouteStack`, Sprint 2) | Planned | Planned | Planned | Planned |
| Детальный профиль навыков и компетенций (`S22\|resultsSkills`) | `53:45927` | Student | `DiagnosticSkillsProfileScreen` (`SkillProfileBars`, Sprint 2) | Planned | Planned | Planned | Planned |
| Методология и пояснение шкал диагностики (`S26\|diagnosticMethodology`) | `53:46542` | Student | `DiagnosticMethodologyScreen` (`RouteStack`, Sprint 2) | Planned | Planned | Planned | Planned |

### 2.3 Профпробы, уроки, проверка заданий и сертификаты (Sprint 3)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Каталог профпроб с поиском и фильтрами (`S23\|trialsCatalog`) | `53:46048` | Student | `TrialsCatalogScreen` (`TrialsTab` root, `FlashList`, Sprint 3) | Planned | Planned | Planned | Planned |
| Детальная карточка профпробы (`S24\|trialDetail`) | `53:46244` | Student | `TrialDetailScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Структура и модули урока профпробы (`S25\|lessonOutline`) | `53:46425` | Student | `LessonOutlineScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Теоретический урок (`S27\|lessonTheory`) | `53:48738` | Student | `LessonTheoryScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Видео-урок с конспектом (`S28\|lessonVideo`) | `53:48860` | Student | `LessonVideoScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Интерактивный чек-лист урока (`S29\|lessonChecklist`) | `53:48987` | Student | `LessonChecklistScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Автопроверяемый тестовый вопрос (`S30\|autoQuestion`) | `53:49100` | Student | `AutoQuizRunnerScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Результат автопроверяемого теста (`S31\|autoResult`) | `53:49214` | Student | `AutoQuizResultScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Задание с ИИ-проверкой и ожидание (`S32\|aiTask` + `S33\|aiPending`) | `53:49309`, `53:49410` | Student | `AiAssignmentScreen` (ввод решения + статус `AI_PENDING`, Sprint 3) | Planned | Planned | Planned | Planned |
| Результат ИИ-проверки по рубрике (`S34\|aiResult`) | `53:49510` | Student | `AiAssignmentResultScreen` (`ScoreRubricRow`, Sprint 3) | Planned | Planned | Planned | Planned |
| Апелляция на результат ИИ-проверки (`S35\|aiAppeal`) | `53:49617` | Student | `AiAssignmentAppealScreen` (`TrialsStack`, RHF + Zod, Sprint 3) | Planned | Planned | Planned | Planned |
| Отправка задания на ручную проверку и ожидание (`S36\|manualSubmit` + `S37\|manualPending`) | `53:49724`, `53:49835` | Student | `ManualAssignmentSubmitScreen` (`FileUpload` + `MANUAL_PENDING`, Sprint 3) | Planned | Planned | Planned | Planned |
| Обратная связь преподавателя (`S38\|manualFeedback`: принято / доработка) | `53:49928` | Student | `ManualAssignmentFeedbackScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Чат с преподавателем по заданию (`S39\|manualChat`) | `53:50026` | Student | `AssignmentReviewerChatScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Повторная отправка доработанного решения (`S40\|manualResubmit`) | `53:50142` | Student | `ManualAssignmentResubmitScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |
| Сертификат о прохождении профпробы (`S41\|certificate`) | `53:50254` | Student | `TrialCertificateScreen` (`TrialsStack`, Sprint 3) | Planned | Planned | Planned | Planned |

### 2.4 Каталог специальностей, калькулятор, поступление, карьера и ИИ «Нави» (Sprint 4)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Каталог специальностей СПО/ВО (`SE\|specialtyCatalog`) | `53:18548` | Student | `SpecialtyCatalogScreen` (`CatalogTab` root, `FlashList`, Sprint 4) | Planned | Planned | Planned | Planned |
| Детальная карточка специальности (`SE\|specialtyDetail`) | `53:18694` | Student | `SpecialtyDetailScreen` (`CatalogStack`, Sprint 4) | Planned | Planned | Planned | Planned |
| Сравнение направлений до 3 штук (`SE\|specialtyCompare`) | `53:18827` | Student | `SpecialtyCompareScreen` (`CatalogStack`, Sprint 4) | Planned | Planned | Planned | Planned |
| Сравнение учебных курсов и профпроб (`SE\|courseCompare`) | `53:24901` | Student | `CourseCompareScreen` (`CatalogStack`, Sprint 4) | Planned | Planned | Planned | Planned |
| Калькулятор поступления: 3 расчётные зоны (`SE\|calculatorHigh`, `Borderline`, `Below`) | `53:18992`, `53:19117`, `53:19242` | Student | `AdmissionCalculatorScreen` (расчёт `@career-nav/domain`, Sprint 4) | Planned | Planned | Planned | Planned |
| Подтверждение поступления: подача, проверка, подтверждено (`SE\|enrollmentRequest`, `Pending`, `Confirmed`) | `53:20121`, `53:23670`, `53:23810` | Student | `EnrollmentStatusFlowScreen` (`CatalogStack` state machine, Sprint 4) | Planned | Planned | Planned | Planned |
| Карьерная аналитика и обзор рынка профессий (`SE\|careerMarket`) | `53:19487` | Student | `CareerMarketScreen` (`CareerStack`, Sprint 4) | Planned | Planned | Planned | Planned |
| Каталог вакансий и практик с гейтом поступления (`SE\|vacancyLocked` + `SE\|vacancyCatalog`) | `53:19648`, `53:19781` | Student | `VacanciesScreen` (гейт по статусу поступления + каталог, Sprint 4) | Planned | Planned | Planned | Planned |
| Сохранённые (избранные) вакансии (`SE\|savedVacancies`) | `53:19962` | Student | `SavedVacanciesScreen` (`CareerStack`, Sprint 4) | Planned | Planned | Planned | Planned |
| Диалог с ИИ-навигатором «Нави» (`SE\|aiChat` + `SE\|aiGenerating` + `SE\|aiAnswer`) | `53:23948`, `53:24101`, `53:24245` | Student | `NaviChatScreen` (`NaviTab` root, генерация + карточка плана, Sprint 4) | Planned | Planned | Planned | Planned |
| История диалогов с ИИ-навигатором (`SE\|aiHistory`) | `53:24404` | Student | `NaviHistoryScreen` (`NaviStack`, Sprint 4) | Planned | Planned | Planned | Planned |

### 2.5 Профиль студента, код родителя, безопасность, согласия и уведомления (Sprint 5)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Обзор профиля студента (`SE\|profileOverview`) | `53:24569` | Student | `StudentProfileOverviewScreen` (`ProfileStack`, Sprint 5) | Planned | Planned | Planned | Planned |
| Личные данные и образование (`SE\|profilePersonal`) | `53:24740` | Student | `StudentPersonalDataScreen` (`ProfileStack`, RHF + Zod, Sprint 5) | Planned | Planned | Planned | Planned |
| Интересы и навыки (`SE\|profileInterests`) | `53:25053` | Student | `StudentInterestsScreen` (`ProfileStack`, Sprint 5) | Planned | Planned | Planned | Planned |
| Портфолио сертификатов и достижений (`SE\|profileCertificates`) | `53:25220` | Student | `StudentCertificatesScreen` (`ProfileStack`, Sprint 5) | Planned | Planned | Planned | Planned |
| Код привязки родительского аккаунта (`SE\|parentLinkCode`) | `53:25381` | Student | `ParentLinkCodeScreen` (генерация TTL-кода + границы видимости, Sprint 5) | Planned | Planned | Planned | Planned |
| Настройки безопасности и темы (`SE\|securitySettings`) | `53:27624` | Student | `SecurityAndThemeSettingsScreen` (`ProfileStack`, Sprint 5) | Planned | Planned | Planned | Planned |
| Управление данными и юридическими согласиями (`SE\|legalConsents`) | `53:27792` | Student | `StudentLegalConsentsScreen` (`ProfileStack`, Sprint 5) | Planned | Planned | Planned | Planned |
| Центр уведомлений студента (`SE\|notificationCenter` + `NotificationCenter` / `Item`) | `53:28142`, `53:13588`, `53:13551` | Student | `NotificationCenterScreen` (`NotificationsStack`, Sprint 5) | Planned | Planned | Planned | Planned |
| Настройка каналов уведомлений (`SE\|notificationChannels`) | `53:28312` | Student | `NotificationChannelsScreen` (`NotificationsStack`, Sprint 5) | Planned | Planned | Planned | Planned |

---

## 3. Parent — Родитель (`07 — Parent Desktop & Mobile`, Sprint 5)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Обзор прогресса ребёнка (`P01_Dashboard`) | `53:4528` | Parent | `ParentDashboardScreen` (`ParentOverviewTab` root, Sprint 5) | Planned | Planned | Planned | Planned |
| Детальный отчёт о траектории ребёнка (`P02_ChildReport`) | `53:4773` | Parent | `ParentChildReportScreen` (`ParentOverviewStack`, Sprint 5) | Planned | Planned | Planned | Planned |
| Рекомендованные и проходимые профпробы ребёнка + шторка фильтров (`P03_Trials`) | `53:5008`, `53:37114` | Parent | `ParentTrialsScreen` + `FilterBottomSheet` (`ParentTrialsTab`, Sprint 5) | Planned | Planned | Planned | Planned |
| Реестр родительских согласий (`P04_Consents`) | `53:5259` | Parent | `ParentConsentsScreen` (`ParentConsentsTab` root, Sprint 5) | Planned | Planned | Planned | Planned |
| Подписание согласия родителем (`P05_SignConsent`) | `53:5471` | Parent | `ParentSignConsentScreen` (`ParentConsentsStack`, Sprint 5) | Planned | Planned | Planned | Planned |
| Отзыв согласия родителем (`P06_WithdrawConsent`) | `53:5665` | Parent | `ParentWithdrawConsentScreen` (`ParentConsentsStack`, Sprint 5) | Planned | Planned | Planned | Planned |
| Уведомления родителя (`P07_Notifications`) | `53:5897` | Parent | `ParentNotificationsScreen` (`ParentNotificationsTab`, Sprint 5) | Planned | Planned | Planned | Planned |
| Привязка ребёнка по коду доступа (`P08_AddChild`) | `53:6122` | Parent | `ParentAddChildScreen` (`ParentOverviewStack`, RHF + Zod, Sprint 5) | Planned | Planned | Planned | Planned |

---

## 4. Organization — Учебная организация, 5 подролей (`09 — Organization Mobile`, Sprint 6)

### 4.1 Подроль `ORG_ADMIN` (Администратор организации)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Заявка на подключение организации (`O01_Registration`) | `53:30448` | Organization (`ORG_ADMIN`) | `OrgRegistrationScreen` (реквизиты, ИНН, документ, Sprint 6) | Planned | Planned | Planned | Planned |
| Ожидание верификации организации (`O02_PendingVerification`) | `53:30573` | Organization (`ORG_ADMIN`) | `OrgPendingVerificationScreen` (Sprint 6) | Planned | Planned | Planned | Planned |
| Главный дашборд организации (`O03_OrgDashboard`) | `53:30700` | Organization (`ORG_ADMIN`) | `OrgAdminDashboardScreen` (`OrgOverviewTab`, Sprint 6) | Planned | Planned | Planned | Planned |
| Список сотрудников + шторка фильтров (`O04_StaffList`) | `53:30952`, `53:31186` | Organization (`ORG_ADMIN`) | `OrgStaffListScreen` + `FilterBottomSheet` (`OrgStaffTab`, Sprint 6) | Planned | Planned | Planned | Planned |
| Редактирование подролей сотрудника (`O05_StaffRoleEditor`) | `53:31258` | Organization (`ORG_ADMIN`) | `OrgStaffRoleEditorScreen` (`OrgStaffStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Генерация инвайт-ссылок для сотрудников (`O06_InviteLink`) | `53:31361` | Organization (`ORG_ADMIN`) | `OrgInviteLinksScreen` (`OrgLinksTab`, Sprint 6) | Planned | Planned | Planned | Planned |
| Профиль и настройки организации (`O07_OrgSettings`) | `53:31469` | Organization (`ORG_ADMIN`) | `OrgSettingsScreen` (`OrgProfileTab`, Sprint 6) | Planned | Planned | Planned | Planned |

### 4.2 Подроль `METHODIST` (Методист образовательных программ)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Список курсов и профпроб + шторка фильтров (`O08_CourseList`) | `53:31592`, `53:31824` | Organization (`METHODIST`) | `MethodistCourseListScreen` + `FilterBottomSheet` (Sprint 6) | Planned | Planned | Planned | Planned |
| Конструктор структуры курса (`O09_CourseBuilder`) | `53:31896` | Organization (`METHODIST`) | `CourseBuilderScreen` (`MethodistCoursesStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Редактор урока (`O10_LessonEditor`) | `53:32089` | Organization (`METHODIST`) | `LessonEditorScreen` (`MethodistCoursesStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Редактор практического задания (`O11_AssignmentEditor`) | `53:32216` | Organization (`METHODIST`) | `AssignmentEditorScreen` (`MethodistCoursesStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Редактор критериев ИИ-рубрики (`O12_AIRubricEditor`) | `53:32352` | Organization (`METHODIST`) | `AiRubricEditorScreen` (`MethodistCoursesStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Редактор автопроверяемого теста (`O13_AutoTestEditor`) | `53:32619` | Organization (`METHODIST`) | `AutoTestEditorScreen` (`MethodistCoursesStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Чек-лист готовности и публикация курса (`O14_CoursePublish`) | `53:32764` | Organization (`METHODIST`) | `CoursePublishScreen` (`MethodistPublishTab`, Sprint 6) | Planned | Planned | Planned | Planned |
| Привязка курсов к специальностям + шторка фильтров (`O15_SpecialtiesBinding`) | `53:32886`, `53:33108` | Organization (`METHODIST`) | `SpecialtiesBindingScreen` + `FilterBottomSheet` (Sprint 6) | Planned | Planned | Planned | Planned |

### 4.3 Подроль `TEACHER_REVIEWER` (Преподаватель-проверяющий)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Очередь работ на ручную проверку + шторка фильтров (`O16_ReviewQueue`) | `53:33175`, `53:33428` | Organization (`TEACHER_REVIEWER`) | `ReviewerQueueScreen` + `FilterBottomSheet` (`QueueTab`, Sprint 6) | Planned | Planned | Planned | Planned |
| Проверка работы студента по рубрике (`O17_ReviewWork`) | `53:33504` | Organization (`TEACHER_REVIEWER`) | `ReviewSubmissionScreen` (`ScoreRubricRow`, Sprint 6) | Planned | Planned | Planned | Planned |
| Обратная связь по принятой работе (`O18_AcceptedFeedback`) | `53:33776` | Organization (`TEACHER_REVIEWER`) | `ReviewAcceptFeedbackScreen` (`QueueStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Возврат работы на доработку (`O19_ReturnForRevision`) | `53:33874` | Organization (`TEACHER_REVIEWER`) | `ReviewReturnRevisionScreen` (`QueueStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Сообщения и переписка по проверкам (`O20_Messages`) | `53:33976` | Organization (`TEACHER_REVIEWER`) | `ReviewerMessagesScreen` (`MessagesTab`, Sprint 6) | Planned | Planned | Planned | Planned |

### 4.4 Подроль `CURATOR` (Куратор учебных групп)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Дашборд учебных групп куратора (`O21_GroupsDashboard`) | `53:34078` | Organization (`CURATOR`) | `CuratorGroupsDashboardScreen` (`GroupsTab`, Sprint 6) | Planned | Planned | Planned | Planned |
| Детальный экран группы и успеваемости + шторка фильтров (`O22_GroupDetail`) | `53:34339`, `53:34574` | Organization (`CURATOR`) | `CuratorGroupDetailScreen` + `FilterBottomSheet` (Sprint 6) | Planned | Planned | Planned | Planned |
| Детальная карточка прогресса студента (`O23_StudentDetail`) | `53:34646` | Organization (`CURATOR`) | `CuratorStudentDetailScreen` (`GroupsStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Управление инвайт-кодами группы (`O24_GroupInviteCodes`) | `53:34767` | Organization (`CURATOR`) | `CuratorGroupInvitesScreen` (`InvitesTab`, Sprint 6) | Planned | Planned | Planned | Planned |

### 4.5 Подроль `ADMISSIONS_CAREER` (Специалист приёмной комиссии и карьеры)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Дашборд приёмной кампании и карьерных метрик (`O25_AdmissionsDashboard`) | `53:35025` | Organization (`ADMISSIONS_CAREER`) | `AdmissionsDashboardScreen` (`AdmissionsOverviewTab`, Sprint 6) | Planned | Planned | Planned | Planned |
| Реестр заявок на поступление + шторка фильтров (`O26_EnrollmentRegistry`) | `53:35273`, `53:35511` | Organization (`ADMISSIONS_CAREER`) | `EnrollmentRegistryScreen` + `FilterBottomSheet` (`RegistryTab`, Sprint 6) | Planned | Planned | Planned | Planned |
| Проверка и решение по заявке абитуриента (`O27_EnrollmentReview`) | `53:35587` | Organization (`ADMISSIONS_CAREER`) | `EnrollmentReviewScreen` (`RegistryStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Подтверждённое поступление абитуриента (`O28_EnrollmentConfirmed`) | `53:35718` | Organization (`ADMISSIONS_CAREER`) | `EnrollmentConfirmedOrgScreen` (`RegistryStack`, Sprint 6) | Planned | Planned | Planned | Planned |
| Справочник проходных баллов + шторка фильтров (`O29_CutoffScores`) | `53:35809`, `53:36050` | Organization (`ADMISSIONS_CAREER`) | `CutoffScoresListScreen` + `FilterBottomSheet` (`ScoresTab`, Sprint 6) | Planned | Planned | Planned | Planned |
| Редактирование проходных баллов (`O30_EditCutoffScores`) | `53:36122` | Organization (`ADMISSIONS_CAREER`) | `EditCutoffScoresScreen` (`ScoresStack`, RHF + Zod, Sprint 6) | Planned | Planned | Planned | Planned |

---

## 5. Platform Admin — Оператор Платформы (`11 — Platform Admin Mobile`, Sprint 7)

| Экран | Figma Node | Роль | Реализация | Light | Dark | Tests | Status |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Вход оператора платформы с обязательным 2FA (`OperatorLogin`) | `53:7437` | Platform Admin | `OperatorLoginScreen` (2FA + 30-мин сессия, Sprint 7) | Planned | Planned | Planned | Planned |
| Главный дашборд оператора платформы (`PlatformDashboard`) | `53:7551` | Platform Admin | `AdminDashboardScreen` (`AdminOverviewTab`, Sprint 7) | Planned | Planned | Planned | Planned |
| Системная аналитика платформы (`SystemAnalytics`) | `53:9899` | Platform Admin | `SystemAnalyticsScreen` (`AdminOverviewStack`, Sprint 7) | Planned | Planned | Planned | Planned |
| Список организаций платформы (`OrganizationList`) | `53:7761` | Platform Admin | `AdminOrganizationListScreen` (`AdminOrgsTab`, Sprint 7) | Planned | Planned | Planned | Planned |
| Детальная карточка организации (`OrganizationDetail`) | `53:7953` | Platform Admin | `AdminOrganizationDetailScreen` (`AdminOrgsStack`, Sprint 7) | Planned | Planned | Planned | Planned |
| Одобрение или отклонение заявки организации (`ApproveOrganization`) | `53:8110` | Platform Admin | `AdminApproveOrganizationScreen` (`AdminOrgsStack` + аудит, Sprint 7) | Planned | Planned | Planned | Planned |
| Банк вопросов диагностики (`DiagnosticBank`) | `53:8222` | Platform Admin | `AdminDiagnosticBankScreen` (`AdminContentTab`, Sprint 7) | Planned | Planned | Planned | Planned |
| Редактор вопроса диагностики (`QuestionEditor`) | `53:8427` | Platform Admin | `AdminQuestionEditorScreen` (`AdminContentStack`, Sprint 7) | Planned | Planned | Planned | Planned |
| Импорт и экспорт справочников и данных (`ImportExport`) | `53:8684` | Platform Admin | `AdminImportExportScreen` (`AdminContentStack`, Sprint 7) | Planned | Planned | Planned | Planned |
| Реестр юридических документов (`LegalDocuments`) | `53:8860` | Platform Admin | `AdminLegalDocumentsScreen` (`AdminContentStack`, Sprint 7) | Planned | Planned | Planned | Planned |
| Редактор новой версии юридического документа (`LegalVersionEditor`) | `53:9014` | Platform Admin | `AdminLegalVersionEditorScreen` (`AdminContentStack`, Sprint 7) | Planned | Planned | Planned | Planned |
| Реестр пользовательских и родительских согласий (`ConsentRegistry`) | `53:9151` | Platform Admin | `AdminConsentRegistryScreen` (`AdminContentStack`, Sprint 7) | Planned | Planned | Planned | Planned |
| Мониторинг AI-сервисов «Нави» (`AIMonitor`) | `53:9341` | Platform Admin | `AdminAiMonitorScreen` (`AdminAiTab`, Sprint 7) | Planned | Planned | Planned | Planned |
| Детали конкретного AI-запроса (`AIRequestDetail`) | `53:9545` | Platform Admin | `AdminAiRequestDetailScreen` (`AdminAiStack`, Sprint 7) | Planned | Planned | Planned | Planned |
| Журнал аудита действий операторов (`AuditLog`) | `53:9702` | Platform Admin | `AdminAuditLogScreen` (`AdminAuditTab`, `FlashList`, Sprint 7) | Planned | Planned | Planned | Planned |

---

## 6. Узлы из инвентаря 173 макетов вне нативных маршрутов `apps/mobile` (для 100% трассируемости)

Следующие **29 узлов** из `FIGMA_SCREEN_INVENTORY.md` проанализированы и относятся к Web/Desktop-контуру или справочным холстам дизайн-системы (не требуют создания дублирующих нативных маршрутов в `apps/mobile`):
- **Web / PWA (1 узел):** `53:28496` (`SE|pwaInstallGuide`) — инструкция установки PWA из мобильного браузера (целевой контур: `apps/web`).
- **Desktop-пары состояний из Group E (8 узлов):** `53:16762`, `53:16882`, `53:16996`, `53:17106`, `53:17220`, `53:17334`, `53:17442`, `53:17576` — покрыты в Mobile своими мобильными парами и компонентом `StatePanel` (`53:12799`).
- **Справочные холсты дизайн-системы и матриц состояний (20 узлов):** `46:73` и `53:43410` (`03 — Design System`), плюс 18 досок `State coverage / *` (`53:39540`, `53:39755`, `53:39970`, `53:40185`, `53:40400`, `53:40615`, `53:40830`, `53:41045`, `53:41260`, `53:41475`, `53:41690`, `53:41905`, `53:42120`, `53:42335`, `53:42550`, `53:42765`, `53:42980`, `53:43195`) — специфицированы в [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) и проверяются в тестах всех соответствующих экранов.
