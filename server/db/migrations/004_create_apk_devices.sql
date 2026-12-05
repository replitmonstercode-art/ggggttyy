-- Migration 004: Create APK devices and notifications

-- 1. Устройства (телефоны трейдеров)
CREATE TABLE IF NOT EXISTS devices (
  id                  SERIAL PRIMARY KEY,
  trader_id           INTEGER REFERENCES traders(id) ON DELETE CASCADE,
  device_id           VARCHAR(100) UNIQUE NOT NULL,
  device_secret       VARCHAR(255) NOT NULL,
  platform            VARCHAR(20) DEFAULT 'android',
  app_version         VARCHAR(50),
  battery             INTEGER,
  network             VARCHAR(50),
  parse_enabled       BOOLEAN DEFAULT true,
  is_emulator         BOOLEAN DEFAULT false,
  last_seen_at        TIMESTAMP,
  is_active           BOOLEAN DEFAULT true,
  created_at          TIMESTAMP DEFAULT NOW()
);

-- 2. Уведомления (СМС и Пуши)
CREATE TABLE IF NOT EXISTS apk_notifications (
  id                  BIGSERIAL PRIMARY KEY,
  device_id           VARCHAR(100) REFERENCES devices(device_id),
  trader_id           INTEGER REFERENCES traders(id),
  kind                VARCHAR(10) NOT NULL,
  bank                VARCHAR(100),
  package_name        VARCHAR(150),
  sender              VARCHAR(50),
  amount              NUMERIC(12,2),
  last4               VARCHAR(4),
  text                TEXT,
  received_at         TIMESTAMP NOT NULL,
  created_at          TIMESTAMP DEFAULT NOW()
);

-- 3. Нераспознанные уведомления
CREATE TABLE IF NOT EXISTS unmatched_notifications (
  id                  BIGSERIAL PRIMARY KEY,
  notification_id     BIGINT REFERENCES apk_notifications(id),
  reason              VARCHAR(50),
  status              VARCHAR(20) DEFAULT 'pending_review',
  resolved_by         INTEGER,
  resolved_at         TIMESTAMP,
  created_at          TIMESTAMP DEFAULT NOW()
);
