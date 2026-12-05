# Документация по иконкам, SVG-графике и визуальным ассетам — Career Navigator 2.0

Документ составлен на основе полного сканирования всех исходных файлов репозитория (`apps/*`, `packages/*`, конфигураций и `apps/mobile/assets/*`) на ветке `develop`.

---

## 1. Обзор и статистика

| Категория | Технология / Источник | Объём в кодовой базе |
| --- | --- | --- |
| **Системные и UI-иконки** | `lucide-react-native` | **93 уникальные иконки** в **64 файлах** `apps/mobile/src` |
| **Кастомная векторная графика и диаграммы** | `react-native-svg` | **6 файлов** (5 брендовых SVG-иллюстраций, 3 компонента визуализации, SVG-подложки баннеров и S-кривой карты) |
| **Растровые ассеты и логотип** | `apps/mobile/assets/*` | **8 файлов** (4 иконки/логотипа приложения и 4 фото для Hero-баннеров) |
| **Серверная часть (`apps/api`) и общие пакеты (`packages/*`)** | — | Не содержат UI-иконок (только MIME-типы загружаемых файлов и бизнес-логика) |

### Соглашения по размерам и обводке (`strokeWidth`)
- **Нижняя панель вкладок (`LiquidGlassTabBar` / `tabBarOptions.ts`):** `size={20}`, `strokeWidth={1.75}` для активной вкладки и `1.5` для неактивной.
- **Кнопки и карточки (`Button`, `IconButton`, `ListItem`):** обычно `size={16}`–`18`, `strokeWidth={1.5}`–`1.6`.
- **Мини-бейджи, мета-строки и поля формы:** `size={14}`–`16`, `strokeWidth={1.5}`–`1.8` (`Check` в `WelcomeScreen` — `size={9}`; `Star` на активном узле карты — `size={10}`).
- **Пустые/ошибочные состояния (`StatePanel`):** `size={22}`, `strokeWidth={1.6}`.
- **Плитки быстрых действий (`QuickActionGrid`):** `strokeWidth={1.75}` с акцентными цветами категорий (`cobalt`, `emerald`, `indigo`, `amber`, `raspberry`).
- **Навигация «Назад» (`AppHeader`) и узлы карты (`CareerRoadmapScreen`):** `size={22}`–`24`, `strokeWidth={2}`–`2.7`.

---

## 2. Растровые ассеты, логотип и кастомная SVG-графика

### 2.1. Статические файлы в `apps/mobile/assets/`

| Файл | Назначение и сценарий использования | Где подключён |
| --- | --- | --- |
| `apps/mobile/assets/icon.png` | Основная иконка приложения (iOS/Expo) | `apps/mobile/app.json` (`expo.icon`) |
| `apps/mobile/assets/adaptive-icon.png` | Адаптивная иконка Android (`foregroundImage`, фон `#FFFFFF`) | `apps/mobile/app.json` (`expo.android.adaptiveIcon`) |
| `apps/mobile/assets/splash-icon.png` | Графика экрана загрузки (Splash, `resizeMode: "contain"`, фон `#FFFFFF`) | `apps/mobile/app.json` (`expo.splash.image`) |
| `apps/mobile/assets/logo.png` | Логотип «Карьерный навигатор ГУАП» для UI-компонента `BrandLogo` (`plain` и `badge`) | `apps/mobile/src/components/ui/BrandLogo.tsx` → экраны `AppHeader`, `AuthScaffold`, `SplashScreen`, `WelcomeScreen`, `LoginScreen`, `OnboardingScreen`, `StudentDashboardScreen` (шапка + story-карточка «Нави»), `AiAssistantScreen` (шапка + бейдж ответа), `MoreScreen` (строка «Нави») |
| `apps/mobile/assets/images/hero-campus.jpg` | Фото кампуса ГУАП (Hero-баннеры приветствия и дашборда студента; пресет `asset://guap-campus`) | `HeroBanner.tsx` (`HERO_IMAGES.campus`) → `WelcomeScreen`, `StudentDashboardScreen`, `LessonScreen`, `OrgCoursesScreen` |
| `apps/mobile/assets/images/hero-college.jpg` | Фото колледжа СПО ГУАП (специальности, обзор организации и администратора; пресет `asset://guap-college`) | `HeroBanner.tsx` (`HERO_IMAGES.college`) → `SpecialtiesListScreen`, `OrgDashboardScreen`, `AdminOverviewScreen`, `LessonScreen`, `OrgCoursesScreen` |
| `apps/mobile/assets/images/hero-trials.jpg` | Фото лаборатории / профпроб (каталоги курсов и онлайн-профпроб; пресет `asset://guap-trials`) | `HeroBanner.tsx` (`HERO_IMAGES.trials`) → `TrialsListScreen`, `CoursesCatalogScreen`, `LessonScreen`, `OrgCoursesScreen` |
| `apps/mobile/assets/images/hero-diagnostics.jpg` | Фото для хаба диагностики и родительского обзора; пресет `asset://guap-diagnostics` | `HeroBanner.tsx` (`HERO_IMAGES.diagnostics`) → `DiagnosticsHubScreen`, `ParentDashboardScreen`, `LessonScreen`, `OrgCoursesScreen` |

### 2.2. Кастомная SVG-графика (`react-native-svg`)

| Компонент / Файл | Описание и сценарий | Статус использования |
| --- | --- | --- |
| `WelcomeHeroArt` (`BrandArtwork.tsx`) | 3D-компас ГУАП с орбитальным кольцом и звёздными бликами | Экспортируется из `components/ui/index.ts`; на текущих экранах заменён фото-баннерами `HERO_IMAGES` + `BrandLogo` |
| `TrajectoryArt` (`BrandArtwork.tsx`) | Аэрокосмический шаттл на траектории к целевому маяку | Экспортируется из `components/ui/index.ts` (резервная иллюстрация для баннеров) |
| `DiagnosticsArt` (`BrandArtwork.tsx`) | Призма компетенций с тремя кольцами навыков | Экспортируется из `components/ui/index.ts` (резервная иллюстрация для диагностики) |
| `TrialsArt` (`BrandArtwork.tsx`) | Инженерный планшет, чип и изометрический куб | Экспортируется из `components/ui/index.ts` (резервная иллюстрация для профпроб) |
| `NaviAvatarArt` (`BrandArtwork.tsx`) | Медальон с компасной звездой ассистента «Нави» | Экспортируется из `components/ui/index.ts` (в `AiAssistantScreen` сейчас используется `BrandLogo`) |
| `HeroBanner` (`HeroBanner.tsx`) | SVG-градиентные подложки (`LinearGradient`, `RadialGradient`, `Circle`) и затемняющий scrim поверх `HERO_IMAGES` | Все главные Hero-баннеры |
| `ProgressRing` (`ProgressRing.tsx`) | Кольцевой индикатор прогресса (две SVG-окружности `Circle`) | Экраны прогресса, диагностики и дашбордов |
| `BarChart` (`BarChart.tsx`) | Горизонтальная и вертикальная столбчатая SVG-диаграмма (`Rect`, `Line`, `Text`) | Экраны аналитики приёма, карьеры и организации |
| `RadarChart` (`RadarChart.tsx`) | Лепестковая диаграмма компетенций (`Polygon`, `Line`, `Circle`, `Text`) | `SkillsProfileScreen`, `DiagnosticResultsScreen` |
| S-кривая карты (`CareerRoadmapScreen.tsx`) | Векторный фон траектории и S-образный путь этапов (`Defs`, `LinearGradient`, `Rect`, `Path`) | Карьерная карта ученика (`CareerRoadmapScreen`) |

---

## 3. Каталог иконок `lucide-react-native` по сценариям

### 3.1. Навигация и Tab Bars

| Роль / Навигатор | Вкладка / Элемент | Иконка | Файл |
| --- | --- | --- | --- |
| **Общий заголовок (`AppHeader`)** | Кнопка «Назад» | `ChevronLeft` | `components/ui/AppHeader.tsx` |
| **Ученик (`StudentNavigator`)** | «Главная» (`StudentRoadmapTab`) | `Home` | `navigation/StudentNavigator.tsx` |
| **Ученик (`StudentNavigator`)** | «Обучение» (`StudentTrialsTab`) | `BookOpen` | `navigation/StudentNavigator.tsx` |
| **Ученик (`StudentNavigator`)** | «Карьера» (`StudentCatalogTab`) | `Briefcase` | `navigation/StudentNavigator.tsx` |
| **Ученик (`StudentNavigator`)** | «Нави» (`StudentAssistantTab`) | `Compass` | `navigation/StudentNavigator.tsx` |
| **Ученик (`StudentNavigator`)** | «Сервисы» (`StudentMoreTab`) | `LayoutGrid` | `navigation/StudentNavigator.tsx` |
| **Родитель (`ParentNavigator`)** | «Обзор» (`ParentHomeTab`) | `Home` | `navigation/ParentNavigator.tsx` |
| **Родитель (`ParentNavigator`)** | «Прогресс» (`ParentProgressTab`) | `TrendingUp` | `navigation/ParentNavigator.tsx` |
| **Родитель (`ParentNavigator`)** | «Согласия» (`ParentConsentsTab`) | `ShieldCheck` | `navigation/ParentNavigator.tsx` |
| **Родитель (`ParentNavigator`)** | «Ещё» (`ParentMoreTab`) | `LayoutGrid` | `navigation/ParentNavigator.tsx` |
| **Организация (`OrgNavigator`)** | «Обзор» (`OrgDashboardTab`) | `LayoutDashboard` | `navigation/OrgNavigator.tsx` |
| **Организация (`OrgNavigator`)** | «Аналитика» (`OrgAnalyticsTab`) | `BarChart3` | `navigation/OrgNavigator.tsx` |
| **Организация (`OrgNavigator`)** | «Профиль» (`OrgMoreTab`) | `Settings` | `navigation/OrgNavigator.tsx` |
| **Организация — Workspace по подроли** | Проверка работ (`TEACHER_REVIEWER` / `ORG_ADMIN`) | `ClipboardCheck` | `navigation/OrgNavigator.tsx` |
| **Организация — Workspace по подроли** | Курсы и профпробы (`METHODIST`) | `BookOpen` | `navigation/OrgNavigator.tsx` |
| **Организация — Workspace по подроли** | Школьные группы (`CURATOR`) | `Users` | `navigation/OrgNavigator.tsx` |
| **Организация — Workspace по подроли** | Поступление (`ADMISSIONS_CAREER`) | `GraduationCap` | `navigation/OrgNavigator.tsx` |
| **Организация — Workspace по подроли** | Сотрудники (fallback) | `UserCog` | `navigation/OrgNavigator.tsx` |
| **Администратор (`AdminNavigator`)** | «Обзор» (`AdminOverviewTab`) | `Shield` | `navigation/AdminNavigator.tsx` |
| **Администратор (`AdminNavigator`)** | «Организ.» (`AdminOrgsTab`) | `Building2` | `navigation/AdminNavigator.tsx` |
| **Администратор (`AdminNavigator`)** | «Контент» (`AdminContentTab`) | `FileCheck2` | `navigation/AdminNavigator.tsx` |
| **Администратор (`AdminNavigator`)** | «AI» (`AdminAiTab`) | `Compass` | `navigation/AdminNavigator.tsx` |
| **Администратор (`AdminNavigator`)** | «Аудит» (`AdminAuditTab`) | `ScrollText` | `navigation/AdminNavigator.tsx` |

### 3.2. Базовые UI-компоненты и системные состояния

| Компонент | Сценарий | Иконка | Файл |
| --- | --- | --- | --- |
| `Avatar` | Заглушка при отсутствии или ошибке загрузки аватара | `User` | `components/ui/Avatar.tsx` |
| `BottomSheet` | Кнопка закрытия шторки | `X` | `components/ui/BottomSheet.tsx` |
| `Checkbox` | Отмеченное состояние чекбокса | `Check` | `components/ui/Checkbox.tsx` |
| `Input` | Переключатель видимости пароля (скрыть / показать) | `Eye`, `EyeOff` | `components/ui/Input.tsx` |
| `ListItem` | Стрелка перехода справа (`showChevron`) | `ChevronRight` | `components/ui/ListItem.tsx` |
| `SearchInput` | Иконка поиска слева и кнопка очистки текста | `Search`, `X` | `components/ui/SearchInput.tsx` |
| `Select` | Стрелка раскрытия списка и галочка выбранного пункта | `ChevronDown`, `Check` | `components/ui/Select.tsx` |
| `StatePanel` (`empty`) | Пустой список / нет данных | `Inbox` | `components/ui/StatePanel.tsx` |
| `StatePanel` (`error`) | Критическая или сетевая ошибка | `AlertCircle` | `components/ui/StatePanel.tsx` |
| `StatePanel` (`offline`) | Отсутствие интернет-соединения | `WifiOff` | `components/ui/StatePanel.tsx` |
| `StatePanel` (`forbidden`) | Доступ ограничен (RBAC / нет прав) | `Lock` | `components/ui/StatePanel.tsx` |
| `StatePanel` (`success`) | Успешное завершение действия | `CheckCircle2` | `components/ui/StatePanel.tsx` |
| `StatePanel` (`warning`) | Предупреждение | `AlertTriangle` | `components/ui/StatePanel.tsx` |
| `Toast` | Уведомления (`success`, `warning`, `error`, `info`) и кнопка закрытия | `CheckCircle2`, `AlertTriangle`, `AlertCircle`, `Info`, `X` | `components/ui/Toast.tsx` |

### 3.3. Авторизация, онбординг и выбор роли (`features/auth/*`)

| Экран | Сценарий | Иконка |
| --- | --- | --- |
| `WelcomeScreen` | Демо-плитки выбора роли: Ученик, Родитель, Организация, Оператор | `GraduationCap`, `Users`, `Building2`, `ShieldCheck` |
| `WelcomeScreen` | Мини-чекбокс «✓» выполненного шага в превью траектории | `Check` |
| `OnboardingScreen` | 3 слайда онбординга: траектория поступления, целевые профпробы, калькулятор шансов | `Route`, `Target`, `Calculator` |
| `RegisterRoleScreen` | Карточки выбора роли при регистрации: Абитуриент/студент, Родитель, Организация | `GraduationCap`, `Users`, `Building2` |
| `ProfileSetupScreen` | Плашка подсказки при первичной настройке профиля | `Compass` |
| `ForgotPasswordScreen` | Подтверждение отправки письма и кнопка повторной отправки | `MailCheck`, `RefreshCw` |

### 3.4. Кабинет ученика и абитуриента (`features/student/*`)

| Экран | Сценарий | Иконка |
| --- | --- | --- |
| `StudentDashboardScreen` | Кнопки в шапке: переключение темы (день/ночь) и колокольчик уведомлений | `Sun`, `Moon`, `Bell` |
| `StudentDashboardScreen` | Кнопки на Hero-баннере: «Калькулятор» и «Карьерная карта» | `Calculator`, `Map` |
| `StudentDashboardScreen` | QuickActionGrid (4 быстрых действия): Диагностика, Онлайн-профпробы, Карьерная карта, Специальности | `Compass`, `Cpu`, `Map`, `GraduationCap` |
| `StudentDashboardScreen` | Горизонтальные Story-карточки: Подбор по интересам, Профиль навыков, Достижения (плюс `BrandLogo` для Нави) | `SlidersHorizontal`, `Layers`, `Award` |
| `CareerRoadmapScreen` | Шапка геймификации: серия дней (streak), очки XP, итоговый прогресс/кубок | `Flame`, `Zap`, `Trophy` |
| `CareerRoadmapScreen` | Статусы узлов на S-кривой: пройден, заблокирован, индикатор активного шага | `Check`, `Lock`, `Star` |
| `CareerRoadmapScreen` | Иконки этапов маршрута (`getStageIcon` / `STAGE_ICONS`): Диагностика, Профпробы/Курсы, Калькулятор, Специальности/Подбор, Достижения, Поступление | `Compass`, `Cpu`, `Calculator`, `BookOpen`, `Award`, `GraduationCap` |
| `CareerRoadmapScreen` | Финальный пьедестал завершения всей траектории | `Trophy` |
| `AchievementsScreen` | Типы достижений: Сертификат, Бейдж маршрута, Веха диагностики | `FileCheck2`, `BadgeCheck`, `Award` |
| `NotificationsScreen` | Категории уведомлений: Обучение, Поступление, Согласия родителей, Системные/прочее | `BookOpen`, `GraduationCap`, `Users`, `Info` |
| `ProfileScreen` | Редактирование профиля; блок кода привязки родителя (`GUAP26`), копирование, перегенерация; смена демо-роли | `Pencil`, `KeyRound`, `Copy`, `RefreshCw`, `Repeat` |
| `SettingsScreen` | Переключатель темы (`system` / `light` / `dark`), блок доступности/крупного шрифта, кнопки выхода | `Monitor`, `Sun`, `Moon`, `Eye`, `LogOut` |
| `MoreScreen` | Меню сервисов: Маршрут, Диагностика, Профпробы, Навыки, Специальности, Калькулятор, Подбор, Аналитика приёма, Карьерная аналитика, Профиль, Достижения, Уведомления, Настройки и кнопка «Выйти» | `Map`, `Compass`, `Cpu`, `Layers`, `GraduationCap`, `Calculator`, `SlidersHorizontal`, `TrendingUp`, `BarChart3`, `UserCircle`, `Award`, `Bell`, `Settings`, `LogOut` |

### 3.5. Диагностика и навыки (`features/diagnostics/*`)

| Экран | Сценарий | Иконка |
| --- | --- | --- |
| `DiagnosticsHubScreen` | Метаданные теста (число вопросов, время, блоки компетенций) и переход к профилю навыков/пользователя | `ClipboardList`, `Clock`, `Layers`, `UserRound` |
| `DiagnosticRunnerScreen` | Индикация готовности к завершению теста, навигация «Назад» / «Далее» | `CheckCircle2`, `Compass`, `ChevronLeft`, `ChevronRight` |
| `DiagnosticResultsScreen` | Итоговые метрики профиля (образовательный трек, направление) и кнопка «Пройти заново» | `GraduationCap`, `Compass`, `RefreshCw` |
| `SkillsProfileScreen` | Рекомендованные профпробы и практикумы для прокачки навыка | `BookOpen` |

### 3.6. Обучение и онлайн-профпробы (`features/education/*`)

| Экран | Сценарий | Иконка |
| --- | --- | --- |
| `CoursesCatalogScreen` | Мета-полоса карточки курса: уроки, длительность, наличие сертификата | `BookOpen`, `Clock`, `Award` |
| `CourseDetailScreen` | Мета-полоса курса и иконки типов уроков (завершён / теория / видео / чеклист / задание) | `Clock`, `BookOpen`, `Award`, `CheckCircle2`, `Video`, `ListChecks`, `FileCheck2` |
| `LessonScreen` | Длительность, воспроизведение видео и внешняя ссылка, вложения (ссылка/фото/файл), ключевые выводы, кнопка задания и отметка выполнения | `Clock`, `PlayCircle`, `ExternalLink`, `Link2`, `Image` *(алиас `ImageIcon`)*, `FileText`, `Check`, `FileCheck2`, `CheckCircle2` |
| `AssignmentScreen` | Плашка «Работа отправлена», поле ссылки на решение, кнопка отправки | `CheckCircle2`, `Link2`, `Send` |
| `TrialsListScreen` | Участники, длительность, уроки, статус завершения и сертификат в карточках профпроб | `Users`, `Clock`, `BookOpen`, `CheckCircle2`, `Award` |
| `TrialDetailScreen` | Онлайн-формат, расписание/длительность, сложность/блоки, баннер сертификата при завершении, завершённые уроки | `MonitorPlay`, `CalendarClock`, `Layers`, `Award`, `CheckCircle2` |

### 3.7. Карьера, поступление и специальности (`features/career/*`)

| Экран | Сценарий | Иконка |
| --- | --- | --- |
| `SpecialtiesListScreen` | Кнопки на Hero-баннере («Калькулятор», «Динамика баллов»), пустое состояние фильтров, метка «В избранном» | `Calculator`, `TrendingUp`, `Compass`, `Bookmark` |
| `SpecialtyDetailScreen` | Избранное, институт/факультет, расчёт шансов, динамика баллов, условия приёма, карьерные перспективы, уровень образования | `Bookmark`, `Building2`, `Calculator`, `TrendingUp`, `BookOpen`, `Briefcase`, `GraduationCap` |
| `SpecialtyMatchingScreen` | Сброс весов интересов и переход в калькулятор аттестата | `RotateCcw`, `Calculator` |
| `AdmissionCalculatorScreen` | Степпер балла аттестата (`-`/`+`), список рекомендаций, сохранение расчёта, переход к динамике 2023–2026 | `Minus`, `Plus`, `CheckCircle2`, `BookmarkCheck`, `TrendingUp` |
| `AdmissionAnalyticsScreen` | Кнопка уточнения расчёта в калькуляторе | `Calculator` |
| `CareerAnalyticsScreen` | Переход к витрине стажировок ГУАП | `Briefcase` |
| `VacanciesListScreen` | Пустое состояние, избранное, локация, статус отклика / кнопка откликнуться | `Briefcase`, `Bookmark`, `MapPin`, `CheckCircle2`, `Send` |
| `VacancyDetailScreen` | Избранное, компания, локация, формат/график, наставничество/требования, отклик, буллиты обязанностей и условий, целевая специальность | `Bookmark`, `Building2`, `MapPin`, `Clock`, `UserCheck`, `CheckCircle2`, `Send`, `GraduationCap` |

### 3.8. ИИ-ассистент «Нави» (`features/assistant/AiAssistantScreen.tsx`)

| Сценарий | Иконка |
| --- | --- |
| Очистка диалога в шапке экрана | `Trash2` |
| Пустое состояние диалога (приглашение начать чат) | `MessageSquare` |
| Кнопка перехода к шагу структурированного плана Нави | `ArrowRight` |
| Быстрые маршрутные чипы над полем ввода: «Калькулятор», «Профпробы», «Подбор СПО» | `Calculator`, `Cpu`, `SlidersHorizontal` |
| Отправка сообщения ассистенту | `Send` |

### 3.9. Кабинет родителя (`features/parent/*`)

| Экран / Модуль | Сценарий | Иконка |
| --- | --- | --- |
| `ParentDashboardScreen` | Уведомления в шапке и пустое состояние привязки ребёнка | `Bell`, `UserPlus` |
| `ParentDashboardScreen` | QuickActionGrid: Прогресс, Отчёты, Согласия, Уведомления | `TrendingUp`, `FileText`, `ShieldCheck`, `Bell` |
| `ParentDashboardScreen` | Кнопка «Сводный отчёт» на карточке ребёнка | `FileText` |
| `ParentProgressScreen` | Переход к отчёту и статусы этапов траектории ребёнка (выполнен / в процессе / закрыт) | `FileText`, `CheckCircle2`, `Clock`, `Lock` |
| `ParentReportsScreen` | Поделиться отчётом, подтверждение/статус, блок согласий родителя | `Share2`, `CheckCircle2`, `ShieldCheck` |
| `ParentConsentsScreen` | Привязка ребёнка по коду, сводная карточка согласий, просмотр текста документа | `UserPlus`, `ShieldCheck`, `FileText` |
| `ParentMoreScreen` | Разделы меню: Отчёты, Профили детей, Согласия, Уведомления, Настройки; смена роли; выход | `FileText`, `Users`, `ShieldCheck`, `Bell`, `Settings`, `Repeat`, `LogOut` |
| `parent/support.tsx` | Кнопка привязки ребёнка, поле ввода кода доступа (`GUAP26`), баннер офлайн-режима | `UserPlus`, `KeyRound`, `WifiOff` |

### 3.10. Кабинет организации (`features/organization/*`)

| Экран | Сценарий | Иконка |
| --- | --- | --- |
| `OrgDashboardScreen` | Кнопка настроек в шапке; плитки QuickActionGrid и список приоритетных действий по правам (`staff`, `courses`, `reviews`, `groups`, `admissions`) | `Settings`, `UserCog`, `BookOpen`, `ClipboardCheck`, `Users`, `GraduationCap` |
| `OrgCoursesScreen` | Баннер «только чтение», создание и редактирование профпробы, мета-данные курса и урока | `Eye`, `Plus`, `BookOpen`, `Clock`, `Pencil` |
| `OrgCoursesScreen` (конструктор уроков/заданий) | Порядок уроков (вверх/вниз), сворачивание редактора, удаление урока/задания/критерия/фото/материала, загрузка фото из галереи, прикрепление видео/ссылок/документов | `ArrowUp`, `ArrowDown`, `ChevronUp`, `Trash2`, `Upload`, `Video`, `Image` *(алиас `ImageIcon`)*, `Link2`, `FileText`, `Paperclip`, `X` |
| `OrgReviewsScreen` | Краткий просмотр работы, оценка по рубрике, комментарий преподавателя | `FileText`, `ClipboardCheck`, `MessageSquare` |
| `OrgReviewDetailScreen` | Вложения студента, возврат на доработку, зачёт работы | `Paperclip`, `RotateCcw`, `CheckCircle2` |
| `OrgGroupsStudentsScreen` | Сводка по группе, обновление кода приглашения группы, пройденные курсы, активность, сохранение заметки куратора | `Users`, `RefreshCw`, `BookOpen`, `Activity`, `UserCheck` |
| `OrgAdmissionsScreen` | Экспорт сводки набора, отклонение/подтверждение заявки на поступление, редактирование квот | `Download`, `X`, `Check`, `SlidersHorizontal` |
| `OrgAnalyticsScreen` | Индикатор тренда интереса по специальностям СПО и карточки профпроб | `TrendingUp`, `BookOpen` |
| `OrgStaffScreen` | Блок прав/контроля, генерация ссылки-приглашения, настройка подролей сотрудника | `Shield`, `Link2`, `UserCog` |

### 3.11. Кабинет администратора (`features/admin/*`)

| Экран | Сценарий | Иконка |
| --- | --- | --- |
| `AdminOverviewScreen` | Настройки в шапке и списке, бейдж 2FA, таймер и продление сессии оператора | `Settings`, `ShieldCheck`, `Clock`, `RefreshCw` |
| `AdminOverviewScreen` | QuickActionGrid и быстрые разделы: Организации, Контент, AI Монитор, Аудит | `Building2`, `FileCheck2`, `Activity`, `ScrollText` |
| `AdminOrgsUsersScreen` | Карточка организации, предупреждение о блокировке/проблеме, одобрение и отзыв/отклонение | `Building2`, `ShieldAlert`, `Check`, `X` |
| `AdminContentDiagnosticsScreen` | Сводка вопросов диагностики, сводка правовых документов, выпуск новой версии документа | `Sliders`, `FileCheck2`, `Plus` |
| `AdminAiMonitorScreen` | Отметка инцидента/флага ИИ как разобранного | `CheckCircle2` |
| `AdminAuditLogScreen` | Запись в журнале аудита безопасности | `ScrollText` |

---

## 4. Полный алфавитный индекс иконок `lucide-react-native`

Ниже приведены все **93 уникальные иконки** из `lucide-react-native`, импортированные в проекте.

| # | Иконка | Основные сценарии | Файлы использования |
| --- | --- | --- | --- |
| 1 | `Activity` | Метрика активности ученика, карточка/раздел AI-монитора | `AdminOverviewScreen.tsx`, `OrgGroupsStudentsScreen.tsx` |
| 2 | `AlertCircle` | Ошибка в `StatePanel` (`error`) и `Toast` (`error`) | `StatePanel.tsx`, `Toast.tsx` |
| 3 | `AlertTriangle` | Предупреждение в `StatePanel` (`warning`) и `Toast` (`warning`) | `StatePanel.tsx`, `Toast.tsx` |
| 4 | `ArrowDown` | Перемещение урока вниз в конструкторе профпроб | `OrgCoursesScreen.tsx` |
| 5 | `ArrowRight` | Переход к действию по шагу плана от ИИ-ассистента «Нави» | `AiAssistantScreen.tsx` |
| 6 | `ArrowUp` | Перемещение урока вверх в конструкторе профпроб | `OrgCoursesScreen.tsx` |
| 7 | `Award` | Награды, достижения, сертификаты курсов/профпроб, этап маршрута | `AchievementsScreen.tsx`, `CareerRoadmapScreen.tsx`, `CourseDetailScreen.tsx`, `CoursesCatalogScreen.tsx`, `MoreScreen.tsx`, `StudentDashboardScreen.tsx`, `TrialDetailScreen.tsx`, `TrialsListScreen.tsx` |
| 8 | `BadgeCheck` | Бейджи карьерного маршрута (`ROADMAP_BADGE`) | `AchievementsScreen.tsx` |
| 9 | `BarChart3` | Вкладка аналитики организации и пункт «Карьерная аналитика» | `MoreScreen.tsx`, `OrgNavigator.tsx` |
| 10 | `Bell` | Кнопка, плитка и раздел уведомлений (ученик и родитель) | `MoreScreen.tsx`, `ParentDashboardScreen.tsx`, `ParentMoreScreen.tsx`, `StudentDashboardScreen.tsx` |
| 11 | `Bookmark` | Избранные специальности и вакансии/стажировки | `SpecialtiesListScreen.tsx`, `SpecialtyDetailScreen.tsx`, `VacanciesListScreen.tsx`, `VacancyDetailScreen.tsx` |
| 12 | `BookmarkCheck` | Сохранение расчёта баллов поступления | `AdmissionCalculatorScreen.tsx` |
| 13 | `BookOpen` | Обучение, уроки теории, каталоги курсов и профпроб, условия приёма | `CareerRoadmapScreen.tsx`, `CourseDetailScreen.tsx`, `CoursesCatalogScreen.tsx`, `NotificationsScreen.tsx`, `OrgAnalyticsScreen.tsx`, `OrgCoursesScreen.tsx`, `OrgDashboardScreen.tsx`, `OrgGroupsStudentsScreen.tsx`, `OrgNavigator.tsx`, `SkillsProfileScreen.tsx`, `SpecialtyDetailScreen.tsx`, `StudentNavigator.tsx`, `TrialsListScreen.tsx` |
| 14 | `Briefcase` | Вкладка «Карьера», стажировки, вакансии, карьерные перспективы | `CareerAnalyticsScreen.tsx`, `SpecialtyDetailScreen.tsx`, `StudentNavigator.tsx`, `VacanciesListScreen.tsx` |
| 15 | `Building2` | Организации, институты/факультеты ГУАП, компании в вакансиях | `AdminNavigator.tsx`, `AdminOrgsUsersScreen.tsx`, `AdminOverviewScreen.tsx`, `RegisterRoleScreen.tsx`, `SpecialtyDetailScreen.tsx`, `VacancyDetailScreen.tsx`, `WelcomeScreen.tsx` |
| 16 | `Calculator` | Калькулятор среднего балла аттестата и шансов поступления | `AdmissionAnalyticsScreen.tsx`, `AiAssistantScreen.tsx`, `CareerRoadmapScreen.tsx`, `MoreScreen.tsx`, `OnboardingScreen.tsx`, `SpecialtiesListScreen.tsx`, `SpecialtyDetailScreen.tsx`, `SpecialtyMatchingScreen.tsx`, `StudentDashboardScreen.tsx` |
| 17 | `CalendarClock` | Расписание и временные рамки профпробы | `TrialDetailScreen.tsx` |
| 18 | `Check` | Выбранный пункт, чекбокс, подтверждение/одобрение заявки/организации, ключевые выводы | `AdminOrgsUsersScreen.tsx`, `CareerRoadmapScreen.tsx`, `Checkbox.tsx`, `LessonScreen.tsx`, `OrgAdmissionsScreen.tsx`, `Select.tsx`, `WelcomeScreen.tsx` |
| 19 | `CheckCircle2` | Статус «Выполнено»/«Успех» в уведомлениях, уроках, работах, тестах и откликах | `AdminAiMonitorScreen.tsx`, `AdmissionCalculatorScreen.tsx`, `AssignmentScreen.tsx`, `CourseDetailScreen.tsx`, `DiagnosticRunnerScreen.tsx`, `LessonScreen.tsx`, `OrgReviewDetailScreen.tsx`, `ParentProgressScreen.tsx`, `ParentReportsScreen.tsx`, `StatePanel.tsx`, `Toast.tsx`, `TrialDetailScreen.tsx`, `TrialsListScreen.tsx`, `VacanciesListScreen.tsx`, `VacancyDetailScreen.tsx` |
| 20 | `ChevronDown` | Раскрытие выпадающего списка `Select` | `Select.tsx` |
| 21 | `ChevronLeft` | Кнопка «Назад» в `AppHeader` и шаг назад в тесте | `AppHeader.tsx`, `DiagnosticRunnerScreen.tsx` |
| 22 | `ChevronRight` | Стрелка перехода в `ListItem` и шаг вперёд в тесте | `DiagnosticRunnerScreen.tsx`, `ListItem.tsx` |
| 23 | `ChevronUp` | Сворачивание раскрытого редактора урока | `OrgCoursesScreen.tsx` |
| 24 | `ClipboardCheck` | Проверка практических работ и очередь ревью организации | `OrgDashboardScreen.tsx`, `OrgNavigator.tsx`, `OrgReviewsScreen.tsx` |
| 25 | `ClipboardList` | Количество вопросов в диагностическом тесте | `DiagnosticsHubScreen.tsx` |
| 26 | `Clock` | Длительность, таймер сессии оператора, статус этапа `ACTIVE`, график | `AdminOverviewScreen.tsx`, `CourseDetailScreen.tsx`, `CoursesCatalogScreen.tsx`, `DiagnosticsHubScreen.tsx`, `LessonScreen.tsx`, `OrgCoursesScreen.tsx`, `ParentProgressScreen.tsx`, `TrialsListScreen.tsx`, `VacancyDetailScreen.tsx` |
| 27 | `Compass` | Диагностика, навигация/Нави, вкладка ИИ, сброс фильтров | `AdminNavigator.tsx`, `CareerRoadmapScreen.tsx`, `DiagnosticResultsScreen.tsx`, `DiagnosticRunnerScreen.tsx`, `MoreScreen.tsx`, `ProfileSetupScreen.tsx`, `SpecialtiesListScreen.tsx`, `StudentDashboardScreen.tsx`, `StudentNavigator.tsx` |
| 28 | `Copy` | Копирование кода привязки родителя | `ProfileScreen.tsx` |
| 29 | `Cpu` | Профпробы, технологические и практические кейсы кафедр | `AiAssistantScreen.tsx`, `CareerRoadmapScreen.tsx`, `MoreScreen.tsx`, `StudentDashboardScreen.tsx` |
| 30 | `Download` | Экспорт сводки приёмной кампании | `OrgAdmissionsScreen.tsx` |
| 31 | `ExternalLink` | Открытие внешней ссылки или материала урока | `LessonScreen.tsx` |
| 32 | `Eye` | Показ пароля, режим «только чтение» у организации, настройки доступности | `Input.tsx`, `OrgCoursesScreen.tsx`, `SettingsScreen.tsx` |
| 33 | `EyeOff` | Скрытие пароля в `Input` | `Input.tsx` |
| 34 | `FileCheck2` | Контент/правовые документы, сертификаты, задания урока | `AdminContentDiagnosticsScreen.tsx`, `AdminNavigator.tsx`, `AdminOverviewScreen.tsx`, `AchievementsScreen.tsx`, `CourseDetailScreen.tsx`, `LessonScreen.tsx` |
| 35 | `FileText` | Документы, вложения, сводные отчёты, тексты согласий, краткий просмотр работы | `LessonScreen.tsx`, `OrgCoursesScreen.tsx`, `OrgReviewsScreen.tsx`, `ParentConsentsScreen.tsx`, `ParentDashboardScreen.tsx`, `ParentMoreScreen.tsx`, `ParentProgressScreen.tsx` |
| 36 | `Flame` | Серия дней активности (streak) на карьерной карте | `CareerRoadmapScreen.tsx` |
| 37 | `GraduationCap` | Образование, специальности ГУАП, поступление, роль ученика | `CareerRoadmapScreen.tsx`, `DiagnosticResultsScreen.tsx`, `MoreScreen.tsx`, `NotificationsScreen.tsx`, `OrgDashboardScreen.tsx`, `OrgNavigator.tsx`, `RegisterRoleScreen.tsx`, `SpecialtyDetailScreen.tsx`, `StudentDashboardScreen.tsx`, `VacancyDetailScreen.tsx`, `WelcomeScreen.tsx` |
| 38 | `Home` | Главная вкладка ученика и родителя | `ParentNavigator.tsx`, `StudentNavigator.tsx` |
| 39 | `Image` | Вложения-изображения в уроке и редакторе (импортируется как `ImageIcon`) | `LessonScreen.tsx`, `OrgCoursesScreen.tsx` |
| 40 | `Inbox` | Пустое состояние в `StatePanel` (`empty`) | `StatePanel.tsx` |
| 41 | `Info` | Информационный `Toast` и системные уведомления | `NotificationsScreen.tsx`, `Toast.tsx` |
| 42 | `KeyRound` | Код привязки родитель-ребёнок (`GUAP26`) | `ProfileScreen.tsx`, `support.tsx` |
| 43 | `Layers` | Профиль навыков, блоки/компетенции, сложность профпробы | `DiagnosticsHubScreen.tsx`, `MoreScreen.tsx`, `StudentDashboardScreen.tsx`, `TrialDetailScreen.tsx` |
| 44 | `LayoutDashboard` | Вкладка «Обзор» кабинета организации | `OrgNavigator.tsx` |
| 45 | `LayoutGrid` | Вкладка «Сервисы» / «Ещё» в нижней навигации | `ParentNavigator.tsx`, `StudentNavigator.tsx` |
| 46 | `Link2` | Ссылки во вложениях, ссылка на решение задания, ссылка-инвайт сотрудника | `AssignmentScreen.tsx`, `LessonScreen.tsx`, `OrgCoursesScreen.tsx`, `OrgStaffScreen.tsx` |
| 47 | `ListChecks` | Урок типа `CHECKLIST` | `CourseDetailScreen.tsx` |
| 48 | `Lock` | Доступ ограничен (`StatePanel`) и заблокированный шаг маршрута | `CareerRoadmapScreen.tsx`, `ParentProgressScreen.tsx`, `StatePanel.tsx` |
| 49 | `LogOut` | Выход из аккаунта | `MoreScreen.tsx`, `ParentMoreScreen.tsx`, `SettingsScreen.tsx` |
| 50 | `MailCheck` | Подтверждение отправки письма восстановления пароля | `ForgotPasswordScreen.tsx` |
| 51 | `Map` | Карьерный маршрут ГУАП | `MoreScreen.tsx`, `StudentDashboardScreen.tsx` |
| 52 | `MapPin` | Город / адрес / локация в вакансиях и стажировках | `VacanciesListScreen.tsx`, `VacancyDetailScreen.tsx` |
| 53 | `MessageSquare` | Пустой чат Нави и комментарий преподавателя к работе | `AiAssistantScreen.tsx`, `OrgReviewsScreen.tsx` |
| 54 | `Minus` | Уменьшение балла в степпере калькулятора аттестата | `AdmissionCalculatorScreen.tsx` |
| 55 | `Monitor` | Выбор системной темы оформления (`system`) | `SettingsScreen.tsx` |
| 56 | `MonitorPlay` | Онлайн-формат проведения профпробы | `TrialDetailScreen.tsx` |
| 57 | `Moon` | Тёмная тема оформления (`dark` и быстрый тумблер в шапке) | `SettingsScreen.tsx`, `StudentDashboardScreen.tsx` |
| 58 | `Paperclip` | Прикрепление и список файлов/материалов урока и студенческих работ | `OrgCoursesScreen.tsx`, `OrgReviewDetailScreen.tsx` |
| 59 | `Pencil` | Редактирование профиля и профпроб/уроков | `OrgCoursesScreen.tsx`, `ProfileScreen.tsx` |
| 60 | `PlayCircle` | Воспроизведение видеоматериала в уроке | `LessonScreen.tsx` |
| 61 | `Plus` | Добавление уроков, заданий, материалов, выпуск документа, увеличение балла | `AdminContentDiagnosticsScreen.tsx`, `AdmissionCalculatorScreen.tsx`, `OrgCoursesScreen.tsx` |
| 62 | `RefreshCw` | Продление сессии, повторная отправка письма, пересдача теста, перегенерация кода | `AdminOverviewScreen.tsx`, `DiagnosticResultsScreen.tsx`, `ForgotPasswordScreen.tsx`, `OrgGroupsStudentsScreen.tsx`, `ProfileScreen.tsx` |
| 63 | `Repeat` | Переключение демо-роли и подролей | `ParentMoreScreen.tsx`, `ProfileScreen.tsx` |
| 64 | `RotateCcw` | Сброс весов подбора и возврат работы на доработку | `OrgReviewDetailScreen.tsx`, `SpecialtyMatchingScreen.tsx` |
| 65 | `Route` | Слайд онбординга о карьерной траектории | `OnboardingScreen.tsx` |
| 66 | `ScrollText` | Журнал аудита платформы | `AdminAuditLogScreen.tsx`, `AdminNavigator.tsx`, `AdminOverviewScreen.tsx` |
| 67 | `Search` | Иконка поиска в `SearchInput` | `SearchInput.tsx` |
| 68 | `Send` | Отправка сообщения Нави, решения задания и отклика на вакансию | `AiAssistantScreen.tsx`, `AssignmentScreen.tsx`, `VacanciesListScreen.tsx`, `VacancyDetailScreen.tsx` |
| 69 | `Settings` | Настройки аккаунта, темы и вкладка настроек организации | `AdminOverviewScreen.tsx`, `MoreScreen.tsx`, `OrgDashboardScreen.tsx`, `OrgNavigator.tsx`, `ParentMoreScreen.tsx` |
| 70 | `Share2` | Экспорт / отправка сводного отчёта родителя | `ParentReportsScreen.tsx` |
| 71 | `Shield` | Вкладка обзора оператора и блок ролевой политики персонала | `AdminNavigator.tsx`, `OrgStaffScreen.tsx` |
| 72 | `ShieldAlert` | Предупреждение о проблемном статусе организации | `AdminOrgsUsersScreen.tsx` |
| 73 | `ShieldCheck` | 2FA оператора, согласия родителей, роль администратора на старте | `AdminOverviewScreen.tsx`, `ParentConsentsScreen.tsx`, `ParentDashboardScreen.tsx`, `ParentMoreScreen.tsx`, `ParentNavigator.tsx`, `ParentReportsScreen.tsx`, `WelcomeScreen.tsx` |
| 74 | `Sliders` | Сводка вопросов диагностики в админ-панели | `AdminContentDiagnosticsScreen.tsx` |
| 75 | `SlidersHorizontal` | Подбор специальностей по интересам и редактирование квот набора | `AiAssistantScreen.tsx`, `MoreScreen.tsx`, `OrgAdmissionsScreen.tsx`, `StudentDashboardScreen.tsx` |
| 76 | `Star` | Метка активного шага на карьерной карте | `CareerRoadmapScreen.tsx` |
| 77 | `Sun` | Светлая тема оформления (`light` и быстрый тумблер в шапке) | `SettingsScreen.tsx`, `StudentDashboardScreen.tsx` |
| 78 | `Target` | Слайд онбординга о целевых профпробах и сертификатах | `OnboardingScreen.tsx` |
| 79 | `Trash2` | Очистка чата Нави, удаление уроков, заданий и критериев рубрики | `AiAssistantScreen.tsx`, `OrgCoursesScreen.tsx` |
| 80 | `TrendingUp` | Прогресс ребёнка, аналитика приёма, динамика баллов аттестата | `AdmissionCalculatorScreen.tsx`, `MoreScreen.tsx`, `OrgAnalyticsScreen.tsx`, `ParentDashboardScreen.tsx`, `ParentNavigator.tsx`, `SpecialtiesListScreen.tsx`, `SpecialtyDetailScreen.tsx` |
| 81 | `Trophy` | Общий прогресс и финальный пьедестал маршрута | `CareerRoadmapScreen.tsx` |
| 82 | `Upload` | Загрузка фотографии урока из галереи устройства | `OrgCoursesScreen.tsx` |
| 83 | `User` | Заглушка аватара пользователя | `Avatar.tsx` |
| 84 | `UserCheck` | Сохранение заметки куратора и требования к кандидату | `OrgGroupsStudentsScreen.tsx`, `VacancyDetailScreen.tsx` |
| 85 | `UserCircle` | Пункт «Профиль и код» в меню сервисов ученика | `MoreScreen.tsx` |
| 86 | `UserCog` | Управление сотрудниками и подролями организации | `OrgDashboardScreen.tsx`, `OrgNavigator.tsx`, `OrgStaffScreen.tsx` |
| 87 | `UserPlus` | Привязка ребёнка по коду доступа | `ParentConsentsScreen.tsx`, `ParentDashboardScreen.tsx`, `support.tsx` |
| 88 | `UserRound` | Переход к профилю навыков из хаба диагностики | `DiagnosticsHubScreen.tsx` |
| 89 | `Users` | Школьные группы, профили детей, уведомления о согласиях, роль родителя, участники профпроб | `NotificationsScreen.tsx`, `OrgDashboardScreen.tsx`, `OrgGroupsStudentsScreen.tsx`, `OrgNavigator.tsx`, `ParentMoreScreen.tsx`, `RegisterRoleScreen.tsx`, `TrialsListScreen.tsx`, `WelcomeScreen.tsx` |
| 90 | `Video` | Уроки типа `VIDEO` и видеоматериалы в конструкторе | `CourseDetailScreen.tsx`, `OrgCoursesScreen.tsx` |
| 91 | `WifiOff` | Офлайн-состояние в `StatePanel` и баннере родителя | `StatePanel.tsx`, `support.tsx` |
| 92 | `X` | Закрытие шторки/тоста, очистка поиска, удаление вложения/фото, отклонение заявки/организации | `AdminOrgsUsersScreen.tsx`, `BottomSheet.tsx`, `OrgAdmissionsScreen.tsx`, `OrgCoursesScreen.tsx`, `SearchInput.tsx`, `Toast.tsx` |
| 93 | `Zap` | Очки опыта (XP) на карьерной карте | `CareerRoadmapScreen.tsx` |

---

## 5. Наблюдения по консистентности

1. **Двойное назначение части иконок:**
   - `Compass` используется для **диагностики/подбора** и одновременно для вкладки **ИИ-навигатора «Нави»** (`StudentNavigator`, `AdminNavigator`).
   - `Sliders` (в `AdminContentDiagnosticsScreen`) и `SlidersHorizontal` (в подборе специальностей и редактировании квот) — похожие пиктограммы для фильтрации и настроек параметров.
   - `FileText` применяется как для **отчётов** родителя, так и для **текстовых вложений/документов** и **краткого просмотра работы**.
2. **Неиспользуемые SVG-иллюстрации:** в `BrandArtwork.tsx` определены и реэкспортируются 5 кастомных SVG-компонентов (`WelcomeHeroArt`, `TrajectoryArt`, `DiagnosticsArt`, `TrialsArt`, `NaviAvatarArt`), но в текущих экранах вместо них применяются растровые фото `HERO_IMAGES` и `BrandLogo`.
3. **Маппинг для веб-приложения (`apps/web`):** все **93 уникальные иконки** из `lucide-react-native` имеют прямое 1-в-1 соответствие по имени экспорта в пакете `lucide-react` (включая алиас `Image as ImageIcon` во избежание конфликта с DOM/RN `Image`). Для веб-версии сохраняются те же `strokeWidth` (`1.5`–`1.75`, `2` для навигации «Назад») и семантические цвета из `@career-nav/design-tokens` (`--cn-*`). Растровые ассеты `apps/mobile/assets/logo.png` и `apps/mobile/assets/images/hero-*.jpg` переиспользуются в `apps/web/public/images/` для `BrandLogo` и `HeroBanner`.
