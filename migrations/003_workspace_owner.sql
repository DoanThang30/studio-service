-- ============================================================================
-- Migration 003: Per-user tenant isolation on svc_studio.workspaces
-- Tracks owner_user_id, owner_email, and project_name so each signed-in user
-- receives isolated workspaces instead of sharing a hardcoded default UUID.
-- ============================================================================

ALTER TABLE svc_studio.workspaces
  ADD COLUMN IF NOT EXISTS owner_user_id TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS owner_email   TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS project_name  TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_workspaces_owner_user_id
  ON svc_studio.workspaces (owner_user_id, updated_at DESC);
