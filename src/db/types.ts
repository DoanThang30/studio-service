export type FieldDataType =
  | 'string'
  | 'number'
  | 'boolean'
  | 'date'
  | 'uuid'
  | 'json'
  | 'enum'
  | 'array';

export interface EntityFieldDef {
  name: string;
  type: FieldDataType;
  required?: boolean;
  unique?: boolean;
  enum_values?: string[];
  default?: unknown;
  relation?: {
    target_collection: string;
    type: 'many_to_one' | 'one_to_many';
  };
}

export interface Workspace {
  id: string;
  project_id: string;
  project_slug: string;
  project_name: string;
  owner_user_id: string;
  owner_email: string;
  template_type: string;
  entry_file: string;
  dependencies_json: Record<string, string>;
  module_blueprint?: Record<string, unknown>;
  version: number;
  sandbox_status: 'ACTIVE' | 'EXPIRED' | 'CLEANED';
  last_activity_at: string;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceFile {
  id: string;
  workspace_id: string;
  path: string;
  content: string;
  size_bytes: number;
  content_hash: string;
  updated_by: 'MCP' | 'USER' | 'SYSTEM';
  created_at: string;
  updated_at: string;
}

export interface EntitySchema {
  id: string;
  project_id: string;
  collection_name: string;
  display_name: string;
  fields_json: EntityFieldDef[];
  searchable_fields: string[];
  filterable_fields: string[];
  sortable_fields: string[];
  created_at: string;
  updated_at: string;
}

export interface SandboxRecord {
  id: string;
  project_id: string;
  collection_name: string;
  data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  expires_at: string;
}

export type McpScope = 'read' | 'write' | 'seed';

export interface McpTokenRecord {
  id: string;
  project_id: string;
  name: string;
  token_prefix: string;
  token_hash: string;
  scopes: McpScope[];
  last_used_at: string | null;
  revoked_at: string | null;
  expires_at: string | null;
  created_at: string;
}

export interface PreviewErrorRecord {
  id: string;
  project_id: string;
  source: 'BUNDLER' | 'RUNTIME' | 'NETWORK';
  file_path: string;
  line: number | null;
  message: string;
  stack: string;
  resolved: boolean;
  created_at: string;
}

export interface ProjectEntitlement {
  id: string;
  project_id: string;
  owner_user_id: string;
  plan_type: 'FREE_SANDBOX' | 'PAY_PER_EXPORT' | 'SUBSCRIPTION';
  export_unlocked: boolean;
  exports_used: number;
  exports_limit: number | null;
  allowed_backend_langs: string[];
  unlocked_at: string | null;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaywallOrder {
  id: string;
  project_id: string;
  user_id: string;
  idempotency_key: string;
  gateway_payment_id: string | null;
  provider: string;
  amount: number;
  currency: string;
  status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED' | 'REFUNDED';
  checkout_url: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ExportJob {
  id: string;
  project_id: string;
  requested_by: string;
  target_backend_lang: string;
  doc_locale: string;
  status: 'PENDING' | 'ASSEMBLING' | 'SCRUBBING' | 'UPLOADING' | 'READY' | 'FAILED';
  file_service_id: string;
  file_count: number;
  archive_size_bytes: number;
  scrubber_report: Record<string, unknown>;
  error_message: string;
  created_at: string;
  completed_at: string | null;
}

export interface StudioAuditLog {
  id?: number;
  project_id: string | null;
  actor: string;
  action: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface PaginationEnvelope<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total_items: number;
    total_pages: number;
    has_next: boolean;
    has_prev: boolean;
  };
}
