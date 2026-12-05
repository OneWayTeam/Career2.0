# Дизайн-система `Navigator v02` — Career Navigator 2.0 (Карьерный навигатор ГУАП)

> **Статус:** Каноническая спецификация для `packages/design-tokens`, `apps/mobile` (React Native + Expo) и `apps/web` (Next.js / React).
> **Источники:** Figma `ohznKR2wwoJZMHWuNwy5tW` (`01 — Visual reset`, `03 — Design System` узлы `46:73` и `53:43410`, `12 — States & Overlays` узел `53:12799`), [FIGMA_DESIGN_AUDIT.md](./FIGMA_DESIGN_AUDIT.md), [ANTI_SLOP_RULES.md](./ANTI_SLOP_RULES.md).

---

## 1. Фирменная идентичность ГУАП и визуальный характер

**Career Navigator 2.0** строится на визуальной системе `Navigator v02` — энергичной, технологичной, академически точной среде аэрокосмического и инженерного университета **ГУАП** (Санкт-Петербург).

### 1.1 Ключевые столпы визуального языка
- **Фирменная триада ГУАП:**
  - **GUAP Blue (`#005AAA` Light / `#3B93F5` Dark)** — основной вектор действия, навигационный фокус, прогресс и инженерная надёжность.
  - **GUAP Raspberry (`#E72B70` Light / `#F0568C` Dark)** — энергичный малиновый акцент для смысловых маркеров контура, ключевых вех, бейджей внимания и статуса доработки (`#B81F58` / `#F0568C`).
  - **Deep Dark Navy (`#0A0E17`–`#1C2436` Dark / `#0D1220` Dark Assistant)** — глубокий холодный графитово-синий тон для иерархии тёмной темы и тёмной поверхности ИИ-навигатора «Нави».
- **Анти-серый и анти-слоп подход (Anti-Gray & Anti-Slop):**
  - Никакой «стерильной серой каши» и безликих карточек-близнецов: фон страницы имеет прохладный инженерный оттенок (`#F2F4F8` в Light, `#0A0E17` в Dark), блок текущей цели выделяется тоном `bg/goal` (`#EAF2FC` / `#111B2E`), а карточка ИИ-навигатора «Нави» использует `surfaceAssistant` (`#FFFFFF` в Light, `#0D1220` в Dark).
  - **Строгие запреты:** 0 градиентных заливок на обычных кнопках/карточках/тексте (градиентные подложки допускаются только в верифицированном компоненте `HeroBanner`), 0 неоновых свечений и размытых цветных пятен, 0 эмодзи в роли UI-иконок, 0 хардкодных hex-цветов за пределами `@career-nav/design-tokens`.

---

## 2. Семантические цветовые токены (Light & Dark Parity)

Все компоненты обязаны использовать **исключительно семантические токены** из объекта темы `useAppTheme()`. Прямое обращение к примитивам палитры в экранах запрещено. Все текстовые и интерактивные пары проверены на соответствие **WCAG 2.1 AA** (`>= 4.5:1` для основного текста, `>= 3.0:1` для крупного текста и границ интерактивных контролов).

> **Примечание о синхронизации:** Источником истины для кодовой базы является пакет `packages/design-tokens/src/*` (`lightColors`, `darkColors`, `typography`, `spacing`, `radii`, `shadows`, `touchTargets`, `motion`). Значения в таблицах ниже приведены в точном соответствии с текущими токенами `packages/design-tokens`.

### 2.1 Бренд, основные действия и фокус (`Brand`, `Primary`, `Secondary`, `Accent`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (`lightColors`) | Dark (`darkColors`) | Контраст / Назначение |
| --- | --- | --- | --- | --- |
| `brand/blue` | `brandBlue` | `#005AAA` | `#3B93F5` | Фирменный синий ГУАП, знак бренда, активные индикаторы |
| `brand/raspberry` | `brandRaspberry` | `#E72B70` | `#F0568C` | Фирменный малиновый акцент ГУАП, точечные смысловые метки |
| `action/primary` | `primary` | `#005AAA` | `#3B93F5` | Фон `Primary` кнопки, активный чекбокс/радио/переключатель (`>= 4.5:1` с `#FFFFFF` в Light) |
| `action/primary-hover` | `primaryHover` | `#004A8E` | `#5AA6F8` | Hover-состояние `Primary` (Web / курсор) |
| `action/primary-pressed` | `primaryPressed` | `#003B73` | `#2579D9` | Pressed-состояние `Primary` на нажатии |
| `action/primary-subtle` | `primarySubtle` | `#E8F1FC` | `rgba(59, 147, 245, 0.14)` | Мягкая подложка выбранного чипа, активного фильтра, выделенной строки |
| `action/secondary` | `secondary` | `#FFFFFF` | `#1C2436` | Фон `Secondary` кнопки и вторичных интерактивных плашек |
| `action/secondary-hover` | `secondaryHover` | `#F0F3F8` | `#222B40` | Hover-состояние `Secondary` контролов |
| `action/secondary-pressed` | `secondaryPressed` | `#E6EAF2` | `#263048` | Pressed-состояние `Secondary` контролов и строк списков |
| `action/accent` | `accent` | `#E72B70` | `#F0568C` | Акцентный маркер (счётчик непрочитанных уведомлений, важная веха) |
| `action/accent-subtle` | `accentSubtle` | `#FCEBF1` | `rgba(240, 86, 140, 0.14)` | Подложка акцентного тега или рубрики внимания |
| `action/disabled` | `actionDisabled` | `#E4E7EE` | `#1C2436` | Фон заблокированных кнопок, инпутов и переключателей |
| `focus/ring` | `focusRing` | `#005AAA` | `#5AA6F8` | Обводка клавиатурного и accessibility-фокуса (`2px`) |

### 2.2 Поверхности и фоны (`Background`, `Surface`, `Elevated`, `Subtle`, `Goal`, `Assistant`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (`lightColors`) | Dark (`darkColors`) | Назначение |
| --- | --- | --- | --- | --- |
| `bg/page` | `background` | `#F2F4F8` | `#0A0E17` | Базовый фон мобильного и веб-экрана |
| `bg/surface` | `surface` | `#FFFFFF` | `#131926` | Карточки контента, `AppHeader`, `BottomNav`, поля ввода |
| `bg/elevated` | `surfaceElevated` | `#FFFFFF` | `#1C2436` | Поднятые оверлеи: `Modal`, `BottomSheet`, `Dropdown`, `Toast`, меню «Сервисы» |
| `bg/subtle` | `surfaceSubtle` | `#ECEFF5` | `#182032` | Вторичные панели, `StatePanel` (`Loading`/`Skeleton`/`Disabled`/`Offline`), группировка |
| `bg/goal` | `surfaceGoal` | `#EAF2FC` | `#111B2E` | Блок текущей цели (`Current goal`), панель сравнения, операторский инфо-блок |
| `bg/assistant` | `surfaceAssistant` | `#FFFFFF` | `#0D1220` | Карточка ИИ-навигатора «Нави» (`Card variant="assistant"`, с бордером `border` в Dark) |
| `bg/scrim` | `scrim` | `rgba(15, 23, 42, 0.48)` | `rgba(4, 6, 10, 0.72)` | Затемнение фона под `Modal`, `Dialog` и `BottomSheet` |

### 2.3 Текст и иконки (`Text`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (`lightColors`) | Dark (`darkColors`) | Назначение |
| --- | --- | --- | --- | --- |
| `text/primary` | `textPrimary` | `#111827` | `#EEF1F6` | Заголовки, основной текст, значения полей (WCAG AAA на `surface`) |
| `text/secondary` | `textSecondary` | `#4B5565` | `#98A2B3` | Подписи, метаданные, неактивные табы, второстепенные иконки (`>= 4.5:1`) |
| `text/disabled` | `textDisabled` | `#768091` | `#667085` | Текст и иконки неактивных (`disabled`) контролов и заблокированных шагов |
| `text/inverse` | `textInverse` | `#FFFFFF` | `#FFFFFF` | Текст и иконки на `action/primary`, `status/error` и фото-баннерах `HeroBanner` |
| `text/inverse-muted` | `textInverseMuted` | `#CBD2DF` | `#B4BECA` | Вторичный текст на тёмных поверхностях |
| `text/link` | `textLink` | `#005AAA` | `#5AA6F8` | Инлайн-ссылки, действия «Сбросить», «Подробнее» (`>= 4.5:1`) |

### 2.4 Границы и разделители (`Border`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (`lightColors`) | Dark (`darkColors`) | Назначение |
| --- | --- | --- | --- | --- |
| `border/subtle` | `border` | `rgba(15, 23, 42, 0.08)` | `rgba(238, 242, 248, 0.08)` | Стандартные разделители `1px`, обводка карточек, инпутов и `Secondary` кнопок |
| `border/strong` | `borderStrong` | `rgba(15, 23, 42, 0.16)` | `rgba(238, 242, 248, 0.16)` | Контрастная рамка невыбранных `Checkbox`/`Radio` и активных таблиц |
| `border/focus` | `borderFocus` | `#005AAA` | `#5AA6F8` | Рамка активного поля ввода (`1.5px`–`2px`) |
| `border/error` | `borderError` | `#DC2626` | `#E5484D` | Рамка поля или рубрики с ошибкой валидации (`1.5px`–`2px`) |

### 2.5 Семантические статусы (`Success`, `Warning`, `Revision`, `Error`, `Info`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (`lightColors`) | Dark (`darkColors`) | Назначение |
| --- | --- | --- | --- | --- |
| `status/success` | `success` | `#15803D` | `#4CC38A` | Выполнено, принято, проходной балл «Выше ориентира» |
| `status/success-bg` | `successBg` | `#EBF7F0` | `rgba(76, 195, 138, 0.12)` | Подложка успешного `StatePanel`, принятого статуса и `Toast` |
| `status/warning` | `warning` | `#A16207` | `#EAB348` | Внимание, ожидание проверки, балл «На границе ориентира», истекающий код |
| `status/warning-bg` | `warningBg` | `#FEF5E3` | `rgba(234, 179, 72, 0.12)` | Подложка состояний `NoAccess`, `Confirmation` и предупреждающих баннеров |
| `status/revision` | `revision` | `#B81F58` | `#F0568C` | Статус «На доработку», метка операторского контура (`ПЛАТФОРМА`) |
| `status/revision-bg` | `revisionBg` | `#FCEBF1` | `rgba(240, 86, 140, 0.14)` | Подложка возврата задания на доработку (`O19`, `S38`) |
| `status/error` | `error` | `#DC2626` | `#E5484D` | Ошибка валидации, сбой сети, отклонённая заявка, балл «Ниже ориентира» |
| `status/error-bg` | `errorBg` | `#FDECEC` | `rgba(229, 72, 77, 0.13)` | Подложка `StatePanel` (`Error`, `ValidationError`) и деструктивных алертов |
| `status/info` | `info` | `#005AAA` | `#5AA6F8` | Информационный статус, активный шаг маршрута, проверка ИИ |
| `status/info-bg` | `infoBg` | `#EBF3FC` | `rgba(59, 147, 245, 0.14)` | Подложка информационных уведомлений и подсказок |

### 2.6 Палитра диаграмм и визуализации данных (`Chart Palette` & `Progress Colors`)

Диаграммы навыков (`S21`, `S22`), шкалы калькулятора (`SE|calculator*`), аналитики рынка (`SE|careerMarket`), отчёта родителя (`P02`) и системной аналитики (`SystemAnalytics`) используют строго фиксированную палитру без кислотных оттенков:

| Токен | TS-ключ | Light | Dark | Применение |
| --- | --- | --- | --- | --- |
| `chart/primary` | `chartPrimary` | `#005AAA` | `#3B93F5` | Основная серия данных (текущий профиль студента, целевой показатель) |
| `chart/secondary` | `chartSecondary` | `#7D96B5` | `#64748B` | Сравнительная серия (ориентир специальности, прошлый срез) |
| `chart/tertiary` | `chartTertiary` | `#334155` | `#94A3B8` | Третья серия в сравнении до 3 направлений (`SE|specialtyCompare`) |
| `chart/accent` | `chartAccent` | `#E72B70` | `#F0568C` | Точка фокуса, дефицит навыка или ключевой пик спроса |
| `chart/positive` | `chartPositive` | `#15803D` | `#4CC38A` | Зона «Выше ориентира» / подтверждённые поступления |
| `chart/caution` | `chartCaution` | `#B45309` | `#EAB348` | Зона «На границе ориентира» / пограничный SLA |
| `chart/track` | `chartTrack` | `#E2E7F0` | `rgba(238, 242, 248, 0.09)` | Незаполненный трек прогресс-баров, круговых шкал и полос `Skeleton` |
| `chart/grid` | `chartGrid` | `rgba(15, 23, 42, 0.07)` | `rgba(238, 242, 248, 0.07)` | Осевые линии и сетка графиков (`1px`, пунктир или сплошная) |
| `progress/active` | `progressActive` | `#005AAA` | `#3B93F5` | Заполнение активного `ProgressBar` / `ProgressRing` (`1–99%`) |
| `progress/complete` | `progressComplete` | `#15803D` | `#4CC38A` | Заполнение завершённого прогресса (`100%`) |
| `progress/locked` | `progressLocked` | `#98A2B3` | `#475467` | Индикатор заблокированного этапа |

### 2.6a Категориальная палитра Super-App (`Category Palette` — `QuickActionGrid`)

| Категория (`QuickActionTone`) | TS-ключ акцента | Light / Dark (Акцент) | TS-ключ фона | Light / Dark (Подложка) |
| --- | --- | --- | --- | --- |
| `cobalt` | `categoryCobalt` | `#005AAA` / `#4DA3FF` | `categoryCobaltBg` | `#E5F1FF` / `rgba(59, 147, 245, 0.18)` |
| `emerald` | `categoryEmerald` | `#0D8A55` / `#3DD68C` | `categoryEmeraldBg` | `#E2F7EE` / `rgba(61, 214, 140, 0.16)` |
| `indigo` | `categoryIndigo` | `#4F46E5` / `#818CF8` | `categoryIndigoBg` | `#ECEBFF` / `rgba(129, 140, 248, 0.18)` |
| `amber` | `categoryAmber` | `#D97706` / `#FBBF24` | `categoryAmberBg` | `#FEF3DC` / `rgba(251, 191, 36, 0.16)` |
| `raspberry` | `categoryRaspberry` | `#E72B70` / `#F46296` | `categoryRaspberryBg` | `#FDE7F0` / `rgba(244, 98, 150, 0.18)` |

### 2.6b Градиентные тона `HeroBanner` (`Hero Banner Gradients`)

| Тон (`HeroBannerTone`) | TS-ключи | Light (`Start → End`) | Dark (`Start → End`) | Назначение |
| --- | --- | --- | --- | --- |
| `cobalt` | `heroCobaltStart` / `heroCobaltEnd` | `#005AAA` → `#0A2E6E` | `#124899` → `#0A1D42` | Главный дашборд, кампус, специальности ГУАП |
| `emerald` | `heroEmeraldStart` / `heroEmeraldEnd` | `#0D7A4E` → `#074231` | `#0F5E42` → `#082921` | Диагностика, профиль навыков, родительский обзор |
| `indigo` | `heroIndigoStart` / `heroIndigoEnd` | `#3B3FA8` → `#1C205C` | `#2D3182` → `#13163D` | Онлайн-профпробы, учебные курсы, лаборатории |
| `navy` | `heroNavyStart` / `heroNavyEnd` | `#102347` → `#1E1038` | `#122042` → `#1C1030` | Организации, панель оператора, промо-баннеры |

### 2.7 Матрица интерактивных состояний (`Interactive States`)

| Состояние | Правило визуализации в Light | Правило визуализации в Dark |
| --- | --- | --- |
| **Normal (Default)** | Базовый токен поверхности и текста (`primary`, `surface`, `border`) | Базовый токен Dark (`#3B93F5`, `#131926`, `rgba(238, 242, 248, 0.08)`) |
| **Hover (Web / Pointer)** | Сдвиг яркости на 1 шаг темнее (`primaryHover` `#004A8E`, `secondaryHover` `#F0F3F8`) | Сдвиг яркости на 1 шаг светлее (`primaryHover` `#5AA6F8`, `secondaryHover` `#222B40`) |
| **Pressed (Mobile & Web)** | Токен `*Pressed` + лёгкий тактильный отклик (`opacity: 0.96` или `scale: 0.985` за `120ms`) | Токен `*Pressed` (`#2579D9` / `#263048`), мгновенный визуальный отклик |
| **Focused (Keyboard / A11y)** | Внешнее кольцо `2px solid focusRing` (`#005AAA`) со смещением `2px` или рамка поля `1.5–2px` | Внешнее кольцо `2px solid focusRing` (`#5AA6F8`) |
| **Selected** | Фон `primarySubtle` (`#E8F1FC`) + рамка `1.5px primary` (`#005AAA`) + иконка `Check` | Фон `primarySubtle` (`rgba(59, 147, 245, 0.14)`) + рамка `1.5px` `#3B93F5` + иконка `Check` |
| **Disabled** | Фон `actionDisabled` (`#E4E7EE`), текст `textDisabled` (`#768091`), `accessibilityState={{ disabled: true }}` | Фон `actionDisabled` (`#1C2436`), текст `textDisabled` (`#667085`) |
| **Error** | Рамка `borderError` (`#DC2626`), подложка при необходимости `errorBg` (`#FDECEC`), текстовое пояснение с иконкой | Рамка `borderError` (`#E5484D`), подложка `errorBg` (`rgba(229, 72, 77, 0.13)`) |

---

## 3. Архитектура темизации и переключение темы

- **Поддерживаемые режимы (`ThemePreference`):**
  1. `'system'` (**по умолчанию при первом запуске**) — реактивно следует системной настройке iOS / Android (`useColorScheme()`) или `prefers-color-scheme` в Web.
  2. `'light'` — принудительная светлая тема `Navigator v02 Light`.
  3. `'dark'` — принудительная тёмная тема `Navigator v02 Dark`.
- **Хранение и гидратация без мерцания:**
  - В `apps/mobile` выбранный режим сохраняется в `@react-native-async-storage/async-storage` по ключу `@career-nav/theme-mode` (`THEME_STORAGE_KEY`) через `ThemeProvider`; дополнительно отслеживается системный флаг `reduceMotion` (`AccessibilityInfo.isReduceMotionEnabled`).
  - В `apps/web` выбранный режим (`light | dark | system`) читается инлайн-скриптом в `<head>` до первой отрисовки и выставляет `data-theme` на `<html>` (см. Раздел 8).
  - В Mobile активная тема (`resolvedScheme: 'light' | 'dark'`) синхронно управляет `StatusBar`, `NavigationContainer` и системным фоном корневого окна.
- **Доступность переключателя в UI:** выбор темы (`Системная` / `Светлая` / `Тёмная`) доступен в профиле/настройках всех 4 ролей, а также в шапке/настройках веб-кабинетов.

---

## 4. Типографика (`Navigator v02`)

Шрифтовая пара объединяет геометрическую выразительность **Manrope** (заголовки, названия разделов, крупные числовые метрики) и безупречную экранную читаемость **Inter** (основной текст, формы, таблицы, подписи, кнопки).

- **Пакеты шрифтов:**
  - **Mobile (Expo):** `@expo-google-fonts/manrope` (`Manrope_500Medium`, `Manrope_600SemiBold`, `Manrope_700Bold`) и `@expo-google-fonts/inter` (`Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`).
  - **Web (Next.js):** `next/font/google` (`Manrope` `500/600/700`, `Inter` `400/500/600`, `subsets: ['cyrillic', 'latin']`, `display: 'swap'`).
- **Запреты:** веса `800`/`900` не используются; курсив для акцентов запрещён; `UPPERCASE` с широкой разрядкой не применяется в обычной навигации и заголовках (используется спокойный sentence case).

### 4.1 Шкала текстовых стилей (`packages/design-tokens/src/typography.ts`)

| Токен стиля | TS-ключ (`theme.typography.*`) | Семейство (`fontFamilies.*`) | Начертание | Размер / Интерлиньяж (px) | Трекинг (px) | Применение |
| --- | --- | --- | ---: | --- | ---: | --- |
| `Navigator v02 / Display` | `display` | `headingSemiBold` (Manrope) | `600` (SemiBold) | `38 / 44` | `-0.4` | Hero-заголовки в Web и промо-экранах |
| `Navigator v02 / Goal` | `goal` | `headingSemiBold` (Manrope) | `600` (SemiBold) | `30 / 36` | `-0.24` | Заголовок текущей карьерной цели (`tabular-nums`) |
| `Navigator v02 / Metric` | `metric` | `headingSemiBold` (Manrope) | `600` (SemiBold) | `28 / 32` | `-0.2` | Крупные показатели (баллы, `%` совпадения, прогресс, SLA, `tabular-nums`) |
| `Navigator v02 / Mobile title` | `mobileTitle` | `headingSemiBold` (Manrope) | `600` (SemiBold) | `28 / 34` | `-0.2` | Главный заголовок мобильного экрана (`H1`) |
| `Navigator v02 / Section` | `section` | `headingSemiBold` (Manrope) | `600` (SemiBold) | `22 / 28` | `-0.1` | Заголовок секции, модального окна или карточки формы (`H2`) |
| `Navigator v02 / Title` | `title` | `headingSemiBold` (Manrope) | `600` (SemiBold) | `18 / 24` | `-0.05` | Заголовок карточки курса, специальности, элемента списка (`H3`) |
| `Navigator v02 / Brand` | `brand` | `headingSemiBold` (Manrope) | `600` (SemiBold) | `17 / 22` | `0` | Заголовок экрана и бренд-текст в шапке |
| `Navigator v02 / Body` | `body` | `bodyRegular` (Inter) | `400` (Regular) | `15 / 22` | `0` | Основной текст уроков, описаний, ввода в `Input` |
| `Navigator v02 / Body small` | `bodySmall` | `bodyRegular` (Inter) | `400` (Regular) | `14 / 20` | `0` | Вторичные описания карточек, комментарии ревьюера |
| `Navigator v02 / Label` | `label` | `bodyMedium` (Inter) | `500` (Medium) | `14 / 20` | `0` | Лейблы полей ввода, смысловые статусы, фильтры |
| `Navigator v02 / Action` | `action` | `bodySemiBold` (Inter) | `600` (SemiBold) | `14 / 20` | `0` | Текст кнопок (`Button`), активных вкладок (`SegmentedTabs`) |
| `Navigator v02 / Caption` | `caption` | `bodyMedium` (Inter) | `500` (Medium) | `12 / 16` | `+0.05` | Хелперы полей, метаданные, коды специальностей СПО (`09.02.07`), даты |
| `Navigator v02 / Micro` | `micro` | `bodyMedium` (Inter) | `500` (Medium) | `11 / 14` | `+0.05` | Подписи иконок в `LiquidGlassTabBar`, бейджи |
| `Navigator v02 / Numeric` | `tabularNumsVariant` | Manrope / Inter | `500–600` | наследует стиль | `0` | Обязательный `fontVariant: ['tabular-nums']` для всех цифр, баллов, таймеров, дат и счётчиков |

---

## 5. Сетка, отступы, скругления, глубина и зоны касания

### 5.1 Шкала отступов (`4px` Grid)

| Токен | Значение | Типовое применение |
| --- | ---: | --- |
| `space/0` | `0px` | Сброс отступов |
| `space/4` | `4px` | Микро-зазор между значением метрики и подписью, иконкой в бейдже |
| `space/8` | `8px` | Отступ между `Label` и полем `Input`, между соседними чипами |
| `space/12` | `12px` | Внутренний шаг компактных строк, зазор между иконкой и текстом строки |
| `space/16` | `16px` | Внутренний padding карточек, горизонтальный padding форм организации |
| `space/20` | `20px` | Горизонтальный padding экранов Студента, Родителя и Оператора платформы |
| `space/24` | `24px` | Вертикальный шаг между смысловыми секциями экрана |
| `space/32` | `32px` | Разделитель крупных блоков (Hero / итог диагностики / футер формы) |
| `space/40` | `40px` | Нижний дышащий отступ скроллируемого экрана над `BottomNav` / CTA |

> Допускается шаг `2px` исключительно для оптического выравнивания внутри компактных контролов. Случайные значения (`11px`, `13px`, `19px`) запрещены ESLint/ревью-правилами.

### 5.2 Скругления (`Radii` — `packages/design-tokens/src/layout.ts`)
- `radii.xs` (`4px`): квадратный `Checkbox` (`20×20`).
- `radii.sm` (`8px`): компактные `Badge`, полосы `Skeleton`, внутренние элементы `SegmentedTabs`, радио-строки.
- `radii.md` (`12px`): все кнопки (`Button`), поля ввода (`Input`, `SearchInput`, `Select`), `FilterChips`, икон-боксы `StatePanel`.
- `radii.lg` (`16px`): контентные карточки (`Card`), `Current goal`, `Assistant prompt`, `StatTile`, `QuickActionGrid` плитки, `StatePanel`, `ModalDialog`, верхние углы `BottomSheet`. (`HeroBanner` использует `20px`; `LiquidGlassTabBar` — `33px` капсулу).
- `radii.full` (`9999px`): круглые радио-кнопки (`RadioGroup`), трек `Switch`, круговой `Avatar`, `ProgressBar`, `HubSwitcher` пилюли и круглый `IconButton`.
- **Формула вложенных радиусов:** `getInnerRadius(outerRadius, containerPadding) = Math.max(4, outerRadius - containerPadding)`.

### 5.3 Глубина, ступени поверхностей и движение (`Shadows` & `Motion`)
- **Light Mode (`shadows.light`):** основное разделение достигается контрастом `bg/page` (`#F2F4F8`) и `bg/surface` (`#FFFFFF`) с тонкой обводкой `1px` `border` (`rgba(15, 23, 42, 0.08)`):
  - `shadows.light.none`: обычные элементы и плоские списки (`elevation: 0`).
  - `shadows.light.sm`: карточки поверхности и приподнятые контролы (`shadowColor: '#0F172A'`, `shadowOpacity: 0.05`, `shadowRadius: 3`, `shadowOffset: { width: 0, height: 1 }`, `elevation: 1`).
  - `shadows.light.overlay`: `ModalDialog`, `BottomSheet`, `Toast`, `Tooltip`, `Dropdown` (`shadowColor: '#0F172A'`, `shadowOpacity: 0.08`, `shadowRadius: 24`, `shadowOffset: { width: 0, height: 8 }`, `elevation: 8`).
- **Dark Mode (`shadows.dark`):** тени на карточках отключены (`shadows.dark.sm` имеет `elevation: 0` и `shadowOpacity: 0`); глубина передаётся ступенями яркости поверхности (`#0A0E17` → `#131926` → `#1C2436`), чёткой линией `1px` `border` (`rgba(238, 242, 248, 0.08)`) и верхним бликом `rgba(255, 255, 255, 0.08..0.12)`. Для оверлеев `shadows.dark.overlay`: `shadowColor: '#000000'`, `shadowOpacity: 0.36`, `shadowRadius: 24`, `elevation: 8`.
- **Тайминги (`motion`):** `pressDurationMs: 120`, `switchDurationMs: 150`, `sheetDurationMs: 220`, `toastDurationMs: 4000`, `skeletonPulseMs: 1100` (при `reduceMotion === true` анимации отключены или мгновенны).

### 5.4 Целевые размеры и зоны касания (`touchTargets`)
- Минимальная физическая зона нажатия любого интерактивного элемента: **`44×44pt`** (`touchTargets.minSize: 44`, `defaultHitSlop: 10`).
- Высота шапки `AppHeader`: `54px` (`touchTargets.headerHeight: 52` + `insets.top`).
- Высота кнопок `Button` (`md`) и однострочных полей `Input` / `SearchInput` / `Select`: минимум **`48px`** (`buttonMinHeight: 48`, `inputMinHeight: 48`; `textareaMinHeight: 112`).
- Высота нижней панели навигации: `touchTargets.bottomNavHeight: 62` (`LiquidGlassTabBar` капсула `66px` + `insets.bottom`).

---

## 6. Полный каталог компонентов UI Kit (`Navigator v02`)

Все примитивы располагаются в `apps/mobile/src/components/ui/` (и зеркалируются в `apps/web/src/components/ui/`), потребляют токены `@career-nav/design-tokens` и обязаны иметь модульные тесты в Light и Dark темах.

### 6.1 Кнопки и триггеры действий

#### 1. `Button` (Figma `46:73` — `Navigator / Button`)
- **Варианты:** `primary` (фон `primary`, текст `textInverse`), `secondary` (фон `secondary`, рамка `1px border`, текст `textPrimary`), `ghost` (прозрачный фон, текст `textLink`), `destructive` (фон `error`, текст `textInverse` — для отзыва согласия или удаления).
- **Геометрия:** `minHeight: 48px`, `paddingHorizontal: 20px`, `borderRadius: 10px`, шрифт `action` (`Inter 600 14/20`), опциональная иконка `20px` слева/справа (`gap: 8px`).
- **Состояния (Light & Dark):**
  - `Normal`: штатные токены варианта.
  - `Pressed`: `primaryPressed` / `secondaryPressed`, плавный переход `120ms`.
  - `Focused`: кольцо `2px solid focusRing` с внешним отступом `2px`.
  - `Disabled`: фон `actionDisabled`, текст `textDisabled`, рамка скрыта.
  - `Loading`: сохраняет ширину кнопки, заменяет иконку/текст на встроенный `Spinner` (`20px`, `textInverse` / `textPrimary`) + текст действия («Сохранение…»), блокирует повторный тап (`accessibilityState={{ busy: true, disabled: true }}`).

#### 2. `IconButton` (Figma `46:73` — кнопки шапки `Bell`, `User`, `Back`, `Filter`)
- **Геометрия:** зона касания `44×44pt`, радиус `10px`, глиф `24×24` из единого набора `Navigator / Icon` (`strokeWidth: 1.75`).
- **Варианты:** `plain` (в `AppHeader`), `outlined` (с рамкой `1px border`, например кнопка открытия `FilterSheet` со счётчиком активных фильтров), `subtle` (подложка `surfaceSubtle`).
- **Состояния (Light & Dark):** `Normal` (`textPrimary`), `Pressed` (подложка `secondaryPressed`), `Focused` (`2px focusRing`), `Selected` (подложка `primarySubtle`, иконка `primary`, например активный фильтр или сохранённая вакансия), `Disabled` (`textDisabled`). Поддерживает акцентную точку `8×8px` (`accent`) для непрочитанных уведомлений.

---

### 6.2 Поля ввода, поиск и контролы выбора

#### 3. `Input` (Figma `46:73` — `Navigator / Field`: `Text`, `Password`, `Textarea`)
- **Анатомия:** `Label` (`Inter 500 14/20`, `textPrimary`, отступ снизу `8px`) → контейнер поля (`minHeight: 48px` для `Text`/`Password`, `minHeight: 112px` для `Textarea`, `borderRadius: 10px`, `paddingHorizontal: 14px`, фон `surface`, шрифт `body` `16/24`) → нижняя строка метаданных (`Caption` `12/16`: подсказка `textSecondary` или сообщение об ошибке `error` + счётчик символов `tabular-nums` при лимите).
- **Дополнения:** в `Password` — встроенный `IconButton` `44×44pt` показа/скрытия пароля с `accessibilityLabel="Показать пароль"`; числовые поля (средний балл аттестата `S07` и расчёт СПО `3.00–5.00` после 9/11 класса на бюджет/контракт `SE|calculator`, код 2FA `OperatorLogin`) задают соответствующий `keyboardType`.
- **Состояния (Light & Dark):**
  - `Normal`: рамка `1px border`, плейсхолдер `textSecondary`.
  - `Focused`: рамка `2px borderFocus` (`#005AAA` / `#5BA4F0`), фон `surface`.
  - `Error`: рамка `1.5px borderError` (`#BA2830` / `#F0646C`), текст ошибки `error` под полем (`accessibilityInvalid`).
  - `Disabled`: фон `surfaceSubtle`, рамка `border`, текст `textDisabled`, `editable={false}`.

#### 4. `Select` / `Dropdown` (Figma `46:73` `Select`, `53:13280` `Dropdown`)
- **Поведение:** триггер визуально идентичен `Input` (`minHeight: 48px`, `radius/10`, правый шеврон `20px`). На Mobile открывает адаптивный `BottomSheet` со списком опций (при `> 8` элементах — со встроенным поиском, например выбор города в `S06` или специальности в `O15`); на Web — позиционированный `Dropdown` (`surfaceElevated`, `radius/10`, `1px border`).
- **Состояния (Light & Dark):** `Normal`, `Pressed` (`secondaryPressed`), `Focused` (`2px borderFocus`), `Selected` (в открытом списке выбранная строка имеет фон `primarySubtle`, текст `primary` и иконку `Check`), `Disabled` (`surfaceSubtle` + `textDisabled`), `Error` (`borderError` + подпись ошибки).

#### 5. `Search` / `SearchFilter` (Figma `53:43410`, `53:13420`)
- **Анатомия:** поле `48px` (`radius/10`, фон `surface`, иконка поиска `20px` слева, кнопка быстрой очистки `×` `44×44pt` справа при непустом запросе, встроенный индикатор загрузки при debounce `250ms`) + опциональная сопряжённая кнопка `IconButton` фильтра со счётчиком выбранных параметров.
- **Состояния:** `Normal`, `Focused` (`2px borderFocus`), `Typing / Loading` (спиннер `16px`), `Populated`, `EmptyQueryResult` (передаёт состояние в `EmptyState` со сбросом запроса), `Disabled`.

#### 6. `Checkbox` (Figma `46:73` — `Navigator / Selection`)
- **Геометрия:** визуальный бокс `20×20px` (`radius/4`), общая зона нажатия со строкой лейбла `minHeight: 44pt`. Используется в мульти-выборе диагностики (`S12`), чек-листах уроков (`S29`), юридических согласиях (`P05`, `SE|legalConsents`) и фильтрах.
- **Состояния (Light & Dark):**
  - `Normal (Unchecked)`: фон `surface`, рамка `1.5px borderStrong`.
  - `Selected (Checked)`: фон `primary`, рамка `primary`, белая галочка `Check` (`textInverse`).
  - `Pressed`: подложка строки `secondaryPressed`.
  - `Focused`: кольцо `2px focusRing`.
  - `Disabled`: фон `actionDisabled`, рамка `border`, галочка `textDisabled` (если выбран).
  - `Error`: рамка `1.5px borderError` + пояснение (например, неподтверждённое обязательное согласие ОПД).

#### 7. `Radio` (Figma `46:73` — `Navigator / Selection`)
- **Геометрия:** круг `20×20px` (`radius/full`), внутренний маркер `10×10px`, зона касания строки `>= 44pt`. Используется в Single Choice вопросах диагностики (`S11`), выборе статуса (`S03`), переключателе темы и сортировке.
- **Состояния (Light & Dark):** `Normal` (`1.5px borderStrong`), `Selected` (внешнее кольцо `2px primary`, центр `primary`; в карточном варианте вопроса — вся карточка получает фон `primarySubtle` и рамку `primary`), `Pressed`, `Focused`, `Disabled`, `Error`.

#### 8. `Switch` (Figma `46:73` — `Navigator / Selection`)
- **Геометрия:** трек `44×24px` (`radius/full`), бегунок `20×20px` (`#FFFFFF`), зона касания `>= 44×44pt`. Применяется в настройках каналов уведомлений (`SE|notificationChannels`), видимости данных родителю (`SE|parentLinkCode`), публикационных флагах (`O14`).
- **Состояния (Light & Dark):** `Normal (Off)` (трек `borderStrong`), `Selected (On)` (трек `primary`), `Pressed` (плавный сдвиг бегунка `150ms` через `Reanimated`), `Focused` (`2px focusRing`), `Disabled` (трек `actionDisabled`, бегунок `surfaceSubtle`), `Error` (`borderError`).

---

### 6.3 Навигация и каркас экрана

#### 9. `Tabs` (Figma `53:43410` — `Tabs`)
- **Варианты:**
  1. `Underline Tabs` (`height: 48px`, нижняя линия `1px border`, активный индикатор `2px primary` на всю ширину вкладки) — для переключения разделов внутри экрана.
  2. `Segmented Tabs` (`height: 44px`, контейнер `surfaceSubtle` `radius/10`, активная вкладка `surface` с `radius/6` и `1px border`) — для быстрых переключателей «СПО / ВО» или «Все / Непрочитанные».
- **Состояния:** `Normal` (`textSecondary`), `Selected / Active` (`textPrimary` / `primary`, `Inter 600`), `Pressed`, `Focused`, `Disabled` (`textDisabled`).

#### 10. `BottomNav` (Figma `46:73` — `Navigator / Navigation item`)
- **Геометрия:** фиксированная нижняя панель (`surface`, верхний разделитель `1px border`, padding снизу `insets.bottom`). Содержит 4 или 5 ролевых вкладок (`Navigation item` высотой `48px`: иконка `24×24` + подпись `micro` `Inter 500 11/14`, без декоративных цветных «пузырей» вокруг всей панели):
  - **Student (5):** `Маршрут`, `Пробы`, `Каталог`, `Нави`, `Ещё`.
  - **Parent (4):** `Обзор`, `Пробы`, `Согласия`, `Уведомления`.
  - **Organization (4, по подроли):** динамический набор вкладок согласно `USER_ROLES.md`.
  - **Platform Admin (5):** `Обзор`, `Организ.`, `Контент`, `AI`, `Аудит`.
- **Состояния:** `Normal` (иконка и подпись `textSecondary`), `Selected / Active` (иконка и подпись `brandBlue` + верхний/внутренний маркер активности `radius/6` из `primarySubtle`), `Pressed` (лёгкая подложка `secondaryPressed`), `Focused` (`2px focusRing`).

#### 11. `AppHeader` (Figma `46:68`, `53:18548`, `53:7437`)
- **Геометрия:** контентная высота `56px` + `insets.top`, фон `surface`, нижний hairline `1px border`.
- **Слоты:**
  - Слева: кнопка `Back` (`IconButton` `Arrow` `44×44pt`) на вложенных экранах либо фирменный знак / контур роли (например, бейдж `ПЛАТФОРМА` у админа или переключатель ребёнка у родителя).
  - Центр / Левый поток: заголовок `brand` (`Manrope 700 18/21`, `textPrimary`, `numberOfLines={1}`).
  - Справа: контекстные `IconButton` (`Bell` с индикатором непрочитанных → Центр уведомлений, `User` → Профиль, либо кнопка `История` в «Нави»).

---

### 6.4 Контентные контейнеры, списки и данные

#### 12. `Card` (Figma `46:73` & `53:43410`)
Для соблюдения `ANTI_SLOP_RULES.md` (запрет на бесконечную ленту одинаковых карточек) определены **5 специализированных архетипов карточек** с единым радиусом `16px`:
1. `SurfaceCard`: стандартный контейнер (`surface`, `1px border`, `padding: 16px`).
2. `CurrentGoalCard` (`Navigator / Current goal`): акцентный контейнер текущей цели на подложке `surfaceGoal` (`#EDF1F6` / `#1B2330`), содержит статус, заголовок `goal` / `title`, прогресс и целевой CTA.
3. `AssistantPromptCard` (`Navigator / Assistant prompt`): карточка ИИ-навигатора «Нави» (`surfaceAssistant` `#FFFFFF` Light / `#0D1220` Dark, тонкий бордер в Dark, кнопка быстрого диалога).
4. `CourseCard` / `SpecialtyCard`: карточка профпробы, курса или специальности (`Default`, `InProgress`, `Completed`, `Locked`, `SelectedForCompare`).
5. `CertificatesCard`: карточка достижения / сертификата (`Earned` с верификационным кодом и скачиванием PDF, `InProgress` с условием получения).
- **Интерактивные состояния кликабельных карточек:** `Normal`, `Pressed` (`secondaryPressed`), `Focused` (`2px focusRing`), `Selected` (`1.5px primary` + `primarySubtle` при выборе для сравнения), `Disabled / Locked` (`surfaceSubtle`, иконка `Lock`, текст `textSecondary`).

#### 13. `ListItem` / `ListRow` (Figma `46:73` `Route step`, `53:43410` `ListRow`, `TableRow`, `ScoreRubricRow`)
Используется для плотных списков, настроек, этапов маршрута и мобильного представления табличных реестров без карточного шума:
- **Подтипы:**
  - `StandardRow`: иконка `24px` в фиксированной колонке `32px`, `Title`/`Body` + `Caption`, справа значение `tabular-nums` или шеврон, разделение `1px border`.
  - `RouteStepRow` (`353×64`): этап карьерного маршрута со статусами `Completed` (`success`), `Active` (`primary`), `Locked` (`textDisabled` + `Lock`).
  - `MobileTableRow`: адаптивная строка реестра организации/оператора (`O04`, `O16`, `O26`, `AuditLog`) с заголовком, ключевыми реквизитами, `Badge` статуса и поддержкой выделения (`Selected`).
  - `ScoreRubricRow`: строка критерия оценивания в ИИ- или ручной проверке (`Unscored`, `Scored` с баллом `X / Y`, `Error` при незаполненном обязательном критерии у преподавателя `O17`).
- **Состояния:** `Normal`, `Pressed`, `Focused`, `Selected`, `Disabled`, `Error` (для `ScoreRubricRow`).

#### 14. `Progress` (Figma `53:43410` — `Linear` & `Circular`)
- **Правило достоверности:** ширина/дуга прогресса всегда вычисляется математически из реальных данных (`clamp(0, 100, Math.round((completed / total) * 100))`), никаких захардкоженных полосок «на глаз».
- **Варианты:**
  - `LinearProgress`: высота трека `6px` или `8px`, `radius/6`, фон `chartTrack`, заполнение `progressActive` (`< 100%`) или `progressComplete` (`100%`), рядом числовая подпись `tabular-nums`.
  - `CircularProgress`: SVG-кольцо (`40px` компактное в списке уроков, `72px` в карточке цели/результатов), толщина штриха `4px`–`6px`, внутри процент `tabular-nums`.
- **Атрибуты доступности:** `accessibilityRole="progressbar"`, `accessibilityValue={{ min: 0, max: 100, now: value }}`.

#### 15. `Charts` (Визуализация данных на `react-native-svg`)
- **Набор графиков:**
  1. `SkillProfileBars` (`S21`, `S22`, `P02`): горизонтальные сравнительные шкалы компетенций с фактическим значением (`chartPrimary`) и целевым ориентиром направления (`chartSecondary`).
  2. `AdmissionScoreGauge` (`SE|calculatorHigh` / `Borderline` / `Below`): шкала сравнения суммарного балла абитуриента с проходным ориентиром прошлого года (окрашивается строго в `chartPositive`, `chartCaution` или `error`).
  3. `MarketSalaryRangeBar` (`SE|careerMarket`): коридор зарплат Junior → Middle → Senior в Санкт-Петербурге / РФ (`tabular-nums`, без декоративных спарклайнов).
  4. `AdminFunnelChart` (`PlatformDashboard`, `SystemAnalytics`, `AIMonitor`): столбчатые и линейные графики нагрузки/воронки с сеткой `chartGrid` и интерактивным выбором столбца (`Tooltip` по нажатию).
- **Правила Light & Dark:** все подписи осей используют `Caption` (`12/16`, `textSecondary`, `tabular-nums`), линии сетки `chartGrid`, нулевое использование градиентных заливок под графиками, если это снижает читаемость подписей.

#### 16. `Badge` / `Status` (Figma `46:73` — `Navigator / Status`)
- **Принцип `Navigator v02`:** смысловой статус отображается компактной плашкой `radius/6` (`paddingHorizontal: 8px`, `paddingVertical: 4px`) с точкой-индикатором `6×6px` или строгой иконкой `14px` и текстом `Caption` (`12/16`, `Inter 500`) без кричащих капсул и восклицательных знаков.
- **Семантические варианты (Light & Dark):**
  - `Active / InProgress`: текст `info`, фон `infoBg` («Активно», «В процессе», «На проверке»).
  - `Completed / Accepted`: текст `success`, фон `successBg` («Пройдено», «Принято», «Подтверждено»).
  - `Revision`: текст `revision`, фон `revisionBg` («На доработку», контурная метка `ПЛАТФОРМА`).
  - `Warning / Borderline`: текст `warning`, фон `warningBg` («Ожидает согласия», «На границе ориентира»).
  - `Error / Rejected`: текст `error`, фон `errorBg` («Отклонено», «Ошибка проверки», «Истёк срок»).
  - `Locked / Draft`: текст `textSecondary`, фон `surfaceSubtle` («Закрыто», «Черновик»).

---

### 6.5 Оверлеи, обратная связь и системные состояния

#### 17. `Tooltip` (Figma `53:13248` — `Navigator / Tooltip`)
- **Назначение:** краткое пояснение методологии балла, коэффициента ИД или термина ФГОС. На Mobile открывается по тапу на иконку `?` (`IconButton` `44×44pt`) и закрывается тапом вне области или кнопкой «Понятно»; никогда не полагается только на hover!
- **Визуал:** макс. ширина `320px`, `radius/10`, фон `surfaceElevated` (или `surfaceAssistant` для контрастной подсказки), рамка `1px border`, `elevation/overlay`, шрифт `bodySmall` (`14/20`).

#### 18. `Modal` (Figma `53:13188` — `Navigator / Modal confirmation`)
- **Назначение:** фокусированные подтверждения и короткие формы поверх затемнения `scrim`.
- **Геометрия:** ширина `min(353px, screenWidth - 40px)`, `radius/16`, фон `surfaceElevated`, `1px border`, `padding: 20px`, заголовок `section` (`24/30`), текст `bodySmall` (`14/20`), стек или ряд из 2 кнопок `Button` (`Secondary` «Отмена» + `Primary` / `Destructive` целевое действие). Поддерживает закрытие системной кнопкой `Back` на Android и ловушку фокуса скринридера (`accessibilityViewIsModal={true}`).

#### 19. `BottomSheet` (Figma `53:13220` — `Navigator / Mobile bottom sheet`)
- **Назначение:** основной мобильный паттерн для меню «Ещё» (`49:986`), выбора опций, детальных превью и фильтров.
- **Геометрия и жесты:** верхние углы `radius/16`, фон `surfaceElevated`, верхний drag-handle `36×4px` (`borderStrong`, `radius/full`), учёт `insets.bottom` и клавиатуры (`KeyboardAvoidingView`), плавное закрытие свайпом вниз или тапом по `scrim` (`220ms` ease-out через `Reanimated` + `Gesture Handler`).

#### 20. `Dialog` (Системный диалог принятия критического решения, напр. `S18` выход из диагностики, `P06` отзыв согласия, `ApproveOrganization` `53:8110`)
- **Отличие от обычного `Modal`:** блокирует случайное закрытие тапом по фону при несохранённых данных, явно проговаривает последствия действия («Прогресс текущего шага будет сохранён, вы сможете продолжить позже» или «После отзыва согласия доступ к персональным рекомендациям будет приостановлен») и разносит безопасное и деструктивное действия.

#### 21. `Toast` (Figma `53:13279` — `Navigator / Toast`)
- **Назначение:** неблокирующая обратная связь о завершённом действии («Код скопирован», «Черновик сохранён», «Заявка отправлена», «Нет соединения — показаны сохранённые данные»).
- **Геометрия и поведение:** плашка над `BottomNav` (отступ `16px` от краёв экрана, `radius/10`, `minHeight: 48px`, `surfaceElevated` с левым семантическим акцентом `4px` и иконкой статуса `success` / `warning` / `error` / `info`, опциональная кнопка действия «Повторить» / «Отменить»). Авто-скрытие через `4000ms` (отключается для ошибок или при активном VoiceOver/TalkBack; объявляется через `AccessibilityInfo.announceForAccessibility`).

#### 22. `Skeleton` (Figma `53:12799` — `Skeleton` state)
- **Принцип `ANTI_SLOP_RULES.md`:** каждый экран данных имеет структурный скелетон, повторяющий реальную вёрстку (заголовок, блок метрик, строки списка), а не одиночный спиннер посередине пустого экрана.
- **Визуал:** полосы с `radius/sm` (`8px`) и карточки с `radius/lg` (`16px`), цвет трека `chartTrack` (`#E2E7F0` в Light / `rgba(238, 242, 248, 0.09)` в Dark) на фоне `surface` / `surfaceSubtle`. Анимация — деликатное изменение `opacity` (`0.5 ↔ 0.92`, `1100ms`), которое **полностью останавливается** (`opacity: 0.82`) при включённом `Reduce Motion`.

#### 23. `EmptyState` (Figma `53:12799`, `53:17274` `AdmissionEmpty`)
- **Анатомия (на базе `StatePanel`):** контейнер `radius/16` (`surface` или `surfaceSubtle`, `1px border`, `padding: 24px`), лаконичная линейная иконка `24px` в контейнере `48×48px` (`radius/10`), конкретный заголовок (`Title` `20/26`, без восклицательных знаков, например «Сохранённых вакансий пока нет»), пояснение в 1–2 предложения (`Body small` `14/20`, `textSecondary`) и **обязательная рабочая кнопка действия** (`Button` «Перейти в каталог» / «Сбросить фильтры»).

#### 24. `ErrorState` (Figma `53:12799`, `53:16936` `DiagnosticError`, `53:17506` `EditorValidation`, `53:17160` `LearningOffline`)
- **Варианты (в составе 12 состояний `StatePanel`):**
  1. `Error` (сбой загрузки/сервера): подложка `errorBg`, иконка предупреждения `error`, понятное сообщение на русском языке без сырых стектрейсов + кнопка `Primary`/`Secondary` **«Повторить»** (`onRetry`).
  2. `ValidationError` (ошибка формы/редактора курса `O14` / вопроса `QuestionEditor`): сводка незаполненных обязательных полей со скроллом/переходом к проблемному полю.
  3. `Offline` (отсутствие сети): подложка `surfaceSubtle`, пояснение о работе с кешированными данными + кнопка «Проверить соединение».
  4. `NoAccess` / `Locked` (`SE|vacancyLocked`, RBAC-ограничение): подложка `warningBg` или `surfaceSubtle`, объяснение условия открытия доступа (например, «Вакансии откроются после подтверждения поступления в учебную организацию») + CTA перехода к нужному шагу.

#### 25. `LoadingState` (Figma `53:12799`, `53:16819` `DiagnosticLoading`, `53:39510` `S20 diagnosticProcessing`)
- **Правила выбора:**
  - Первичная загрузка экрана → структурный `Skeleton` (`#22`).
  - Фоновое обновление (`pull-to-refresh`) → нативный `RefreshControl` с цветом `brandBlue`.
  - Долгая доменная операция (расчёт профиля диагностики `S20`, генерация плана «Нави» `SE|aiGenerating`, ИИ-проверка `S33`) → осмысленный `StatePanel` (`Loading`) с описанием текущего этапа («Анализируем ответы и подбираем специальности ГУАП…») и `accessibilityLiveRegion="polite"`.

---

### 6.6 Профиль, уведомления, даты, файлы, чат и фильтры

#### 26. `Avatar` (Figma `53:43410` — `Avatar` `48px` / `64px`)
- **Правило `Navigator v02`:** никаких случайных разноцветных кружков с инициалами!
- **4 строгих состояния (`48×48px` в списках/шапке, `64×64px` в профиле `SE|profileOverview`, `radius/full`, `1px border`):**
  1. `Image`: фото через `expo-image` (`contentFit="cover"`).
  2. `Placeholder`: нейтральная подложка `surfaceSubtle` с фирменным силуэтом `User` (`24px`, `textSecondary`).
  3. `Uploading`: поверх превью полупрозрачный `scrim` + круговой `Spinner` (`20px`, `textInverse`).
  4. `Unavailable`: подложка `surfaceSubtle`, пунктирная рамка `borderStrong`, иконка `User` `textDisabled`.

#### 27. `NotificationItem` & `NotificationCenter` (Figma `53:13551`, `53:13588`, `53:28142`, `P07`)
- **Анатомия `NotificationItem`:** карточка/строка с категорией события (маршрут, проверка задания, согласие родителя, приёмная комиссия), заголовком `Label` (`14/20`), текстом `Body small`, временем `Caption` (`tabular-nums`) и переходом по deep link при нажатии.
- **3 состояния (Light & Dark):**
  1. `Unread`: фон `surface` с левым маркером/точкой `8×8px` `brandBlue` (или `brandRaspberry` для срочных), заголовок `Inter 600` `textPrimary`.
  2. `Read`: спокойный фон `surface`, заголовок `Inter 500` `textPrimary`, вторичный текст `textSecondary`, точка скрыта.
  3. `ActionRequired` (например, запрос подписи согласия у родителя `P04` или доработка задания `S38`): подложка `infoBg` / `revisionBg` + встроенная компактная кнопка целевого перехода.

#### 28. `Calendar` / `DateChip` (Figma `53:13303` `Date picker`, шаг онбординга `S04`)
- **`DatePicker`:** модальная шторка/поповер выбора даты (`393×558` на Mobile) с быстрым выбором года и месяца (критично для ввода даты рождения в `S04`, чтобы не листать 200 месяцев вручную!), сеткой дней `44×44pt` (`tabular-nums`), состояниями `Normal`, `Today` (рамка `1px primary`), `Selected` (фон `primary`, текст `textInverse`), `Disabled` (недоступные будущие/прошлые даты — `textDisabled`).
- **`DateChip`:** интерактивный чип периода (`Сегодня`, `7 дней`, `Приём 2026`, кастомный диапазон) высотой `36px` (`hitSlop` до `44pt`), `radius/10`, состояния `Normal` (`surface`, `1px border`), `Selected` (`primarySubtle`, `1.5px primary`, текст `primary`), `Disabled`.

#### 29. `FilterSheet` (Figma `53:37114` Parent, плюс 7 шторок Организации `53:31186`..`53:36050`)
- **Назначение:** единый параметризуемый компонент `FilterBottomSheet` (`393×760` max, до `90%` высоты экрана) вместо дублирования 8 отдельных экранов.
- **Анатомия:**
  - Фиксированная шапка шторки: заголовок «Фильтры», счётчик выбранных условий и текстовая кнопка «Сбросить» (`Ghost Button`, активна только при наличии несохранённых/применённых фильтров).
  - Скроллируемое тело: секции `Checkbox`, `Radio`, `Select`, `DateChip` и диапазонов баллов.
  - Фиксированный футер (`surfaceElevated`, `1px border`, `paddingBottom: insets.bottom + 12`): кнопка `Primary Button` «Показать N» (`tabular-nums`, с состоянием `Loading` при подсчёте).

#### 30. Доменные составные паттерны (`StatePanel` 12 состояний, `FileUpload`, `ChatMessage`)
- **`StatePanel` (`53:12799`):** единый типизированный компонент `variant: 'default' | 'loading' | 'skeleton' | 'empty' | 'error' | 'success' | 'disabled' | 'locked' | 'noAccess' | 'offline' | 'confirmation' | 'validationError'`, покрывающий все 18 матриц `State coverage / *` из Figma.
- **`FileUpload` (`53:13520`):** прикрепление решений студента (`S36`, `S40`), документов организации (`O01`) и импорта (`ImportExport` `53:8684`) в 4 состояниях: `Default` (выбор файла / фото с указанием допустимых форматов и размера), `Link` (прикрепление ссылки на репозиторий/макет), `Uploading` (`LinearProgress` + кнопка отмены), `Error` (`errorBg` + причина отказа: превышен лимит МБ или неверный MIME-тип).
- **`ChatMessage` (`53:43410`, `SE|aiChat`, `S39`, `O20`):** пузыри сообщений `User` (`primarySubtle`: `#E8F1FC` в Light / `rgba(59, 147, 245, 0.14)` в Dark, выравнивание вправо, `radius/lg`), `Assistant` / `Teacher` (`surface` с `1px border` или карточка плана `surfaceGoal`, выравнивание влево), `Generating` (индикатор сборки плана «Нави» без навязчивого мигания, с кнопкой остановки генерации).

---

## 7. Сводная таблица проверки компонента перед коммитом

Каждый компонент UI Kit считается завершённым (`Done`) только при выполнении всех 6 условий:
1. Использует исключительно токены `@career-nav/design-tokens` (0 hex-строк и 0 магических отступов).
2. Корректно рендерится и проходит проверку контраста WCAG AA в **Light** и **Dark** темах.
3. Реализует все предусмотренные интерактивные состояния (`Normal`, `Pressed`, `Focused`, `Selected`, `Disabled`, `Error`, `Loading`).
4. Соблюдает зону нажатия `>= 44×44pt`, семантические роли `accessibilityRole` / `accessibilityState` и масштабирование шрифта.
5. Не содержит `any`, `@ts-ignore` и эмодзи-иконок.
6. Покрыт модульными тестами (`Jest` + `React Native Testing Library` для Mobile; `Vitest` + `React Testing Library` для Web) в обеих темах.

---

## 8. Web Design Tokens & CSS Variables Bridge (`apps/web`)

Для обеспечения строгого 100% паритета `Navigator v02` между `apps/mobile` и `apps/web` (Next.js App Router + React 19 + Tailwind CSS v4) веб-приложение транслирует все токены из `@career-nav/design-tokens` в CSS Custom Properties.

### 8.1 CSS Variables (`:root` и `[data-theme="dark"]`)

Все переменные используют префикс `--cn-*` и подключаются в `apps/web/src/app/globals.css` (с маппингом в `@theme inline` для Tailwind v4):

```css
:root {
  color-scheme: light;

  /* Brand & Actions */
  --cn-brand-blue: #005AAA;
  --cn-brand-raspberry: #E72B70;
  --cn-primary: #005AAA;
  --cn-primary-hover: #004A8E;
  --cn-primary-pressed: #003B73;
  --cn-primary-subtle: #E8F1FC;
  --cn-secondary: #FFFFFF;
  --cn-secondary-hover: #F0F3F8;
  --cn-secondary-pressed: #E6EAF2;
  --cn-accent: #E72B70;
  --cn-accent-subtle: #FCEBF1;
  --cn-action-disabled: #E4E7EE;
  --cn-focus-ring: #005AAA;

  /* Surfaces & Backgrounds */
  --cn-background: #F2F4F8;
  --cn-surface: #FFFFFF;
  --cn-surface-elevated: #FFFFFF;
  --cn-surface-subtle: #ECEFF5;
  --cn-surface-goal: #EAF2FC;
  --cn-surface-assistant: #FFFFFF;
  --cn-scrim: rgba(15, 23, 42, 0.48);

  /* Text & Icons */
  --cn-text-primary: #111827;
  --cn-text-secondary: #4B5565;
  --cn-text-disabled: #768091;
  --cn-text-inverse: #FFFFFF;
  --cn-text-inverse-muted: #CBD2DF;
  --cn-text-link: #005AAA;

  /* Borders & Dividers */
  --cn-border: rgba(15, 23, 42, 0.08);
  --cn-border-strong: rgba(15, 23, 42, 0.16);
  --cn-border-focus: #005AAA;
  --cn-border-error: #DC2626;

  /* Semantic Statuses */
  --cn-success: #15803D;
  --cn-success-bg: #EBF7F0;
  --cn-warning: #A16207;
  --cn-warning-bg: #FEF5E3;
  --cn-revision: #B81F58;
  --cn-revision-bg: #FCEBF1;
  --cn-error: #DC2626;
  --cn-error-bg: #FDECEC;
  --cn-info: #005AAA;
  --cn-info-bg: #EBF3FC;

  /* Charts & Progress */
  --cn-chart-primary: #005AAA;
  --cn-chart-secondary: #7D96B5;
  --cn-chart-tertiary: #334155;
  --cn-chart-accent: #E72B70;
  --cn-chart-positive: #15803D;
  --cn-chart-caution: #B45309;
  --cn-chart-track: #E2E7F0;
  --cn-chart-grid: rgba(15, 23, 42, 0.07);
  --cn-progress-active: #005AAA;
  --cn-progress-complete: #15803D;
  --cn-progress-locked: #98A2B3;

  /* Super-App Category Palette */
  --cn-category-cobalt: #005AAA;
  --cn-category-cobalt-bg: #E5F1FF;
  --cn-category-emerald: #0D8A55;
  --cn-category-emerald-bg: #E2F7EE;
  --cn-category-indigo: #4F46E5;
  --cn-category-indigo-bg: #ECEBFF;
  --cn-category-amber: #D97706;
  --cn-category-amber-bg: #FEF3DC;
  --cn-category-raspberry: #E72B70;
  --cn-category-raspberry-bg: #FDE7F0;

  /* Hero Banner Gradients */
  --cn-hero-cobalt-start: #005AAA;
  --cn-hero-cobalt-end: #0A2E6E;
  --cn-hero-emerald-start: #0D7A4E;
  --cn-hero-emerald-end: #074231;
  --cn-hero-indigo-start: #3B3FA8;
  --cn-hero-indigo-end: #1C205C;
  --cn-hero-navy-start: #102347;
  --cn-hero-navy-end: #1E1038;

  /* Radii, Spacing, Shadows & Motion */
  --cn-radius-xs: 4px;
  --cn-radius-sm: 8px;
  --cn-radius-md: 12px;
  --cn-radius-lg: 16px;
  --cn-radius-full: 9999px;

  --cn-shadow-none: none;
  --cn-shadow-sm: 0 1px 3px rgba(15, 23, 42, 0.05);
  --cn-shadow-overlay: 0 8px 24px rgba(15, 23, 42, 0.08);

  --cn-motion-press: 120ms;
  --cn-motion-switch: 150ms;
  --cn-motion-sheet: 220ms;
  --cn-motion-skeleton: 1100ms;
}

[data-theme="dark"] {
  color-scheme: dark;

  --cn-brand-blue: #3B93F5;
  --cn-brand-raspberry: #F0568C;
  --cn-primary: #3B93F5;
  --cn-primary-hover: #5AA6F8;
  --cn-primary-pressed: #2579D9;
  --cn-primary-subtle: rgba(59, 147, 245, 0.14);
  --cn-secondary: #1C2436;
  --cn-secondary-hover: #222B40;
  --cn-secondary-pressed: #263048;
  --cn-accent: #F0568C;
  --cn-accent-subtle: rgba(240, 86, 140, 0.14);
  --cn-action-disabled: #1C2436;
  --cn-focus-ring: #5AA6F8;

  --cn-background: #0A0E17;
  --cn-surface: #131926;
  --cn-surface-elevated: #1C2436;
  --cn-surface-subtle: #182032;
  --cn-surface-goal: #111B2E;
  --cn-surface-assistant: #0D1220;
  --cn-scrim: rgba(4, 6, 10, 0.72);

  --cn-text-primary: #EEF1F6;
  --cn-text-secondary: #98A2B3;
  --cn-text-disabled: #667085;
  --cn-text-inverse: #FFFFFF;
  --cn-text-inverse-muted: #B4BECA;
  --cn-text-link: #5AA6F8;

  --cn-border: rgba(238, 242, 248, 0.08);
  --cn-border-strong: rgba(238, 242, 248, 0.16);
  --cn-border-focus: #5AA6F8;
  --cn-border-error: #E5484D;

  --cn-success: #4CC38A;
  --cn-success-bg: rgba(76, 195, 138, 0.12);
  --cn-warning: #EAB348;
  --cn-warning-bg: rgba(234, 179, 72, 0.12);
  --cn-revision: #F0568C;
  --cn-revision-bg: rgba(240, 86, 140, 0.14);
  --cn-error: #E5484D;
  --cn-error-bg: rgba(229, 72, 77, 0.13);
  --cn-info: #5AA6F8;
  --cn-info-bg: rgba(59, 147, 245, 0.14);

  --cn-chart-primary: #3B93F5;
  --cn-chart-secondary: #64748B;
  --cn-chart-tertiary: #94A3B8;
  --cn-chart-accent: #F0568C;
  --cn-chart-positive: #4CC38A;
  --cn-chart-caution: #EAB348;
  --cn-chart-track: rgba(238, 242, 248, 0.09);
  --cn-chart-grid: rgba(238, 242, 248, 0.07);
  --cn-progress-active: #3B93F5;
  --cn-progress-complete: #4CC38A;
  --cn-progress-locked: #475467;

  --cn-category-cobalt: #4DA3FF;
  --cn-category-cobalt-bg: rgba(59, 147, 245, 0.18);
  --cn-category-emerald: #3DD68C;
  --cn-category-emerald-bg: rgba(61, 214, 140, 0.16);
  --cn-category-indigo: #818CF8;
  --cn-category-indigo-bg: rgba(129, 140, 248, 0.18);
  --cn-category-amber: #FBBF24;
  --cn-category-amber-bg: rgba(251, 191, 36, 0.16);
  --cn-category-raspberry: #F46296;
  --cn-category-raspberry-bg: rgba(244, 98, 150, 0.18);

  --cn-hero-cobalt-start: #124899;
  --cn-hero-cobalt-end: #0A1D42;
  --cn-hero-emerald-start: #0F5E42;
  --cn-hero-emerald-end: #082921;
  --cn-hero-indigo-start: #2D3182;
  --cn-hero-indigo-end: #13163D;
  --cn-hero-navy-start: #122042;
  --cn-hero-navy-end: #1C1030;

  --cn-shadow-sm: none;
  --cn-shadow-overlay: 0 8px 24px rgba(0, 0, 0, 0.36);
}
```

### 8.2 Шрифтовые переменные (`next/font/google`) и Zero-FOUC скрипт темы

1. **Подключение шрифтов (`apps/web/src/app/layout.tsx`):**
   - `Manrope` (`weight: ['500', '600', '700']`, `subsets: ['cyrillic', 'latin']`, `display: 'swap'`, `variable: '--font-manrope'`).
   - `Inter` (`weight: ['400', '500', '600']`, `subsets: ['cyrillic', 'latin']`, `display: 'swap'`, `variable: '--font-inter'`).
   - Все стили типографики (`--cn-font-heading: var(--font-manrope), sans-serif`, `--cn-font-body: var(--font-inter), sans-serif`) и `font-variant-numeric: tabular-nums` для числовых метрик.
2. **Zero-FOUC инициализация темы:**
   - На `<html>` выставляется `suppressHydrationWarning`.
   - В `<head>` размещается синхронный инлайн-скрипт до первой отрисовки: читает `localStorage.getItem('cn-theme-mode')` (`'light' | 'dark' | 'system'`, fallback `'system'`), при `'system'` проверяет `window.matchMedia('(prefers-color-scheme: dark)').matches`, выставляет `document.documentElement.dataset.theme = resolved` и `document.documentElement.style.colorScheme = resolved`.
   - Для `prefers-reduced-motion: reduce` глобальное CSS-правило отключает переходы/анимации (`transition-duration: 0.01ms !important; animation-duration: 0.01ms !important`), а `ThemeProvider` синхронизирует `reduceMotion` с `matchMedia('(prefers-reduced-motion: reduce)')`.

### 8.3 Адаптивная раскладка Web: Desktop vs Mobile (`< 768px`)

| Область / Компонент | Mobile (`< 768px`) | Tablet (`768px–1023px`) | Desktop (`>= 1024px`, `xl >= 1280px`) |
| --- | --- | --- | --- |
| **Каркас навигации (`AppShell`)** | Верхний `TopBar` (`54px`) + нижняя плавающая панель или мобильный `Drawer` | `TopBar` + сворачиваемый `Drawer` | Фиксированный левый `Sidebar` (`240px`, роли и 5 подролей) + компактный `TopBar` + основная область `max-width: 1280px` |
| **Сетка контента и `QuickActionGrid`** | 1 колонка для карточек, 2 или 4 компактные плитки | 2 колонки | 2–3 колонки для карточек, 4 колонки для `QuickActionGrid` и `StatTile` |
| **Рабочие области (`xl >= 1280px`)** | Одноколоночный стек с навигацией в подэкраны | Одноколоночный или 2-колоночный стек | Split-views: Чат «Нави» + История диалогов; Проверка работы + Рубрика `ScoreRubricRow`; Сравнение специальностей (до 3 колонок) |
| **Таблицы и реестры (`O04`, `O16`, `O26`, `AuditLog`)** | Stacked cards (`MobileTableRow`) | Адаптивные строки или горизонтальный скролл | `TableHeader` + `TableRow` + `Pagination` (`TanStack Table v8`) |
| **Фильтры и селекты (`Select`, `FilterSheet`)** | Нижняя шторка / `Drawer` | `Drawer` или поповер | Встроенная верхняя панель `SearchFilter` + доступный Popover `Dropdown` |
| **Фокус и hover** | Tap states (`*Pressed`) | Tap + keyboard focus | Обязательные `:hover` (`primaryHover`, `secondaryHover`) и `:focus-visible` (`outline: 2px solid var(--cn-focus-ring); outline-offset: 2px`) |
