-- Migration 005: Add orders matching and webhooks

-- 1. Добавляем поля в таблицу orders (для мэтчинга)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS external_id VARCHAR(100);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS amount_with_cents NUMERIC(12,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS amount_received NUMERIC(12,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS reserved_amount NUMERIC(12,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS matched_sms_id BIGINT REFERENCES apk_notifications(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS platform_profit NUMERIC(12,2);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP;

-- 2. Таблица споров
CREATE TABLE IF NOT EXISTS disputes (
  id                  SERIAL PRIMARY KEY,
  order_id            VARCHAR(100) REFERENCES orders(order_id),
  trader_id           INTEGER REFERENCES traders(id),
  device_id           VARCHAR(100) REFERENCES devices(device_id),
  amount              NUMERIC(12,2) NOT NULL,
  status              VARCHAR(30) DEFAULT 'open',
  resolution          TEXT,
  resolved_by         INTEGER REFERENCES users(id),
  resolved_at         TIMESTAMP,
  expires_at          TIMESTAMP,
  created_at          TIMESTAMP DEFAULT NOW()
);

-- 3. Вебхуки для мерчанта
CREATE TABLE IF NOT EXISTS webhook_deliveries (
  id                  BIGSERIAL PRIMARY KEY,
  merchant_id         INTEGER,
  order_id            VARCHAR(100),
  event               VARCHAR(50) NOT NULL,
  payload             JSONB NOT NULL,
  status              VARCHAR(20) DEFAULT 'pending',
  attempts            INTEGER DEFAULT 0,
  next_retry_at       TIMESTAMP,
  last_error          TEXT,
  created_at          TIMESTAMP DEFAULT NOW()
);
