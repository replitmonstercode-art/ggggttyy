-- Migration 003: Add trader finance and team fields

-- 1. Резерв под активные заявки
ALTER TABLE traders ADD COLUMN IF NOT EXISTS reserved_balance NUMERIC(12,2) DEFAULT 0;

-- 2. Общая сумма заработка за всё время
ALTER TABLE traders ADD COLUMN IF NOT EXISTS total_earned NUMERIC(12,2) DEFAULT 0;

-- 3. Общий оборот трейдера
ALTER TABLE traders ADD COLUMN IF NOT EXISTS turnover NUMERIC(12,2) DEFAULT 0;

-- 4. Привязка к ТимЛиду
ALTER TABLE traders ADD COLUMN IF NOT EXISTS team_lead_id INTEGER REFERENCES traders(id);

-- 5. Статус выхода (для процедуры возврата депозита через 14 дней)
ALTER TABLE traders ADD COLUMN IF NOT EXISTS exit_requested_at TIMESTAMP;
ALTER TABLE traders ADD COLUMN IF NOT EXISTS security_deposit_return_due_at TIMESTAMP;
