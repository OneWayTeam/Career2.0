import type { Plugin } from 'vite';
import {
  darkColors,
  lightColors,
  motion,
  radii,
  spacing,
  touchTargets,
  typography,
} from '../../packages/design-tokens/src';
import { DARK_THEME_QUERY, THEME_STORAGE_KEY } from './src/theme/preference';

function toKebabCase(name: string) {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function variables(group: string, values: Record<string, string>) {
  return Object.entries(values)
    .map(([name, value]) => `--cn-${group}${toKebabCase(name)}:${value};`)
    .join('');
}

function dimensions(group: string, values: Record<string, number>, unit = 'px') {
  return variables(
    group,
    Object.fromEntries(Object.entries(values).map(([name, value]) => [name, `${value}${unit}`])),
  );
}

const typeVariables = Object.entries(typography)
  .map(([name, style]) => {
    const family = style.fontFamily.split('_')[0];
    const tracking = style.fontSize <= 14 ? Math.max(0, style.letterSpacing) : style.letterSpacing;
    return variables(`type-${toKebabCase(name)}-`, {
      font: `${style.fontWeight} ${style.fontSize}px/${style.lineHeight}px ${family}, system-ui, sans-serif`,
      tracking: `${tracking}px`,
    });
  })
  .join('');

const light = variables('', { ...lightColors, onPrimary: lightColors.textInverse });
const dark = variables('', { ...darkColors, onPrimary: lightColors.textPrimary });
const dimensionsAndType =
  dimensions('space-', spacing) +
  dimensions('radius-', radii) +
  dimensions('control-', {
    minSize: touchTargets.minSize,
    buttonHeight: touchTargets.buttonMinHeight,
    inputHeight: touchTargets.inputMinHeight,
    headerHeight: touchTargets.headerHeight,
  }) +
  dimensions(
    'duration-',
    {
      press: motion.pressDurationMs,
      sheet: motion.sheetDurationMs,
    },
    'ms',
  ) +
  typeVariables;

export function themeHtml(): Plugin {
  return {
    name: 'career-nav-theme',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const theme = `
          <script>
            (() => {
              let mode;
              try { mode = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}); } catch {}
              document.documentElement.dataset.theme = mode === 'light' || mode === 'dark'
                ? mode
                : matchMedia(${JSON.stringify(DARK_THEME_QUERY)}).matches ? 'dark' : 'light';
            })();
          </script>
          <style>
            :root { color-scheme: light; ${light}${dimensionsAndType} }
            @media ${DARK_THEME_QUERY} {
              :root:not([data-theme]) { color-scheme: dark; ${dark} }
            }
            :root[data-theme="dark"] { color-scheme: dark; ${dark} }
            html { background: var(--cn-background); color: var(--cn-text-primary); }
          </style>
        `;
        // Keep the UTF-8 declaration ahead of the generated stylesheet.
        return html.replace(/<meta charset="UTF-8"\s*\/?>/i, (charset) => charset + theme);
      },
    },
  };
}
