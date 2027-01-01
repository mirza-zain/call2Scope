-- WARelay Production SaaS Migration (Neon Serverless PostgreSQL)
-- Safe to run multiple times (idempotent).

-- 1. Tenants table (self-serve multi-tenant accounts)
CREATE TABLE IF NOT EXISTS tenants (
    tenant_id TEXT PRIMARY KEY,
    business_name TEXT NOT NULL,
    email TEXT UNIQUE,
    password_hash TEXT,
    api_key TEXT,
    api_key_hash TEXT,
    api_key_prefix TEXT,
    whatsapp_number TEXT,
    owner_whatsapp TEXT,
    owner_whatsapp_number TEXT,
    meta_phone_number_id TEXT,
    meta_waba_id TEXT,
    payment_mode TEXT NOT NULL DEFAULT 'manual_ss',
    payment_details TEXT,
    bank_name TEXT,
    account_title TEXT,
    account_number TEXT,
    iban TEXT,
    plan_status TEXT NOT NULL DEFAULT 'trial',
    discount_pct INTEGER NOT NULL DEFAULT 50,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    trial_ends_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Add columns safely if tenants table already exists
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS api_key_hash TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS api_key_prefix TEXT;
ALTER TABLE tenants ALTER COLUMN api_key DROP NOT NULL;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS whatsapp_number TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS owner_whatsapp TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS owner_whatsapp_number TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS meta_phone_number_id TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS meta_waba_id TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS payment_mode TEXT NOT NULL DEFAULT 'manual_ss';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS payment_details TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS account_title TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS account_number TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS iban TEXT;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plan_status TEXT NOT NULL DEFAULT 'trial';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS discount_pct INTEGER NOT NULL DEFAULT 50;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMP;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW();

-- Keep legacy owner_whatsapp synced into owner_whatsapp_number where empty
UPDATE tenants
SET owner_whatsapp_number = owner_whatsapp
WHERE owner_whatsapp_number IS NULL AND owner_whatsapp IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tenants_email_unique
    ON tenants (LOWER(email))
    WHERE email IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tenants_api_key_hash_unique
    ON tenants (api_key_hash)
    WHERE api_key_hash IS NOT NULL;

-- 2. Sessions / Orders table
CREATE TABLE IF NOT EXISTS sessions (
    order_code TEXT PRIMARY KEY,
    session_id TEXT NOT NULL,
    tenant_id TEXT NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
    external_order_id TEXT,
    items JSONB NOT NULL,
    subtotal NUMERIC(12, 2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'PKR',
    customer_phone TEXT,
    customer_note TEXT,
    delivery_address TEXT,
    payment_proof TEXT,
    payment_url TEXT,
    callback_url TEXT,
    status TEXT NOT NULL DEFAULT 'awaiting_whatsapp',
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE sessions ADD COLUMN IF NOT EXISTS delivery_address TEXT;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS payment_proof TEXT;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS payment_url TEXT;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_sessions_tenant_created
    ON sessions (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_sessions_customer_active
    ON sessions (customer_phone, status, created_at DESC);

-- 3. Waitlist table
CREATE TABLE IF NOT EXISTS waitlist (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    whatsapp_number TEXT,
    business_type TEXT NOT NULL DEFAULT 'ecommerce',
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
