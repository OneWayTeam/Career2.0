# Внешние интеграции (`hh.ru`, Email SMTP, Telegram, Push) — Career Navigator 2.0

> **Реализация:** [`apps/api/src/integrations/`](../../apps/api/src/integrations/), [`apps/api/src/modules/labor-market/`](../../apps/api/src/modules/labor-market/), [`apps/api/src/modules/notifications/`](../../apps/api/src/modules/notifications/)  
> **Связанные документы:** [QUEUES_AND_WORKERS.md](./QUEUES_AND_WORKERS.md), [AUTH_AND_RBAC.md](./AUTH_AND_RBAC.md), [ADR-B05](./ADR/ADR-B05-queues-storage-integrations.md).

---

## 1. Принципы отказоустойчивости внешних интеграций

Все внешние сетевые вызовы в Career Navigator 2.0 изолированы за адаптерами в `apps/api/src/integrations/*` и подчиняются трём правилам:
1. **Нулевая жёсткая зависимость пользовательских экранов от аптайма внешних сервисов:** аналитика рынка труда работает по региональным срезам `market_analytics_snapshots` с кэшированием в Redis, а каналы уведомлений деградируют без падения основного бизнес-действия.
2. **Строгие сетевые таймауты и ограниченные ретраи:** каждый `fetch` / TCP-сокет защищён `AbortController` или `socket.setTimeout`.
3. **Защита заголовков и маскирование ПДн в логах:** адреса получателей маскируются, заголовки писем очищаются от CRLF-инъекций.

---

## 2. Интеграция с рынком труда `hh.ru` (`HhAdapter`)

Реализована в [`apps/api/src/integrations/hh/hh.adapter.ts`](../../apps/api/src/integrations/hh/hh.adapter.ts) поверх официального публичного API `https://api.hh.ru/vacancies` (без скрейпинга HTML-страниц).

### 2.1 Требования протокола `hh.ru`, Rate-Limit и обработка ошибок

- **Обязательный идентификатор приложения (`User-Agent` / `HH-User-Agent`):** каждый запрос передаёт заголовок из `HH_API_USER_AGENT` (по умолчанию `CareerNavigatorGUAP/2.0 (career-nav@example.org)`), что соответствует требованиям публичного API HeadHunter.
- **Клиентский Rate-Limit Spacing:** метод `respectRateLimitSpacing()` выдерживает минимальный интервал **`200 мс`** (не более 5 запросов/сек) между последовательными обращениями к `api.hh.ru`.
- **Таймауты и обработка `429 / 5xx`:** таймаут запроса `5000 мс` (`AbortController`), до `2` повторных попыток с учётом заголовка `Retry-After` (ограниченного сверху `2000 мс`) либо экспоненциальной задержки `350 мс * 2^attempt`.
- **Нормализация данных (`normalizeMarketSample` + `normalizeRubSalary`):**
  - сопоставление регионов (`Санкт-Петербург`/`СПб` → `area=2`, `Москва` → `area=1`, `Россия` → `area=113`);
  - пересчёт зарплат `RUR`/`RUB` с поправкой `0.87` при `salary.gross === true` (приведение к сумме «на руки») для расчёта агрегированных медиан Junior/Middle;
  - извлечение ключевых навыков из `key_skills` либо словаря инженерных токенов (`TypeScript`, `Python`, `C++`, `SQL`, `Linux`, `Docker`, `STM32 / Embedded`, `SOC / SIEM` и др.).

### 2.2 Кэширование в PostgreSQL и автоматический Fallback

```mermaid
flowchart LR
    Cron["BullMQ Queue: labor-market-sync<br/>или POST /api/v1/market/sync"] --> HhAdapter["HhAdapter.fetchMarketDataWithFallback()"]
    HhAdapter -->|"GET https://api.hh.ru/vacancies"| HH["hh.ru Public API"]
    HH -->|"200 OK"| Upsert[("PostgreSQL:<br/>market_analytics_snapshots")]
    HH -.->|"Timeout / 429 / 5xx / Offline"| Fallback["loadPostgresSnapshotFallback()"]
    Fallback --> Upsert
```

При любой недоступности `api.hh.ru` метод `fetchMarketDataWithFallback()` перехватывает ошибку, логирует предупреждение и вызывает `loadPostgresSnapshotFallback()`, возвращая последний сохранённый региональный срез из `market_analytics_snapshots` и справочника `specialties` с явными признаками `source: 'POSTGRES_SNAPSHOT_FALLBACK'` и `isFallback: true`.

### 2.3 Открытый предпоступленческий обзор рынка труда

| Контур | Маршруты API | Кто имеет доступ | Что возвращается |
| --- | --- | --- | --- |
| **Предпоступленческая аналитика рынка труда** | `GET /api/v1/market/career-outlook` | **Публично / все школьники и абитуриенты** (`NOT_APPLIED`, `PENDING`, `ENROLLED`, гости) | Медианные зарплаты Junior/Middle, индекс востребованности, тренды спроса и топ навыков по специальности СПО Колледжа ГУАП (каталог вакансий работодателей отсутствует в платформе). |

---

## 3. Канал электронной почты (`EmailAdapter`)

Реализован в [`apps/api/src/integrations/email/email.adapter.ts`](../../apps/api/src/integrations/email/email.adapter.ts):
- **Без внешних тяжёлых зависимостей:** минимальный SMTP-клиент поверх нативного `node:net` с жёстким таймаутом сокета `3500 мс` и dot-stuffing тела письма.
- **Защита от SMTP Header Injection:** функция `stripHeaderInjection()` удаляет любые символы `\r` и `\n` из полей `To` и `Subject`.
- **Маскирование ПДн в логах:** метод `maskEmail()` приводит адрес к виду `s***@guap-demo.ru`.
- **Безопасный `console-fallback`:** если `SMTP_HOST` не настроен для боевой отправки (например, локальная разработка без Mailpit/SMTP или `NODE_ENV=test`) либо SMTP-сервер недоступен, адаптер не роняет бизнес-транзакцию, сохраняет запись в кольцевой буфер (до 200 сообщений) и возвращает `provider: 'console-fallback'`, `delivered: true`.

---

## 4. Интеграция с Telegram Bot API (`TelegramAdapter`)

Реализована в [`apps/api/src/integrations/telegram/telegram.adapter.ts`](../../apps/api/src/integrations/telegram/telegram.adapter.ts) и [`NotificationsService`](../../apps/api/src/modules/notifications/notifications.service.ts):
- Пользователь подключает свой чат вызовом `POST /api/v1/notifications/telegram/connect` (`{ chatId, username? }`). Привязка сохраняется в таблице `device_tokens` с префиксом `tg:<chatId>` и фиксируется в `audit_logs` (`TELEGRAM_CHANNEL_CONNECTED`).
- Доставка выполняется POST-запросом к `https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/sendMessage` с таймаутом `5000 мс` (`AbortController`), усечением текста до `4000` символов и отключённым предпросмотром ссылок (`disable_web_page_preview: true`).
- Если переменная `TELEGRAM_BOT_TOKEN` пуста (локальная среда без бота), адаптер работает в режиме `provider: 'noop-fallback'`.

---

## 5. Push-подписки и маршрутизация внешних каналов уведомлений

- Мобильные и веб-клиенты регистрируют токены устройств через `POST /api/v1/notifications/push-subscriptions` (`platform: 'IOS' | 'ANDROID' | 'WEB'`), которые идемпотентно сохраняются в `device_tokens` (`UNIQUE(user_id, token)`).
- При создании любого уведомления (`NotificationsService.createNotificationAndEnqueue`) запись сначала гарантированно сохраняется в PostgreSQL (`notifications`), а внешняя доставка выносится в очередь BullMQ `notifications` (`NotificationsProcessor` → `deliverExternalChannels`):
  1. Проверяется, что пользователь не удалён (`deletedAt === null`) и соответствующая категория (`LEARNING`, `ADMISSION`, `PARENT_CONSENT`, `SYSTEM`) разрешена в `notification_preferences`.
  2. При `emailEnabled = true` вызывается `EmailAdapter.sendEmail()`.
  3. Для всех токенов `tg:*` вызывается `TelegramAdapter.sendMessage()`.
  4. При `pushEnabled = true` учитываются активные мобильные push-токены (`EXPO_PUSH_ACCESS_TOKEN`).
  5. Итог доставки фиксируется в `audit_logs` (`action = 'NOTIFICATION_CHANNELS_DELIVERED'`).
