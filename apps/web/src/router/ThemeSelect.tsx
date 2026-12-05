import { useTheme } from '@/theme/ThemeProvider';

export function ThemeSelect() {
  const { mode, setMode } = useTheme();
  return (
    <select
      className="ui-theme-select"
      aria-label="Цветовая тема"
      value={mode}
      onChange={(event) => {
        const value = event.currentTarget.value;
        if (value === 'system' || value === 'light' || value === 'dark') setMode(value);
      }}
    >
      <option value="system">Системная</option>
      <option value="light">Светлая</option>
      <option value="dark">Тёмная</option>
    </select>
  );
}
