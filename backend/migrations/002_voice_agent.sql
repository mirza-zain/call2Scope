-- Voice brief workflow support. Safe to run more than once.

ALTER TABLE tenants
    ADD COLUMN IF NOT EXISTS workflow_mode TEXT NOT NULL DEFAULT 'checkout';

CREATE TABLE IF NOT EXISTS agent_conversations (
    tenant_id TEXT NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
    customer_phone TEXT NOT NULL,
    messages JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (tenant_id, customer_phone)
);

CREATE TABLE IF NOT EXISTS voice_briefs (
    brief_id BIGSERIAL PRIMARY KEY,
    tenant_id TEXT NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
    customer_phone TEXT NOT NULL,
    transcript TEXT NOT NULL,
    brief JSONB NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_voice_briefs_tenant_created
    ON voice_briefs (tenant_id, created_at DESC);
