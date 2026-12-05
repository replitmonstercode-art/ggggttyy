-- Migration 002: Add users and sessions for new auth system

-- 1. Таблица users
CREATE TABLE IF NOT EXISTS users (
  id                  SERIAL PRIMARY KEY,
  login               VARCHAR(100) UNIQUE NOT NULL,
  password_hash       VARCHAR(255) NOT NULL,
  token               VARCHAR(255) UNIQUE NOT NULL,
  role                VARCHAR(50) NOT NULL CHECK (role IN ('owner', 'admin', 'trader', 'merchant')),
  two_factor_secret   VARCHAR(255),
  telegram_id         BIGINT,
  is_active           BOOLEAN DEFAULT true,
  last_login_at       TIMESTAMP,
  last_ip             VARCHAR(45),
  failed_attempts     INTEGER DEFAULT 0,
  created_at          TIMESTAMP DEFAULT NOW(),
  updated_at          TIMESTAMP DEFAULT NOW()
);

-- 2. Таблица user_sessions
CREATE TABLE IF NOT EXISTS user_sessions (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
  token       VARCHAR(255) UNIQUE NOT NULL,
  expires_at  TIMESTAMP NOT NULL,
  ip          VARCHAR(45),
  user_agent  TEXT,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- 3. Таблица истории входов
CREATE TABLE IF NOT EXISTS login_history (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER REFERENCES users(id) ON DELETE CASCADE,
  ip          VARCHAR(45),
  user_agent  TEXT,
  success     BOOLEAN DEFAULT true,
  created_at  TIMESTAMP DEFAULT NOW()
);

-- 4. Добавление полей в таблицу traders
ALTER TABLE traders ADD COLUMN IF NOT EXISTS user_id INTEGER REFERENCES users(id) UNIQUE;
ALTER TABLE traders ADD COLUMN IF NOT EXISTS traffic_enabled BOOLEAN DEFAULT true;
ALTER TABLE traders ADD COLUMN IF NOT EXISTS security_deposit NUMERIC(12,2) DEFAULT 0;
