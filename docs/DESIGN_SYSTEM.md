# Дизайн-система `Navigator v02` — Career Navigator 2.0 (Карьерный навигатор ГУАП)

> **Статус:** Каноническая спецификация для `packages/design-tokens`, `apps/mobile` (React Native + Expo) и `apps/web` (Next.js / React).
> **Источники:** Figma `ohznKR2wwoJZMHWuNwy5tW` (`01 — Visual reset`, `03 — Design System` узлы `46:73` и `53:43410`, `12 — States & Overlays` узел `53:12799`), [FIGMA_DESIGN_AUDIT.md](./FIGMA_DESIGN_AUDIT.md), [ANTI_SLOP_RULES.md](./ANTI_SLOP_RULES.md).

---

## 1. Фирменная идентичность ГУАП и визуальный характер

**Career Navigator 2.0** строится на визуальной системе `Navigator v02` — энергичной, технологичной, академически точной среде аэрокосмического и инженерного университета **ГУАП** (Санкт-Петербург).

### 1.1 Ключевые столпы визуального языка
- **Фирменная триада ГУАП:**
  - **GUAP Blue (`#005AAA` Light / `#3B8CE0` Dark)** — основной вектор действия, навигационный фокус, прогресс и инженерная надёжность.
  - **GUAP Raspberry (`#E72B70` Light / `#F25C92` Dark)** — энергичный малиновый акцент для смысловых маркеров контура, ключевых вех, бейджей внимания и статуса доработки (`#AA2457` / `#E85B8E`).
  - **Deep Dark Navy (`#202329` Light Assistant / `#0F1216`–`#1B2330` Dark)** — глубокий холодный графитово-синий тон для поверхности ИИ-навигатора «Нави» и иерархии тёмной темы.
- **Анти-серый и анти-слоп подход (Anti-Gray & Anti-Slop):**
  - Никакой «стерильной серой каши» и безликих карточек-близнецов: фон страницы имеет прохладный инженерный оттенок (`#F7F8FA` в Light, `#0F1216` в Dark), блок текущей цели выделяется тоном `bg/goal` (`#EDF1F6` / `#1B2330`), а карточка ИИ-навигатора «Нави» создаёт контрастный графитовый якорь (`bg/assistant`).
  - **Строгие запреты:** 0 градиентных заливок на кнопках/карточках/тексте, 0 неоновых свечений и размытых цветных пятен, 0 эмодзи в роли UI-иконок, 0 хардкодных hex-цветов за пределами `@career-nav/design-tokens`.

---

## 2. Семантические цветовые токены (Light & Dark Parity)

Все компоненты обязаны использовать **исключительно семантические токены** из объекта темы `useAppTheme()`. Прямое обращение к примитивам палитры в экранах запрещено. Все текстовые и интерактивные пары проверены на соответствие **WCAG 2.1 AA** (`>= 4.5:1` для основного текста, `>= 3.0:1` для крупного текста и границ интерактивных контролов).

### 2.1 Бренд, основные действия и фокус (`Brand`, `Primary`, `Secondary`, `Accent`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (Figma Exact) | Dark Parity | Контраст / Назначение |
| --- | --- | --- | --- | --- |
| `brand/blue` | `brandBlue` | `#005AAA` | `#3B8CE0` | Фирменный синий ГУАП, знак бренда, активные индикаторы |
| `brand/raspberry` | `brandRaspberry` | `#E72B70` | `#F25C92` | Фирменный малиновый акцент ГУАП, точечные смысловые метки |
| `action/primary` | `primary` | `#005AAA` | `#2E82D6` | Фон `Primary` кнопки, активный чекбокс/радио/переключатель (`>= 4.6:1` с `#FFFFFF`) |
| `action/primary-hover` | `primaryHover` | `#004C91` | `#4494E4` | Hover-состояние `Primary` (Web / курсор) |
| `action/primary-pressed` | `primaryPressed` | `#003D75` | `#226BB5` | Pressed-состояние `Primary` на нажатии |
| `action/primary-subtle` | `primarySubtle` | `#E6F0FA` | `#162942` | Мягкая подложка выбранного чипа, активного фильтра, выделенной строки |
| `action/secondary` | `secondary` | `#FFFFFF` | `#1C222B` | Фон `Secondary` кнопки и вторичных интерактивных плашек |
| `action/secondary-hover` | `secondaryHover` | `#F3F5F8` | `#252C37` | Hover-состояние `Secondary` контролов |
| `action/secondary-pressed` | `secondaryPressed` | `#E8ECF2` | `#2D3644` | Pressed-состояние `Secondary` контролов и строк списков |
| `action/accent` | `accent` | `#E72B70` | `#F25C92` | Акцентный маркер (счётчик непрочитанных уведомлений, важная веха) |
| `action/accent-subtle` | `accentSubtle` | `#FDEAF1` | `#331724` | Подложка акцентного тега или рубрики внимания |
| `action/disabled` | `actionDisabled` | `#E2E5E9` | `#2A2F38` | Фон заблокированных кнопок, инпутов и переключателей |
| `focus/ring` | `focusRing` | `#005AAA` | `#5BA4F0` | Обводка клавиатурного и accessibility-фокуса (`2px`) |

### 2.2 Поверхности и фоны (`Background`, `Surface`, `Elevated`, `Subtle`, `Goal`, `Assistant`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (Figma Exact) | Dark Parity | Назначение |
| --- | --- | --- | --- | --- |
| `bg/page` | `background` | `#F7F8FA` | `#0F1216` | Базовый фон мобильного и веб-экрана |
| `bg/surface` | `surface` | `#FFFFFF` | `#171B22` | Карточки контента, `AppHeader`, `BottomNav`, поля ввода |
| `bg/elevated` | `surfaceElevated` | `#FFFFFF` | `#1E242E` | Поднятые оверлеи: `Modal`, `BottomSheet`, `Dropdown`, `Toast`, меню «Ещё» |
| `bg/subtle` | `surfaceSubtle` | `#F0F2F5` | `#1F242D` | Вторичные панели, `StatePanel` (`Loading`/`Skeleton`/`Disabled`/`Offline`), группировка |
| `bg/goal` | `surfaceGoal` | `#EDF1F6` | `#1B2330` | Блок текущей цели (`Current goal`), панель сравнения, операторский инфо-блок |
| `bg/assistant` | `surfaceAssistant` | `#202329` | `#12151B` | Контрастная карточка ИИ-навигатора «Нави» (`Assistant prompt`, с тонким бордером `#2B3342` в Dark) |
| `bg/scrim` | `scrim` | `rgba(15, 18, 22, 0.48)` | `rgba(0, 0, 0, 0.68)` | Затемнение фона под `Modal`, `Dialog` и `BottomSheet` |

### 2.3 Текст и иконки (`Text`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (Figma Exact) | Dark Parity | Контраст на `bg/surface` / Назначение |
| --- | --- | --- | --- | --- |
| `text/primary` | `textPrimary` | `#1B1D21` | `#F1F3F6` | `16.8:1` (L) / `15.1:1` (D) — заголовки, основной текст, значения полей |
| `text/secondary` | `textSecondary` | `#626974` | `#9CA4B0` | `5.4:1` (L) / `6.5:1` (D) — подписи, метаданные, неактивные табы, второстепенные иконки |
| `text/disabled` | `textDisabled` | `#7C838D` | `#636B78` | Текст и иконки неактивных (`disabled`) контролов и заблокированных шагов |
| `text/inverse` | `textInverse` | `#FFFFFF` | `#FFFFFF` | Текст и иконки на `action/primary`, `status/error` и `bg/assistant` |
| `text/inverse-muted` | `textInverseMuted` | `#C2C7D0` | `#B2B9C5` | Вторичный текст внутри карточки ИИ-навигатора `bg/assistant` (`>= 8.2:1`) |
| `text/link` | `textLink` | `#005AAA` | `#5BA4F0` | Инлайн-ссылки, действия «Сбросить», «Подробнее» (`>= 5.8:1`) |

### 2.4 Границы и разделители (`Border`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (Figma Exact) | Dark Parity | Назначение |
| --- | --- | --- | --- | --- |
| `border/subtle` | `border` | `#E1E5EA` | `#2B313C` | Стандартные разделители `1px`, обводка карточек, инпутов и `Secondary` кнопок |
| `border/strong` | `borderStrong` | `#C5CCD6` | `#3E4756` | Контрастная рамка невыбранных `Checkbox`/`Radio` (`>= 3:1`) и активных таблиц |
| `border/focus` | `borderFocus` | `#005AAA` | `#5BA4F0` | Рамка активного поля ввода (`2px`) |
| `border/error` | `borderError` | `#BA2830` | `#F0646C` | Рамка поля или рубрики с ошибкой валидации (`1.5px`–`2px`) |

### 2.5 Семантические статусы (`Success`, `Warning`, `Revision`, `Error`, `Info`)

| Семантический токен | TS-ключ (`theme.colors.*`) | Light (Figma Exact) | Dark Parity | Назначение |
| --- | --- | --- | --- | --- |
| `status/success` | `success` | `#137548` | `#34C07F` | Выполнено, принято, проходной балл «Выше ориентира» |
| `status/success-bg` | `successBg` | `#EAF5EF` | `#132B20` | Подложка успешного `StatePanel`, принятого статуса и `Toast` |
| `status/warning` | `warning` | `#945D00` | `#F5B742` | Внимание, ожидание проверки, балл «На границе ориентира», истекающий код |
| `status/warning-bg` | `warningBg` | `#FFF4DB` | `#2E2513` | Подложка состояний `NoAccess`, `Confirmation` и предупреждающих баннеров |
| `status/revision` | `revision` | `#AA2457` | `#E85B8E` | Статус «На доработку», метка операторского контура (`ПЛАТФОРМА / 01`) |
| `status/revision-bg` | `revisionBg` | `#FCEBF1` | `#2F1623` | Подложка возврата задания на доработку (`O19`, `S38`) |
| `status/error` | `error` | `#BA2830` | `#F0646C` | Ошибка валидации, сбой сети, отклонённая заявка, балл «Ниже ориентира» |
| `status/error-bg` | `errorBg` | `#FDECEE` | `#31181C` | Подложка `StatePanel` (`Error`, `ValidationError`) и деструктивных алертов |
| `status/info` | `info` | `#005AAA` | `#5BA4F0` | Информационный статус, активный шаг маршрута, проверка ИИ |
| `status/info-bg` | `infoBg` | `#EBF3FB` | `#15263B` | Подложка информационных уведомлений и подсказок |

### 2.6 Палитра диаграмм и визуализации данных (`Chart Palette` & `Progress Colors`)

Диаграммы навыков (`S21`, `S22`), шкалы калькулятора (`SE|calculator*`), аналитики рынка (`SE|careerMarket`), отчёта родителя (`P02`) и системной аналитики (`SystemAnalytics`) используют строго фиксированную палитру без кислотных оттенков:

| Токен | TS-ключ | Light | Dark | Применение |
| --- | --- | --- | --- | --- |
| `chart/primary` | `chartPrimary` | `#005AAA` | `#3B8CE0` | Основная серия данных (текущий профиль студента, целевой показатель) |
| `chart/secondary` | `chartSecondary` | `#8AA7C6` | `#5B7C9F` | Сравнительная серия (ориентир специальности, прошлый срез) |
| `chart/tertiary` | `chartTertiary` | `#2C3E55` | `#8FA8C8` | Третья серия в сравнении до 3 направлений (`SE|specialtyCompare`) |
| `chart/accent` | `chartAccent` | `#E72B70` | `#F25C92` | Точка фокуса, дефицит навыка или ключевой пик спроса |
| `chart/positive` | `chartPositive` | `#137548` | `#34C07F` | Зона «Выше ориентира» / подтверждённые поступления |
| `chart/caution` | `chartCaution` | `#C87D00` | `#F5B742` | Зона «На границе ориентира» / пограничный SLA |
| `chart/track` | `chartTrack` | `#DEE4ED` | `#28303D` | Незаполненный трек прогресс-баров, круговых шкал и полос `Skeleton` |
| `chart/grid` | `chartGrid` | `#E8ECF2` | `#232934` | Осевые линии и сетка графиков (`1px`, пунктир или сплошная) |
| `progress/active` | `progressActive` | `#005AAA` | `#3B8CE0` | Заполнение активного `LinearProgress` / `CircularProgress` (`1–99%`) |
| `progress/complete` | `progressComplete` | `#137548` | `#34C07F` | Заполнение завершённого прогресса (`100%`) |
| `progress/locked` | `progressLocked` | `#B8C0CC` | `#454E5C` | Индикатор заблокированного этапа |

### 2.7 Матрица интерактивных состояний (`Interactive States`)

| Состояние | Правило визуализации в Light | Правило визуализации в Dark |
| --- | --- | --- |
| **Normal (Default)** | Базовый токен поверхности и текста (`primary`, `surface`, `border`) | Базовый токен Dark (`#2E82D6`, `#171B22`, `#2B313C`) |
| **Hover (Web / Pointer)** | Сдвиг яркости на 1 шаг темнее (`primaryHover`, `secondaryHover`) | Сдвиг яркости на 1 шаг светлее (`#4494E4`, `#252C37`) |
| **Pressed (Mobile & Web)** | Токен `*Pressed` + лёгкий тактильный отклик (`opacity: 0.96` или `scale: 0.99` за `120ms`, без пружинного отскока) | Токен `*Pressed` (`#226BB5` / `#2D3644`), мгновенный визуальный отклик |
| **Focused (Keyboard / A11y)** | Внешнее кольцо `2px solid focusRing` (`#005AAA`) со смещением `2px` или рамка поля `2px` | Внешнее кольцо `2px solid focusRing` (`#5BA4F0`) |
| **Selected** | Фон `primarySubtle` (`#E6F0FA`) + рамка `1.5px primary` (`#005AAA`) + иконка `Check` | Фон `primarySubtle` (`#162942`) + рамка `1.5px` `#3B8CE0` + иконка `Check` |
| **Disabled** | Фон `actionDisabled` (`#E2E5E9`), текст `textDisabled` (`#7C838D`), `accessibilityState={{ disabled: true }}`, перехват нажатий отключён | Фон `actionDisabled` (`#2A2F38`), текст `textDisabled` (`#636B78`) |
| **Error** | Рамка `borderError` (`#BA2830`), подложка при необходимости `errorBg`, текстовое пояснение под полем с иконкой | Рамка `borderError` (`#F0646C`), подложка `errorBg` (`#31181C`) |

---

## 3. Архитектура темизации и переключение темы

- **Поддерживаемые режимы (`ThemePreference`):**
  1. `'system'` (**по умолчанию при первом запуске**) — реактивно следует системной настройке iOS / Android (`useColorScheme()`) или `prefers-color-scheme` в Web.
  2. `'light'` — принудительная светлая тема `Navigator v02 Light`.
  3. `'dark'` — принудительная тёмная тема `Navigator v02 Dark`.
- **Хранение и гидратация без мерцания:**
  - В `apps/mobile` выбранный режим сохраняется в `@react-native-async-storage/async-storage` по ключу `@career-nav/theme_preference` через `Zustand`-стор `useThemeStore`.
  - Чтение настройки выполняется на этапе инициализации приложения вместе с загрузкой шрифтов **до вызова `SplashScreen.hideAsync()`**, что полностью исключает вспышку неправильной темы при холодном старте.
  - Активная тема (`resolvedTheme: 'light' | 'dark'`) синхронно управляет:
    - `StatusBar` (`style="dark"` для Light, `style="light"` для Dark);
    - `NavigationContainer` (`theme` в `React Navigation v7`, чтобы во время swipe-back переходов не просвечивал белый фон в тёмной теме);
    - системным фоном корневого окна через `expo-system-ui` (`SystemUI.setBackgroundColorAsync`).
- **Доступность переключателя в UI:** выбор темы (`Системная` / `Светлая` / `Тёмная`) доступен в профиле/настройках всех 4 ролей, а также в гостевом меню настроек экрана.

---

## 4. Типографика (`Navigator v02`)

Шрифтовая пара объединяет геометрическую выразительность **Manrope** (заголовки, названия разделов, крупные числовые метрики) и безупречную экранную читаемость **Inter** (основной текст, формы, таблицы, подписи, кнопки).

- **Пакеты шрифтов (Expo):** `@expo-google-fonts/manrope` (`Manrope_600SemiBold`, `Manrope_700Bold`) и `@expo-google-fonts/inter` (`Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`).
- **Запреты:** веса `800`/`900` не используются; курсив для акцентов запрещён; `UPPERCASE` с широкой разрядкой не применяется в обычной навигации и заголовках (используется спокойный sentence case).

### 4.1 Шкала текстовых стилей

| Токен стиля | TS-ключ (`theme.typography.*`) | Семейство | Начертание | Размер / Интерлиньяж (px) | Трекинг (px) | Применение |
| --- | --- | --- | ---: | --- | ---: | --- |
| `Navigator v02 / Display` | `display` | Manrope | `700` (Bold) | `44 / 50` | `-0.62` | Hero-заголовки в Web и промо-экранах |
| `Navigator v02 / Goal` | `goal` | Manrope | `700` (Bold) | `32 / 38` | `-0.26` | Заголовок текущей карьерной цели |
| `Navigator v02 / Metric` | `metric` | Manrope | `600` (SemiBold) | `32 / 36` | `-0.32` | Крупные показатели (баллы, `%` совпадения, прогресс, SLA) |
| `Navigator v02 / Mobile title` | `mobileTitle` | Manrope | `700` (Bold) | `30 / 36` | `-0.30` | Главный заголовок мобильного экрана (`H1`) |
| `Navigator v02 / Section` | `section` | Manrope | `700` (Bold) | `24 / 30` | `-0.12` | Заголовок секции, модального окна или карточки формы (`H2`) |
| `Navigator v02 / Title` | `title` | Manrope | `600` (SemiBold) | `20 / 26` | `-0.06` | Заголовок карточки курса, специальности, вакансии (`H3`) |
| `Navigator v02 / Brand` | `brand` | Manrope | `700` (Bold) | `18 / 21` | `-0.07` | Заголовок экрана в мобильном `AppHeader` |
| `Navigator v02 / Body` | `body` | Inter | `400` (Regular) | `16 / 24` | `0` | Основной текст уроков, описаний, ввода в `Input` |
| `Navigator v02 / Body small` | `bodySmall` | Inter | `400` (Regular) | `14 / 20` | `0` | Вторичные описания карточек, комментарии ревьюера |
| `Navigator v02 / Label` | `label` | Inter | `500` (Medium) | `14 / 20` | `0` | Лейблы полей ввода, смысловые статусы, фильтры |
| `Navigator v02 / Action` | `action` | Inter | `600` (SemiBold) | `14 / 20` | `0` | Текст кнопок (`Button`), активных вкладок (`Tabs`) |
| `Navigator v02 / Caption` | `caption` | Inter | `500` (Medium) | `12 / 16` | `+0.01` | Хелперы полей, метаданные, коды ФГОС (`09.02.07`), даты |
| `Navigator v02 / Micro` | `micro` | Inter | `500` (Medium) | `11 / 14` | `+0.01` | Подписи иконок в `BottomNav` |
| `Navigator v02 / Numeric` | модификатор `tabular` | Manrope / Inter | `500–700` | наследует стиль | `0` | Обязательный `fontVariant: ['tabular-nums']` для всех цифр, баллов, таймеров, зарплат, дат и счётчиков |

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

### 5.2 Скругления (`Radii`)
- `radius/4` (`4px`): квадратный `Checkbox` (`20×20`).
- `radius/6` (`6px`): полосы `Skeleton`, компактные маркеры прогресса, мини-чипы навигации.
- `radius/10` (`10px`): все кнопки (`Button`), поля ввода (`Input`, `Select`, `Search`), сегментированные переключатели, `Toast`.
- `radius/16` (`16px`): контентные карточки (`Card`), `Current goal`, `Assistant prompt`, `StatePanel`, модальные окна (`Modal`), верхние углы `BottomSheet`.
- `radius/full` (`9999px`): только круглые радио-кнопки (`Radio`), трек `Switch`, круговой `Avatar` и круговые индикаторы прогресса.
- **Формула вложенных радиусов:** `innerRadius = Math.max(4, outerRadius - containerPadding)`.

### 5.3 Глубина и ступени поверхностей (`Elevation`)
- **Light Mode:** основное разделение достигается контрастом `bg/page` (`#F7F8FA`) и `bg/surface` (`#FFFFFF`) с тонкой обводкой `1px` `border/subtle` (`#E1E5EA`). Тени применяются только для плавающих слоёв:
  - `elevation/none`: обычные карточки и списки (только `1px` `border/subtle`).
  - `elevation/sm`: прилипающая нижняя панель CTA (`shadowColor: '#0F1216'`, `shadowOpacity: 0.06`, `shadowRadius: 8`, `shadowOffset: { width: 0, height: -2 }`, `elevation: 3`).
  - `elevation/overlay`: `Modal`, `BottomSheet`, `Toast`, `Tooltip` (`shadowOpacity: 0.14`, `shadowRadius: 20`, `shadowOffset: { width: 0, height: 8 }`, `elevation: 10`).
- **Dark Mode:** тяжёлые тёмные тени отключены (`elevation: 0` для карточек); глубина передаётся ступенями яркости поверхности (`#0F1216` → `#171B22` → `#1E242E`) и чёткой линией `1px` `border/subtle` (`#2B313C`).

### 5.4 Целевые размеры и зоны касания (`Touch Targets`)
- Минимальная физическая зона нажатия любого интерактивного элемента: **`44×44pt`**. Если визуальный размер элемента меньше (например, иконка закрытия `24×24` или чекбокс `20×20`), контейнер расширяется padding-ом или задаётся `hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}`.
- Высота `AppHeader`: `56px` (+ `insets.top` из `react-native-safe-area-context`).
- Высота кнопок `Button` и однострочных полей `Input` / `Select` / `Search`: фиксированный минимум `48px` (при увеличенном системном шрифте — `minHeight: 48`, растёт без обрезки текста).
- Высота `BottomNav`: `56px` контентная полоса + `insets.bottom` (`~80px` на iPhone 15/16 `393×852`).

---

## 6. Полный каталог компонентов UI Kit (`Navigator v02`)

Все примитивы располагаются в `apps/mobile/src/shared/ui/` (и зеркалируются в `apps/web/src/shared/ui/`), потребляют токены `@career-nav/design-tokens` и обязаны иметь модульные тесты в Light и Dark темах.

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
- **Дополнения:** в `Password` — встроенный `IconButton` `44×44pt` показа/скрытия пароля с `accessibilityLabel="Показать пароль"`; числовые поля (средний балл `S07`, баллы ЕГЭ/ОГЭ `SE|calculator`, код 2FA `OperatorLogin`) задают соответствующий `keyboardType`.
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
3. `AssistantPromptCard` (`Navigator / Assistant prompt`): тёмная карточка ИИ-навигатора «Нави» (`surfaceAssistant` `#202329` / `#12151B`, текст `textInverse` и `textInverseMuted`, кнопка быстрого диалога).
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
- **Визуал:** полосы с `radius/6` и карточки с `radius/16`, цвет трека `chartTrack` (`#DEE4ED` в Light / `#28303D` в Dark) на фоне `surface` / `surfaceSubtle`. Анимация — деликатное изменение `opacity` (`0.55 ↔ 1.0`, `1100ms`), которое **полностью останавливается** (`opacity: 0.8`) при включённом `Reduce Motion`.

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
- **`ChatMessage` (`53:43410`, `SE|aiChat`, `S39`, `O20`):** пузыри сообщений `User` (`primarySubtle` в Light / `#1C324E` в Dark, выравнивание вправо, `radius/16`), `Assistant` / `Teacher` (`surface` с `1px border` или карточка плана `surfaceGoal`, выравнивание влево), `Generating` (индикатор сборки плана «Нави» без навязчивого мигания, с кнопкой остановки генерации).

---

## 7. Сводная таблица проверки компонента перед коммитом

Каждый компонент UI Kit считается завершённым (`Done`) только при выполнении всех 6 условий:
1. Использует исключительно токены `@career-nav/design-tokens` (0 hex-строк и 0 магических отступов).
2. Корректно рендерится и проходит проверку контраста WCAG AA в **Light** и **Dark** темах.
3. Реализует все предусмотренные интерактивные состояния (`Normal`, `Pressed`, `Focused`, `Selected`, `Disabled`, `Error`, `Loading`).
4. Соблюдает зону нажатия `>= 44×44pt`, семантические роли `accessibilityRole` / `accessibilityState` и масштабирование шрифта.
5. Не содержит `any`, `@ts-ignore` и эмодзи-иконок.
6. Покрыт модульными тестами (`Jest` + `React Native Testing Library`) в обеих темах.
