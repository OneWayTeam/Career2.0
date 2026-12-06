# Anti-Slop Rules — Career Navigator 2.0 (Карьерный навигатор ГУАП)

> Built for **Career Navigator 2.0** (`apps/mobile` React Native + Expo, `apps/web` Next.js + React, TypeScript + GUAP identity).
> Incorporates design craft principles adapted from [unslop](https://heydamir.design/unslop) by Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), licensed under CC BY 4.0, combined with Career Navigator 2.0 engineering and product standards.

---

## 1. Product Direction

Every screen and component must reinforce a single, recognizable product identity rather than a generic template.

- **Product:** Career & admission navigation ecosystem for GUAP (ГУАП) applicants, parents, educational organizations, and platform operators — connecting adaptive diagnostics, online professional trials, СПО specialty matching, college GPA admission calculation, and AI guidance («Нави») in one cross-platform product.
- **Character:** Structured, clear, grounded, modern-academic (never "flashy AI startup" or sterile boilerplate).
- **World:** Aerospace & engineering university clarity — crisp surfaces, deliberate hierarchy, tabular precision, and GUAP brand accents extracted directly from the Figma design system (`ohznKR2wwoJZMHWuNwy5tW`).
- **Moments:** One or two focal points per screen that earn visual richness — e.g., diagnostic match-score radar, СПО GPA chance gauge, roadmap progress path, or trial review rubric. Surrounding chrome stays quiet.
- **Signature:** Consistent GUAP brand tokens and structured academic/career metadata (institute, graduation year, competency tags, clear status badges) used purposefully and nowhere as filler.

> **Template Check:** If you replaced «ГУАП» with a random company name and swapped the copy, would the screen look like any generic AI-generated app? If yes, push domain specificity harder in layout, hierarchy, copy, and data density.

---

## 2. Visual Anti-Slop Rules

### 2.1 Spacing & Layout Grid
- **Strict 4px scale:** All margins, paddings, gaps, and control heights use multiples of `4` (`4, 8, 12, 16, 20, 24, 32, 40, 48`). A `2px` step is permitted only for micro-nudges inside compact controls. Zero arbitrary magic values (`11px`, `13px`, `19px`).
- **Grouping by proximity:** Space inside a logical group is strictly smaller than space between groups. Section headers sit closer to their own items than to the preceding section.
- **Alignment:** Icons sit in a consistent column width, labels start on one vertical line, and trailing figures/chevrons align cleanly on the right.
- **Mobile ergonomics:** Interactive touch targets are at least `44x44pt` (hitSlop allowed for compact icons). Respect safe areas (`react-native-safe-area-context`) on every screen, modal, and bottom sheet.
- **No endless identical cards:** Never stack 10 identical bordered cards with the exact same layout. Vary visual rhythm by content type: compact metric strips, hairline-separated lists, featured hero/action cards, grouped settings rows, and detail sheets.

### 2.2 Color, Surfaces & Theme Parity
- **Strict Light + Dark parity:** Every screen, component, chart, icon, and illustration must work in both Light and Dark themes from day one. All colors come exclusively from semantic theme tokens (`background`, `surface`, `surfaceElevated`, `border`, `textPrimary`, `textSecondary`, `textMuted`, `accent`, `success`, `warning`, `error`). Zero hardcoded hex values inside feature components.
- **Quiet chrome, focused accent:** Use one neutral ramp for surfaces and borders, three text roles (`primary`, `secondary`, `muted`), and the GUAP brand accent sparingly (primary CTA, active tab/selection, key metric).
- **No gradient/glow slop:**
  - No hue-to-hue gradients on backgrounds, cards, buttons, or tab bars (unless explicitly mandated by a verified Figma brand asset).
  - No gradient text in headings or numbers.
  - No colored glows, neon borders, radial color washes, or blurred decorative blobs behind content.
  - No fake glassmorphism cards with white inner highlights and colored shadows.
- **Depth & borders:** Use subtle hairlines (`StyleSheet.hairlineWidth` or `1px` at 6–10% opacity) and clean surface elevation steps. On Dark theme, prefer surface steps and hairlines over heavy drop shadows.
- **Contrast:** All body text and controls meet WCAG AA (>= 4.5:1 for normal text, >= 3:1 for large text and UI components) in both Light and Dark modes.

### 2.3 Icons & Visual Assets
- **Zero emoji as UI icons:** Never use emoji (`🏠`, `🚀`, `🔥`, `✨`, `👋`, `💼`, `📊`) as navigation icons, list bullets, tab labels, status indicators, or decorative badges.
- **Single icon system:** Use one consistent line icon set matching Figma (e.g., Lucide / exported Figma SVGs) with unified size (`16`, `20`, `24`) and stroke width (`1.5`–`1.75`).
- **Semantic icon tinting:** Icons inherit their text role color (`textPrimary`, `textSecondary`, `textMuted`, or `accent` when active). Do not assign random rainbow colors to every icon in a list.
- **Real visuals only:** No glossy 3D blobs, stock robots, glowing brains, or sparkle (`✨`) icons for search/recommendations.

### 2.4 Typography
- **Brand type scale:** Use the typography scale defined in Figma tokens. Stick to weights `400` and `500` (`600` for rare emphasis). Avoid `800`/`900` ultra-bold headings.
- **Hierarchy via size and color:** Do not rely on heavy bolding or ALL CAPS everywhere.
- **Sentence case:** Avoid `UPPERCASE` labels with wide letter-spacing (`NAVIGATION`, `SPECIALTIES`). Use natural Russian/English sentence case.
- **Tabular numbers:** All numeric metrics, salaries, dates, counts, and percentages must use tabular figures (`fontVariant: ['tabular-nums']`) and consistent formatting across the screen.
- **Readability:** No negative letter-spacing on small text (`<= 14px`). No italics for emphasis.

### 2.5 Radii & Details
- **Nested radius math:** `innerRadius = max(4, outerRadius - padding)`. Not everything is a full pill (`9999`). Use deliberate radii from `@career-nav/design-tokens` (`xs: 4`, `sm: 8`, `md: 12` for inputs/buttons, `lg: 16` for cards/modals/sheets).
- **Clean data display:** Stat blocks show label, figure, and meaningful context (e.g., `+3 за неделю`). Do not stuff sparklines or mini-bars into every stat card as decoration.
- **Active/pressed states:** Subtle surface tint or hairline highlight on press/selection — never oversized scale bounces or glowing borders.

### 2.6 Copy & Domain Realism
- **Plain, specific Russian copy:** Headlines name the screen or context directly («Специальности СПО», «Калькулятор аттестата», «Онлайн-профпробы»), not greeting slop («С возвращением, Иван! 👋»).
- **No exclamation marks or hype:** No `!` or `!!` in UI labels, no «Революционный», «Магия», «AI-powered», «New ✨», «Beta 🚀».
- **Concise labels & placeholders:** `Поиск` instead of `Ищите что угодно...`. No trailing periods on headings, buttons, or short labels.
- **Realistic GUAP data:** Mock and seed data must reflect real GUAP / Колледж ГУАП СПО context (institutes, СПО specialties, certificate GPA `3.00–5.00` for 9/11 grades on budget/contract, plausible Saint Petersburg trial courses and admission quotas; СПО-only admission model). Zero `Lorem ipsum`, `[X]`, or `123,456`.

### 2.7 Motion
- **Purposeful only:** Animate `transform` and `opacity` (via `react-native-reanimated` or native driver). Never animate layout properties (`width`, `height`, `margin`, `padding`, `top`, `left`).
- **No looping/distracting motion:** No `pulse`/`ping` animations on non-live elements, no floating parallax, no bouncy overshoot springs on standard navigation or buttons.
- **Consistent curve & duration:** One ease-out curve and compact durations (`120–180ms` for press/state feedback, `200–280ms` for transitions/sheets).
- **Accessibility:** Respect system Reduced Motion (`AccessibilityInfo.isReduceMotionEnabled`).

### 2.8 Web Landing Anti-Slop (запрещённые шаблонные паттерны)
Зафиксировано по итогам визуального разбора шаблонных/AI-сгенерированных антипаттернов для `apps/web`:
- **Никаких плавающих капсул-кикеров с разделителями:** Запрещены закруглённые полупрозрачные «таблетки» над заголовками в стиле `Колледж СПО ГУАП · Навигатор 2.0`.
- **Никаких нумерованных ALL CAPS отбивок секций:** Запрещены шаблонные отбивки вроде `02 / ПРОБЛЕМА И ИДЕЯ ПРОЕКТА`, `03 / ВОЗМОЖНОСТИ ПЛАТФОРМЫ` на пустых однотонных отступах между блоками.
- **Никаких декоративных белых пилюль-подписей с иконками:** Запрещены округлые белые плашки вроде `Адаптивная ветвящаяся модель` под/поверх фото.
- **Никаких россыпей обведённых микро-тегов:** Запрещены наборы равнозначных тёмных/светлых чипов вроде `Онлайн-тренажёры 24/7`, `Очные смены в Колледже ГУАП`, `Комментарий рецензента`.
- **Никаких цветных пилюль для кодов и пунктов меню:** Коды специальностей (`09.02.07`) и ссылки не оформляются в виде мягких голубых «конфетных» бейджей; используются чистая табличная типографика и сдержанные текстовые акценты.
- **Никаких фальшивых окон браузера и псевдо-скриншотов дашбордов:** Запрещено вставлять нарисованные окна с тремя точками или фейковые интерфейсы вместо живого визуального повествования.
- **Никакого шаблонного верхнего хедера на сторителлинг-лендинге:** Запрещена стандартная связка «логотип слева + ссылки по центру + CTA справа» поверх скролл-истории. Допускается минимальная контекстная кнопка «Войти», плавно скрывающаяся во время прокрутки и возвращающаяся при её остановке.
- **Органичная интеграция фотографий:** Фотографии включаются в поток через маски, обрезку, масштабирование и скролл-трансформации как часть единой сцены, а не как одинаковые прямоугольные карточки или разрозненные баннеры.

---

## 3. Code & Architecture Anti-Slop Rules

### 3.1 TypeScript Strictness
- **Zero `any`:** `strict: true` in `tsconfig.json`. Never use `any`, implicit `any`, or unsafe `as unknown as T` casts to silence compiler errors.
- **Zero unverified suppressions:** `@ts-ignore` is forbidden. `@ts-expect-error` requires an inline explanation and issue reference.
- **Boundary validation:** Validate external API responses, deep-link params, and form payloads with schema validation (e.g., Zod) rather than blind type assertions.
- **Explicit domain models:** Keep shared entities (`Specialty`, `TrialCourse`, `DiagnosticAttempt`, `AdmissionCalculation`, `EnrollmentRequest`, `UserRole`, etc.) in typed domain modules, never scattered ad-hoc inline object shapes.

### 3.2 Component & Styling Discipline
- **Design tokens only:** Components read spacing, colors, radii, and typography from the theme system. No inline magic numbers or hardcoded colors.
- **Clean separation of concerns:**
  - Reusable primitives (`Button`, `Text`, `Surface`, `Input`, `Badge`, `EmptyState`, `Skeleton`) live in the shared UI layer.
  - Feature screens compose primitives and hooks — never embed raw `fetch` calls, token storage, or complex business rules inside render functions.
- **No copy-paste bloat:** Extract repeated UI patterns into parameterized components rather than duplicating 200-line screen files.

### 3.3 React Native & Expo Performance
- **Lists:** Use `FlashList` or properly configured `FlatList` (`keyExtractor`, stable item references, memoized row components) for dynamic feeds. Never render long scrollable lists with `.map()` inside a `ScrollView`.
- **Images:** Use `expo-image` with explicit dimensions, caching, and clean fallback placeholders.
- **Effects & state:** Avoid redundant `useEffect` chains for derived state; compute derived values directly or with `useMemo` when measured.
- **Platform hygiene:** Handle Android back button, keyboard avoidance (`KeyboardAvoidingView` / `react-native-keyboard-controller`), and status bar contrast cleanly on both iOS and Android.

### 3.4 Quality Gates
Before any commit or PR is considered complete:
1. `tsc --noEmit` passes with 0 errors.
2. Linter (`eslint`) and formatter (`prettier`) pass with 0 errors.
3. Unit / component tests (`Jest` + React Native Testing Library for `apps/mobile`; `Vitest` + React Testing Library + `Playwright` for `apps/web`) pass for modified logic and critical UI flows.

---

## 4. Product & UX Anti-Slop Rules

- **Zero dead buttons or fake flows:** Every visible button, tab, filter chip, and link must trigger a real action or navigation. Never ship inert buttons that do nothing on press or open empty `"TODO"` screens.
- **All 5 UI states required on every data-driven screen:**
  1. **Loading:** Structural skeleton matching the real layout (not just a centered spinner on a blank page).
  2. **Populated:** Real hierarchy and realistic content density.
  3. **Empty:** Clear explanation + primary action to resolve the empty state.
  4. **Error:** Plain-language error message + working Retry action.
  5. **Offline / Stale (where applicable):** Non-intrusive banner or cached view indicator.
- **Role-scoped UX:** Student, Parent, Organization (5 sub-roles), and Platform Admin flows must strictly expose only actions relevant to the active role.
- **Figma fidelity:** Implement exact hierarchy, spacing, tokens, and states from `docs/FIGMA_SCREEN_INVENTORY.md` once extracted via Figma MCP — never improvise divergent layouts when an approved Figma node exists.

---

## 5. Pre-Merge Anti-Slop Checklist

- [ ] Matches Figma node specification (tokens, hierarchy, layout) for the target screen
- [ ] Verified in both **Light** and **Dark** themes with WCAG AA contrast
- [ ] All spacing on 4px grid; touch targets >= 44x44pt; safe areas handled
- [ ] Zero emoji used as UI icons; single consistent icon set and stroke
- [ ] Zero hue gradients, glows, neon borders, or decorative blobs
- [ ] **Web Landing:** Zero pill eyebrow tags, zero ALL CAPS numbered section kickers, zero fake browser/dashboard mockups, zero repetitive uniform cards, and single continuous scroll story without a traditional fixed navbar
- [ ] Sentence case copy, no exclamation marks, no hype words, tabular numbers
- [ ] Zero `any`, zero `@ts-ignore`, `tsc --noEmit` and lint pass cleanly
- [ ] Zero dead buttons; Loading, Empty, Error, and Populated states implemented
- [ ] Passes the **Template Check** (unmistakably Career Navigator 2.0 / ГУАП)
