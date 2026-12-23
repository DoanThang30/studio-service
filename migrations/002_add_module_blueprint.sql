-- Migration 002: Add module_blueprint JSONB column to svc_studio.workspaces
ALTER TABLE svc_studio.workspaces
  ADD COLUMN IF NOT EXISTS module_blueprint JSONB NOT NULL DEFAULT '{}'::jsonb;
