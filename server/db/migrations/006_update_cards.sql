-- Migration 006: Add new fields to cards table

-- 1. Метод оплаты (СБП, Карты РФ и т.д.)
ALTER TABLE cards ADD COLUMN IF NOT EXISTS method VARCHAR(50) DEFAULT 'cards_rf';

-- 2. Дневной лимит (в рублях)
ALTER TABLE cards ADD COLUMN IF NOT EXISTS daily_limit NUMERIC(12,2) DEFAULT 500000;

-- 3. Лимит платежей в минуту
ALTER TABLE cards ADD COLUMN IF NOT EXISTS payments_per_minute INTEGER DEFAULT 5;

-- 4. Расписание: время начала и конца
ALTER TABLE cards ADD COLUMN IF NOT EXISTS schedule_start VARCHAR(5) DEFAULT '00:00';
ALTER TABLE cards ADD COLUMN IF NOT EXISTS schedule_end VARCHAR(5) DEFAULT '23:59';

-- 5. Флаг включения расписания (если false — работает 24/7)
ALTER TABLE cards ADD COLUMN IF NOT EXISTS schedule_enabled BOOLEAN DEFAULT false;

-- 6. Валюта карты
ALTER TABLE cards ADD COLUMN IF NOT EXISTS currency VARCHAR(10) DEFAULT 'RUB';

-- 7. Интервалы между платежами (в минутах)
ALTER TABLE cards ADD COLUMN IF NOT EXISTS interval_min INTEGER DEFAULT 1;
ALTER TABLE cards ADD COLUMN IF NOT EXISTS interval_max INTEGER DEFAULT 10;

-- 8. Последнее использование
ALTER TABLE cards ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMP;

-- 9. Общий счетчик платежей
ALTER TABLE cards ADD COLUMN IF NOT EXISTS total_payments_count INTEGER DEFAULT 0;

-- 10. Приоритет выдачи карты (чем выше, тем чаще выпадает)
ALTER TABLE cards ADD COLUMN IF NOT EXISTS priority INTEGER DEFAULT 0;
