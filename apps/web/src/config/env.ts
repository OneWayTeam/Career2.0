export const env = {
  apiUrl:
    import.meta.env.VITE_API_URL ??
    (import.meta.env.DEV ? `http://${window.location.hostname}:3000/api/v1` : '/api/v1'),
  dataSource: import.meta.env.VITE_DATA_SOURCE === 'mock' ? ('mock' as const) : ('api' as const),
  appName: import.meta.env.VITE_APP_NAME ?? 'Карьерный навигатор ГУАП',
} as const;
