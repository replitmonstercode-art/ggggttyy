# Карта проекта — ATLANTIC PAYMENTS

> Обновлено: 28 октября 2026 г.
> Использовать как первичный навигатор при любой последующей задаче. Сначала искать здесь нужный слой и файл; читать сам файл полностью только перед изменением или если описание устарело.

## 1. Назначение сайта

**ATLANTIC PAYMENTS** — кабинет трейдера P2P-платёжной платформы. Он предназначен для работы с входящими ордерами, реквизитами/картами, рабочим и страховым балансом, выводом USDT, апелляциями, терминалами, уведомлениями и безопасностью аккаунта. Также в коде есть отдельные кабинеты мерчанта, администратора и владельца платформы.

Ключевые бизнес-правила текущего тестового варианта:

- курс: **1 USDT = 88,5 ₽**;
- страховой депозит: **1 000 USDT = 88 500 ₽**;
- прибыль ордера считается по выбранному способу оплаты: «Карты РФ» — 10%, СБП — 12%, мобильные операторы — 17%;
- обычная (недоверенная) сессия ограничена 24 часами; доверенное устройство — 30 днями в локальном preview;
- 2FA реализована как TOTP, совместима с Google Authenticator и аналогами;
- preview работает только локально на `127.0.0.1` и содержит демонстрационные данные.

## 2. Быстрая архитектурная схема

```text
React / TypeScript UI (src/)
  ├─ маршрутизация и роли: App.tsx
  ├─ страницы трейдера, администратора, мерчанта и владельца
  ├─ общий layout / store / UI-компоненты
  └─ fetch к /api/*

Express API (server/)
  ├─ server/index.ts — основной API, авторизация, безопасность
  ├─ server/main.ts — альтернативный/устаревший запуск с owner panel
  └─ routes/, services/, db/ — модульные маршруты и PostgreSQL-слой

Preview
  ├─ vite.config.ts — Vite + локальный demo API для dev-режима
  └─ C:\Users\friike\Documents\Codex\2026-09-08\ds\local-preview-server.cjs
     — автономный статический preview с demo API, когда Vite недоступен.
```

## 3. Правила работы с этой картой

1. Ищите страницу или API сначала в разделах 5–7.
2. Не редактируйте `node_modules/` или `dist/`: это результат установки/сборки.
3. При добавлении, удалении или существенном изменении файла обновляйте эту карту в том же изменении.
4. `server/index.ts` и `server/main.ts` — разные серверные реализации. Для обычного API ориентироваться на `server/index.ts`; не переносить маршруты между ними без явной задачи.
5. Локальные тестовые токены и пароли не переносить в production.

### Правила интерфейса и быстрый поиск

- Единое отображаемое название — **ATLANTIC PAYMENTS**. Историческое имя папки проекта, существующие API-пути и ключи хранилища не переименовывать ради оформления.
- Основная палитра: белый `#ffffff`, светло-серые поверхности `#edf1f5`, фон кабинетов `#edf0f4`, единый сине-голубой акцент Atlantic `#0072b1`. Основной текст `#172233`, второстепенный `#465568`, приглушённый `#58697d`; границы `#d0d9e3` и лёгкие тени отделяют белые карточки. Статусы используют небольшие красные/зелёные/янтарные акценты.
- Шрифт **Inter Variable** загружается локально из `@fontsource-variable/inter` через импорт в `src/index.css`; числа имеют одинаковую ширину (`tabular-nums`). Глобальные стили и адаптив находятся в этом же файле.
- Логотип на входе и в меню — исходное изображение через `src/components/BrandLogo.tsx`; CSS-фильтр и `mix-blend-mode: multiply` адаптируют цвета для белой темы, сохраняя исходник и его расположение. Варианты компонента: `login`, `sidebar`, `compact`, `mark`.
- Поля нового входа пустые. Демонстрационные учётные данные остаются только способом входа в локальный preview, без программного предзаполнения формы.
- Терминалы и платёжные устройства объединены в `/terminals` и общий `PlatformStore`. Старый адрес `/devices` перенаправляет на `/terminals`; доверенные устройства входа по-прежнему находятся в «Безопасности» и имеют другое назначение.
- Главная доступна по нажатию на логотип. Основное меню содержит «Пополнить», «Баланс», «Ордеры», «Реквизиты», «Терминалы», «Настройки»; дополнительные разделы и выход находятся на отдельной странице `/settings`. На среднем экране остаётся панель с иконками, на телефоне — шесть иконок снизу и логотип сверху. Выдвижное меню отсутствует.
- Во вкладке «Баланс» данные `/api/balance` показываются в рублях с эквивалентом в USDT под каждой суммой. Курс 1 USDT = 88,5 ₽ выводится отдельно после балансов. Главная не дублирует балансы, число активных карт и управление трафиком; трафик находится в боковом меню.
- Store загружает, добавляет и удаляет терминалы через существующий `/api/devices`. Демонстрационный режим включается только при известном ответе локального preview. Редактирование доступно в демо; реальный сервер пока не имеет маршрута изменения/переключения терминала, ошибки API показываются пользователю.
- Ссылка APK настраивается через `VITE_TERMINAL_APK_URL` перед сборкой. Если адрес не задан, скачивание недоступно; QR строится локально библиотекой `qrcode` из заданного адреса. Старый домен загрузки не используется.

## 4. Полная иерархия поддерживаемых файлов

Корень проекта: `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0`

```text
Atlantic payments 1.0/
├─ .env.local (приватный локальный файл; не коммитить)
├─ .gitignore
├─ PROJECT_MAP.md
├─ drizzle.config.ts
├─ index.html
├─ package.json
├─ package-lock.json
├─ pnpm-lock.yaml
├─ pnpm-workspace.yaml
├─ postcss.config.js
├─ replit.nix
├─ tailwind.config.js
├─ tsconfig.json
├─ vite.config.ts
├─ public/
│  └─ brand/
│     └─ atlantic-payments-logo.png
├─ src/
│  ├─ App.tsx
│  ├─ index.css
│  ├─ main.tsx
│  ├─ vite-env.d.ts
│  ├─ components/
│  │  ├─ AppLayout.tsx
│  │  ├─ BrandLogo.tsx
│  │  ├─ ConfirmDialog.tsx
│  │  ├─ EmptyState.tsx
│  │  ├─ SettingsPage.tsx
│  │  ├─ Toast.tsx
│  │  └─ ui/
│  │     ├─ badge.tsx
│  │     ├─ card.tsx
│  │     └─ skeleton.tsx
│  ├─ context/
│  │  └─ PlatformStore.tsx
│  ├─ lib/
│  │  ├─ api.ts
│  │  └─ auth.ts
│  └─ pages/
│     ├─ admin/
│     │  ├─ AdminDashboard.tsx
│     │  └─ AdminLogin.tsx
│     ├─ merchant/
│     │  ├─ MerchantDashboard.tsx
│     │  └─ MerchantLogin.tsx
│     ├─ ApiKeys.tsx
│     ├─ AuditLogs.tsx
│     ├─ Counterparties.tsx
│     ├─ Dashboard.tsx
│     ├─ Devices.tsx
│     ├─ Disputes.tsx
│     ├─ DownloadApk.tsx
│     ├─ Exchange.tsx
│     ├─ FAQ.tsx
│     ├─ Login.tsx
│     ├─ MyCards.tsx
│     ├─ Notifications.tsx
│     ├─ Orders.tsx
│     ├─ OwnerPanel.tsx
│     ├─ PaymentMethods.tsx
│     ├─ Profile.tsx
│     ├─ Reports.tsx
│     ├─ Security.tsx
│     ├─ Settings.tsx
│     ├─ Support.tsx
│     ├─ Terminals.tsx
│     └─ Wallet.tsx
└─ server/
   ├─ demoRoles.ts
   ├─ db.ts
   ├─ index.ts
   ├─ main.ts
   ├─ tsconfig.json
   ├─ lib/
   │  └─ logger.ts
   ├─ middlewares/
   │  └─ requireAuth.ts
   ├─ routes/
   │  ├─ apiKeys.ts
   │  ├─ auditLogs.ts
   │  ├─ auth.ts
   │  ├─ cards.ts
   │  ├─ mobile.ts
   │  ├─ orders.ts
   │  ├─ stats.ts
   │  └─ traders.ts
   ├─ services/
   │  ├─ cardSelector.ts
   │  └─ telegramNotifier.ts
   └─ db/
      ├─ index.ts
      ├─ schema/
      │  └─ index.ts
      └─ migrations/
         ├─ 001_initial.sql
         └─ db/migrations/db/migrations/002_add_users_and_sessions.sql
```

## 5. Корневые файлы: абсолютный путь и назначение

| Файл | Описание |
|---|---|
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\package.json` | Зависимости и команды: dev, server, client, build, preview, db:push. Локальный шрифт — `@fontsource-variable/inter`, генерация QR — `qrcode`. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\package-lock.json` | Lock-файл npm; не редактировать вручную. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\pnpm-lock.yaml` | Lock-файл pnpm; актуальный для установленного окружения. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\pnpm-workspace.yaml` | Настройка pnpm workspace. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\vite.config.ts` | Vite, React-плагин и локальный loopback-only demo API: вход, баланс, трафик, ордера, TOTP, уведомления и устройства. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\tsconfig.json` | Настройки компиляции фронтенда и алиас `@`. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\tailwind.config.js` | Общие токены белой палитры: `surface`, `subtle`, `ink`, `body`, `secondary`, `muted`, `line`, `brand`; состояния наведения и статусов, шрифты и сканируемые пути UI. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\postcss.config.js` | PostCSS/Tailwind pipeline. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\drizzle.config.ts` | Конфигурация Drizzle/схемы PostgreSQL. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\index.html` | HTML-точка входа Vite; название вкладки ATLANTIC PAYMENTS, описание сайта, viewport и theme-color. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\replit.nix` | Конфигурация окружения Replit. |

## 6. Фронтенд: абсолютный путь и назначение

### Вход, маршрутизация, общее состояние

| Файл | Описание |
|---|---|
| `src/main.tsx` | Инициализирует React, подключает глобальные стили, устанавливает общую светлую тему и ToastProvider. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\vite-env.d.ts` | Типы Vite client для `import.meta.env` и настроек фронтенда, включая URL загрузки APK. |
| `src/App.tsx` | Все маршруты Wouter; защита ролей L1/trader, M/merchant, L2/L3/admin; проверка срока сессии. Событие смены авторизации заставляет сразу показать главную после входа даже при входе с адреса `/dashboard`. |
| `src/index.css` | Общая белая визуальная система и CSS-переменные палитры, Inter Variable и табличные цифры, адаптация цветов логотипа, адаптив меню/страниц/форм/модальных окон и доступный фокус. |
| `src/context/PlatformStore.tsx` | Общий React context для карт/реквизитов и платёжных терминалов/устройств; источник данных единого экрана «Терминалы» и виджетов кабинета. |
| `src/lib/api.ts` | Обёртка fetch: заголовок `x-session-token` и типизированные вызовы API. |
| `src/lib/auth.ts` | Сохраняет сессию, очищает токены предыдущей роли, выбирает кабинет по роли сервера, выполняет выход и проверки роли. |

### Общие компоненты

| Файл | Описание |
|---|---|
| `src/components/AppLayout.tsx` | Общий каркас кабинета: полное боковое меню, компактная боковая панель или шесть нижних кнопок, логотип-ссылка на главную, трафик, переход к пополнению, таймер сессии и выход. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\BrandLogo.tsx` | Единое отображение исходного изображения ATLANTIC PAYMENTS на входе и в меню; варианты `login`, `sidebar`, `compact`, `mark` (одна буква A), смешивание с фоном задаётся в CSS. |
| `src/components/Toast.tsx` | Контекст и UI всплывающих уведомлений. |
| `src/components/ConfirmDialog.tsx` | Повторно используемое модальное подтверждение действий. |
| `src/components/EmptyState.tsx` | Пустое состояние списков. |
| `src/components/ui/badge.tsx` | Базовый UI badge. |
| `src/components/ui/card.tsx` | Базовые UI card, header, title, content. |
| `src/components/ui/skeleton.tsx` | Базовый skeleton для загрузки. |

### Страницы трейдера

| Файл | Описание |
|---|---|
| `src/pages/Login.tsx` | Общий вход на `/` и `/admin`: логин/пароль/токен, устройство и 2FA. Роль из API определяет переход: трейдер → `/dashboard`, админ L2/L3 → `/admin/dashboard`; сохранение сессии через `auth.setSession`. |
| `src/pages/Dashboard.tsx` | Главная трейдера: статистика прибыли и ордеров, терминалы, последние ордера, прибыль по методу оплаты. |
| `src/pages/Orders.tsx` | Список и фильтры ордеров. |
| `src/pages/MyCards.tsx` | Управление реквизитами, лимитами и перечнями банков/методов. |
| `src/pages/Wallet.tsx` | Общий, рабочий и страховой баланс: основная сумма в ₽, ниже эквивалент в USDT, отдельный курс 88,5 ₽; депозит и вывод USDT. |
| `src/pages/Disputes.tsx` | Апелляции и их статусы. |
| `src/pages/Notifications.tsx` | Уведомления, фильтры периодов; подмешивает уведомления о входах из `/api/security/login-notifications`. |
| `src/pages/Security.tsx` | 2FA с QR/TOTP, уведомления о входе, доверенные устройства, отзыв устройства и копирование токена. |
| `src/pages/Devices.tsx` | Совместимость старых ссылок: перенаправляет `/devices` на `/terminals`, отдельного интерфейса устройств больше нет. |
| `src/pages/Terminals.tsx` | Единый интерфейс платёжных терминалов и устройств на общем store: добавление, состояния, реквизиты и переход к загрузке приложения. Не относится к доверенным устройствам входа. |
| `src/pages/Profile.tsx` | Профиль пользователя. |
| `src/pages/Settings.tsx` | Полноценная страница меню «Настройки»: уведомления, апелляции, скачивание APK, безопасность и выход. |
| `src/pages/ApiKeys.tsx` | Экран API-ключей. |
| `src/pages/Counterparties.tsx` | Контрагенты. |
| `src/pages/Exchange.tsx` | Обменные операции. |
| `src/pages/PaymentMethods.tsx` | Пополнение и методы оплаты; курс 88,5 ₽. Маршрут не показан в меню трейдера. |
| `src/pages/DownloadApk.tsx` | Описание Android-приложения терминала; скачивание по `VITE_TERMINAL_APK_URL`, настоящий локально генерируемый QR этого адреса. Без настроенного URL скачивание отключено. |
| `src/pages/AuditLogs.tsx` | Экран аудита; маршрут скрыт из меню трейдера. |
| `src/pages/Reports.tsx` | Экран отчётов; маршрут скрыт из меню трейдера. |
| `src/pages/FAQ.tsx` | FAQ. |
| `src/pages/Support.tsx` | Экран поддержки. |
| `src/pages/OwnerPanel.tsx` | Панель владельца: статистика, админы, трейдеры, ордера, карты, диспуты, конфигурация, безопасность, системные действия. Общий вход `Login`, роль `owner`, проверка случайной сессии по `x-session-token`; мастер-токен не сохраняется в браузере. |

### Ролевые страницы

| Файл | Описание |
|---|---|
| `src/pages/admin/AdminLogin.tsx` | Совместимость адреса `/admin`: переэкспорт общей формы `Login.tsx`, без отдельной реализации входа. |
| `src/pages/admin/AdminDashboard.tsx` | Демонстрационная административная панель: пользователи, диспуты, чёрный список IP, действия; кнопка выхода возвращает на общую форму. |
| `src/pages/merchant/MerchantLogin.tsx` | Переэкспорт общей формы `Login.tsx`; роль M открывает кабинет мерчанта. |
| `src/pages/merchant/MerchantDashboard.tsx` | Кабинет мерчанта: загрузка профиля/ордеров/ключей после чтения сессии; создание ордеров и ключей, выход с отзывом сессии. |

### Статический бренд

| Файл | Описание |
|---|---|
| `public/brand/atlantic-payments-logo.png` | Исходный предоставленный логотип ATLANTIC PAYMENTS; используется на экранах входа и в меню через BrandLogo, исходный файл сохранён. |

## 7. Сервер: абсолютный путь и назначение

| Файл | Описание |
|---|---|
| `server/index.ts` | **Основной Express API**: bcrypt-вход, сессии, TOTP, безопасность, баланс, карты, ордера, устройства, диспуты, админские маршруты; rate limit, CORS и crypto-токены. |
| `server/main.ts` | Альтернативная серверная реализация с owner panel и demo accounts, ограниченными переменными окружения. Не смешивать с `server/index.ts`. |
| `server/demoRoles.ts` | Изолированный API локального демо мерчанта и владельца: данные в памяти, проверка ролей, управление админами/трейдерами/ордерами/картами/диспутами, конфигурацией, IP-списками и сессиями, демо-backup/restore без секретов. Подключается только dev-плагином Vite. |
| `server/db.ts` | PostgreSQL pool для основного API. |
| `server/db/index.ts` | Второй PostgreSQL pool для модульного слоя. |
| `server/tsconfig.json` | Настройки TypeScript сервера, ESNext + node resolution. |
| `server/middlewares/requireAuth.ts` | Middleware проверки сессии/токена и экспорт `requireTraderToken`. |
| `server/lib/logger.ts` | Консольный структурированный логгер. |
| `server/services/cardSelector.ts` | Выбор подходящей карты под сумму/лимиты. |
| `server/services/telegramNotifier.ts` | Уведомления Telegram при наличии env-переменных бота. |
| `server/routes/auth.ts` | Модульная авторизация, сессии, 2FA и роли. |
| `server/routes/cards.ts` | Модульные маршруты карт. |
| `server/routes/orders.ts` | Модульные маршруты создания/подтверждения/отклонения ордеров. |
| `server/routes/traders.ts` | Модульные маршруты управления трейдерами. |
| `server/routes/stats.ts` | Модульная статистика. |
| `server/routes/mobile.ts` | Маршруты мобильного/терминального клиента. |
| `server/routes/apiKeys.ts` | Маршруты API-ключей; rotation использует crypto. |
| `server/routes/auditLogs.ts` | Маршруты логов аудита. |
| `server/db/schema/index.ts` | Экспорт схемы БД для Drizzle. |
| `server/db/migrations/001_initial.sql` | Начальная SQL-миграция. |
| `server/db/migrations/db/migrations/db/migrations/002_add_users_and_sessions.sql` | Миграция пользователей, ролей, сессий и 2FA; путь исторически избыточно вложен. |

## 8. Генерируемые и служебные данные

| Путь | Содержимое и правило |
|---|---|
| `node_modules/` | Установленные зависимости, в том числе локальные файлы шрифта Inter Variable. Версии фиксируются в lock-файлах; количество файлов зависит от установки, вручную не редактировать. |
| `dist/` | Генерируемая production-сборка: `index.html`, исходный логотип в `brand/`, CSS/JS и локальные файлы шрифта в `assets/`. Хеши имён меняются при сборке; пересоздавать командой build, вручную не редактировать. |
| `C:\Users\friike\Documents\Codex\2026-09-08\ds\local-preview-server.cjs` | Внешний по отношению к корню проекта автономный локальный preview-server: раздаёт `dist/` и demo API, включая вход/2FA/устройства. Нужен, когда Vite невозможно запустить в песочнице. |

## 9. Важные тестовые данные preview

Только для локального `127.0.0.1`; не использовать вне preview:

| Роль | Логин | Пароль | Токен |
|---|---|---|---|
| Трейдер | `trader@demo.com` | `Trader2024!` | `tr_demo2024` |
| Администратор (Vite preview) | `admin@demo.com` | `Admin2024!` | `adm_demo2024` |
| Мерчант (Vite preview) | `merchant@demo.com` | В `.env.local`: `DEMO_MERCHANT_PASSWORD` | `DEMO_MERCHANT_TOKEN` |
| Владелец (Vite preview) | `owner@demo.com` | В `.env.local`: `DEMO_OWNER_PASSWORD` | `DEMO_OWNER_TOKEN` |

Все четыре аккаунта входят через общую форму `http://127.0.0.1:5173/`. Роли: L1 → трейдер, L2/L3 → админ, M → мерчант, owner → владелец. Демо включается только командой serve в development при `ATLANTIC_LOCAL_DEMO=true` в приватном `.env.local`. Секреты новых аккаунтов случайные, не имеют префикса VITE_ и не попадают в клиентскую сборку. `.gitignore` исключает локальные env-файлы; Vite запрещает их раздачу, а также раздачу серверного кода. Сервер слушает 127.0.0.1, проверяет Host/Origin, ограничивает попытки входа и размер запросов. API проверяет серверную роль и случайную сессию; знание URL или подмена localStorage не дают полномочий владельца. 2FA, устройства и уведомления раздельны по аккаунтам. Все изменения демонстрационные, в памяти, сбрасываются при перезапуске; резервные копии не содержат паролей, токенов входа или сессий. Старый `local-preview-server.cjs` не используется и содержит прежний путь сборки. Это локальный предпросмотр, не настройка публикации реальной панели владельца.

`src/components/SettingsPage.tsx` — общий контейнер дочерних страниц настроек: центральная колонка max-w-3xl, одинаковые отступы и ссылка «К разделам настроек». Используется в Security, Notifications, Disputes и DownloadApk.

Новые файлы (точные пути):

- `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\.env.local` — приватные параметры локального демо и данные входа мерчанта/владельца.
- `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\.gitignore` — исключает зависимости, сборки и секреты из Git.
- `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\SettingsPage.tsx` — общий контейнер подразделов настроек.
- `C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\demoRoles.ts` — API данных локальных демо-панелей, без подключения БД.

## 10. Проверка после изменений

```text
Фронтенд types:  tsc --noEmit
Сервер types:    tsc -p server/tsconfig.json --noEmit
Production build: vite build
Локальный URL:   http://127.0.0.1:5173/
```

## 11. Точный индекс абсолютных путей поддерживаемых файлов

Каждая строка — конкретный файл, который относится к поддерживаемому коду или конфигурации проекта. Папки `node_modules/` и `dist/` описаны отдельно в разделе 8, поскольку их содержимое полностью генерируется.

```text
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\PROJECT_MAP.md
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\drizzle.config.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\index.html
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\package.json
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\package-lock.json
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\pnpm-lock.yaml
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\pnpm-workspace.yaml
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\postcss.config.js
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\replit.nix
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\tailwind.config.js
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\tsconfig.json
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\vite.config.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\public\brand\atlantic-payments-logo.png
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\App.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\index.css
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\main.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\vite-env.d.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\AppLayout.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\BrandLogo.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\ConfirmDialog.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\EmptyState.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\Toast.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\ui\badge.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\ui\card.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\components\ui\skeleton.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\context\PlatformStore.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\lib\api.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\lib\auth.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\ApiKeys.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\AuditLogs.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Counterparties.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Dashboard.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Devices.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Disputes.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\DownloadApk.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Exchange.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\FAQ.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Login.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\MyCards.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Notifications.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Orders.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\OwnerPanel.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\PaymentMethods.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Profile.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Reports.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Security.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Settings.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Support.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Terminals.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\Wallet.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\admin\AdminDashboard.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\admin\AdminLogin.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\merchant\MerchantDashboard.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\src\pages\merchant\MerchantLogin.tsx
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\db.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\index.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\main.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\tsconfig.json
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\lib\logger.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\middlewares\requireAuth.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\routes\apiKeys.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\routes\auditLogs.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\routes\auth.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\routes\cards.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\routes\mobile.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\routes\orders.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\routes\stats.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\routes\traders.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\services\cardSelector.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\services\telegramNotifier.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\db\index.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\db\schema\index.ts
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\db\migrations\001_initial.sql
C:\Users\friike\Documents\Codex\2026-09-08\ds\work\oldpl2-main\Atlantic payments 1.0\server\db\migrations\db\migrations\db\migrations\002_add_users_and_sessions.sql
```
