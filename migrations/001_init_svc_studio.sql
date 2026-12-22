-- ============================================================================
-- Studio Service — Supabase PostgreSQL Schema Migration (`svc_studio`)
-- ============================================================================
-- Run via DIRECT_URL (port 5432). Runtime queries use DATABASE_URL (port 6543).
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS svc_studio;
REVOKE ALL ON SCHEMA svc_studio FROM PUBLIC;

CREATE TABLE IF NOT EXISTS svc_studio.workspaces (
    id                UUID PRIMARY KEY,
    project_id        UUID NOT NULL UNIQUE,
    project_slug      TEXT NOT NULL,
    template_type     TEXT NOT NULL DEFAULT 'react-vite-tailwind',
    entry_file        TEXT NOT NULL DEFAULT '/src/App.tsx',
    dependencies_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    version           INTEGER NOT NULL DEFAULT 1,
    sandbox_status    TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (sandbox_status IN ('ACTIVE','EXPIRED','CLEANED')),
    last_activity_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at        TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '48 hours'),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS svc_studio.workspace_files (
    id           UUID PRIMARY KEY,
    workspace_id UUID NOT NULL REFERENCES svc_studio.workspaces(id) ON DELETE CASCADE,
    path         TEXT NOT NULL,
    content      TEXT NOT NULL,
    size_bytes   INTEGER NOT NULL,
    content_hash TEXT NOT NULL,
    updated_by   TEXT NOT NULL DEFAULT 'SYSTEM' CHECK (updated_by IN ('MCP','USER','SYSTEM')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (workspace_id, path)
);

CREATE TABLE IF NOT EXISTS svc_studio.entity_schemas (
    id                UUID PRIMARY KEY,
    project_id        UUID NOT NULL,
    collection_name   TEXT NOT NULL,
    display_name      TEXT NOT NULL DEFAULT '',
    fields_json       JSONB NOT NULL,
    searchable_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
    filterable_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
    sortable_fields   JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (project_id, collection_name)
);

CREATE TABLE IF NOT EXISTS svc_studio.sandbox_records (
    id              UUID PRIMARY KEY,
    project_id      UUID NOT NULL,
    collection_name TEXT NOT NULL,
    data            JSONB NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_studio_sandbox_records_proj_col ON svc_studio.sandbox_records (project_id, collection_name);
CREATE INDEX IF NOT EXISTS idx_studio_sandbox_records_data_gin ON svc_studio.sandbox_records USING GIN (data);
CREATE INDEX IF NOT EXISTS idx_studio_sandbox_records_expires  ON svc_studio.sandbox_records (expires_at);

CREATE TABLE IF NOT EXISTS svc_studio.mcp_tokens (
    id           UUID PRIMARY KEY,
    project_id   UUID NOT NULL,
    name         TEXT NOT NULL DEFAULT 'Default MCP Token',
    token_prefix TEXT NOT NULL,
    token_hash   TEXT NOT NULL UNIQUE,
    scopes       JSONB NOT NULL DEFAULT '["read","write","seed"]'::jsonb,
    last_used_at TIMESTAMPTZ,
    revoked_at   TIMESTAMPTZ,
    expires_at   TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_studio_mcp_tokens_project ON svc_studio.mcp_tokens (project_id);

CREATE TABLE IF NOT EXISTS svc_studio.preview_errors (
    id         UUID PRIMARY KEY,
    project_id UUID NOT NULL,
    source     TEXT NOT NULL CHECK (source IN ('BUNDLER','RUNTIME','NETWORK')),
    file_path  TEXT NOT NULL DEFAULT '',
    line       INTEGER,
    message    TEXT NOT NULL,
    stack      TEXT NOT NULL DEFAULT '',
    resolved   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_studio_preview_errors_proj ON svc_studio.preview_errors (project_id, resolved, created_at DESC);

CREATE TABLE IF NOT EXISTS svc_studio.project_entitlements (
    id                    UUID PRIMARY KEY,
    project_id            UUID NOT NULL UNIQUE,
    owner_user_id         UUID NOT NULL,
    plan_type             TEXT NOT NULL DEFAULT 'FREE_SANDBOX' CHECK (plan_type IN ('FREE_SANDBOX','PAY_PER_EXPORT','SUBSCRIPTION')),
    export_unlocked       BOOLEAN NOT NULL DEFAULT FALSE,
    exports_used          INTEGER NOT NULL DEFAULT 0,
    exports_limit         INTEGER,
    allowed_backend_langs JSONB NOT NULL DEFAULT '["typescript-node","csharp-dotnet","go"]'::jsonb,
    unlocked_at           TIMESTAMPTZ,
    expires_at            TIMESTAMPTZ,
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS svc_studio.paywall_orders (
    id                 UUID PRIMARY KEY,
    project_id         UUID NOT NULL,
    user_id            UUID NOT NULL,
    idempotency_key    TEXT NOT NULL UNIQUE,
    gateway_payment_id TEXT UNIQUE,
    provider           TEXT NOT NULL,
    amount             BIGINT NOT NULL CHECK (amount > 0),
    currency           TEXT NOT NULL,
    status             TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SUCCEEDED','FAILED','EXPIRED','REFUNDED')),
    checkout_url       TEXT NOT NULL DEFAULT '',
    metadata           JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS svc_studio.export_jobs (
    id                  UUID PRIMARY KEY,
    project_id          UUID NOT NULL,
    requested_by        UUID NOT NULL,
    target_backend_lang TEXT NOT NULL,
    doc_locale          TEXT NOT NULL DEFAULT 'en',
    status              TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','ASSEMBLING','SCRUBBING','UPLOADING','READY','FAILED')),
    file_service_id     TEXT NOT NULL DEFAULT '',
    file_count          INTEGER NOT NULL DEFAULT 0,
    archive_size_bytes  BIGINT NOT NULL DEFAULT 0,
    scrubber_report     JSONB NOT NULL DEFAULT '{}'::jsonb,
    error_message       TEXT NOT NULL DEFAULT '',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at        TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS svc_studio.studio_audit_logs (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    project_id UUID,
    actor      TEXT NOT NULL,
    action     TEXT NOT NULL,
    details    JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_studio_audit_logs_proj ON svc_studio.studio_audit_logs (project_id, created_at DESC);

ALTER TABLE svc_studio.workspaces           ENABLE ROW LEVEL SECURITY;
ALTER TABLE svc_studio.workspace_files      ENABLE ROW LEVEL SECURITY;
ALTER TABLE svc_studio.entity_schemas       ENABLE ROW LEVEL SECURITY;
ALTER TABLE svc_studio.sandbox_records      ENABLE ROW LEVEL SECURITY;
ALTER TABLE svc_studio.mcp_tokens           ENABLE ROW LEVEL SECURITY;
ALTER TABLE svc_studio.preview_errors       ENABLE ROW LEVEL SECURITY;
ALTER TABLE svc_studio.project_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE svc_studio.paywall_orders       ENABLE ROW LEVEL SECURITY;
ALTER TABLE svc_studio.export_jobs          ENABLE ROW LEVEL SECURITY;
ALTER TABLE svc_studio.studio_audit_logs    ENABLE ROW LEVEL SECURITY;
