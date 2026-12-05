# Карьерный навигатор ГУАП — веб-приложение

Веб-приложение использует Vite, React и React Router. Общие пакеты подключаются из
корневого npm workspace. [WEB_ARCHITECTURE.md](../../docs/WEB_ARCHITECTURE.md)
содержит более ранний проект архитектуры на Next.js.

Из корня репозитория:

```sh
npm ci
npm run web:dev
npm run web:test
npm exec --workspace=@career-nav/web -- playwright install chromium
npm run web:e2e
npm run web:build
```

Слой `src/ui` экспортирует раскладку, общие компоненты и `useToast`. Точка входа
подключает `ThemeProvider`, `ToastProvider` и общие стили. Тема сохраняет в
`localStorage` выбранный режим. Vite добавляет палитру и настройку темы в HTML
перед запуском React. Логотип и фотографии используются из мобильного
приложения и входят в веб-сборку.

`npm run lint` проверяет весь `apps/web/src` на наличие эмодзи. Проверку можно
запустить отдельно командой `npm run lint:emoji --workspace=@career-nav/web`.
