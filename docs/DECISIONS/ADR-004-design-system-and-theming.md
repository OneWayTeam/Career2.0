# ADR-004: Shared Design Tokens & Navigator v02 Light/Dark Theme Engine

- **Status:** Accepted
- **Date:** 2026-12-04
- **Context:** По требованиям `FIGMA_DESIGN_AUDIT.md` и `ANTI_SLOP_RULES.md`, приложение обязано точно воспроизводить дизайн-систему `Navigator v02` (ГУАП: `#005AAA`, `#E72B70`, `#202329`, шрифты `Manrope` + `Inter`, 4px-сетка, 21 компонент, 12 состояний `StatePanel`) и поддерживать **строгий Light + Dark parity** с контрастностью >= WCAG AA без единого хардкодного hex-цвета в фича-экранах.

## Decision

1. Вынести все визуальные константы в пакет **`@career-nav/design-tokens`**:
   - 26 семантических цветовых токенов (`bg/page`, `bg/surface`, `bg/subtle`, `bg/goal`, `bg/assistant`, `action/*`, `text/*`, `border/subtle`, `status/*`, `chart/*`) в двух наборах: `lightTheme` (точные значения из Figma `ohznKR2wwoJZMHWuNwy5tW`) и `darkTheme` (проверенный Dark Parity с WCAG AA).
   - 13 типографических стилей (`Manrope` + `Inter`), spacing (`0..40` кратно 4), radii (`4, 6, 10, 16`), touch-targets (`44pt`/`48px`), кривые и длительности анимаций.
2. В `apps/mobile/src/theme/` реализовать `ThemeProvider` с поддержкой режимов `light | dark | system` (сохраняется в `AsyncStorage`, синхронизируется с `Appearance.getColorScheme()` и `expo-status-bar`) и хук `useTheme()`.
3. Для `apps/web` (Phase 4) те же токены компилируются в CSS Custom Properties (`data-theme="dark"`).
4. Настроить ESLint-правило, запрещающее литералы hex/rgb цветов внутри `src/features/**`.

## Alternatives Considered

1. **NativeWind / Tailwind-утилиты в RN:** усложняет строгий контроль над `Navigator v02` семантическими токенами и нативной производительностью `StyleSheet.create` на Expo SDK 53; при этом для Web в Phase 4 Tailwind v4 будет потреблять те же CSS-переменные из `@career-nav/design-tokens`.

## Consequences

- **Плюсы:** гарантированный Light/Dark parity с первого дня; нулевые расхождения с Figma; автоматическое предотвращение «визуального слопа» (градиентов, произвольных отступов, хардкодных цветов).
- **Минусы:** разработчики обязаны добавлять новые цвета/размеры сначала в `@career-nav/design-tokens`, а не локально в компонент.
