import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/server';
import type { ApiGatewayClient } from '../../clients/apiGatewayClient.js';
import type { Env } from '../../config/env.js';
import type { StudioStore } from '../../db/store.js';
import type { EntityFieldDef, McpScope } from '../../db/types.js';
import type { SseHub } from '../../realtime/sseHub.js';
import type { WorkspaceService } from '../workspace/workspaceService.js';
import {
  blueprintToEnabledModules,
  buildAssemblyGuide,
  normalizeBlueprint,
} from '../workspace/blueprint.js';
import { validateRecordAgainstSchema } from '../sandbox/schemaValidator.js';

export interface McpToolDeps {
  projectId: string;
  scopes: Set<McpScope>;
  store: StudioStore;
  workspaceService: WorkspaceService;
  gatewayClient: ApiGatewayClient;
  sseHub: SseHub;
  env: Env;
}

function assertScope(scopes: Set<McpScope>, required: McpScope) {
  if (!scopes.has(required)) {
    throw new Error(`Forbidden: MCP token lacks required scope '${required}'`);
  }
}

function jsonResult(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] };
}

export function registerStudioMcpTools(server: McpServer, deps: McpToolDeps) {
  const { projectId, scopes, store, workspaceService, gatewayClient, sseHub, env } = deps;

  // 1. get_project_context (scope: read)
  server.registerTool(
    'get_project_context',
    {
      description:
        'Returns enabled core modules, non-sensitive config, OpenAPI endpoint summaries, Sandbox Generic CRUD URL & query syntax, and Sandpack env variable contract.',
      inputSchema: z.object({}),
    },
    async () => {
      assertScope(scopes, 'read');
      const manifest = await gatewayClient.controlPlane.getProjectManifest(projectId);
      const ws = await store.getWorkspaceByProject(projectId);
      const schemas = await store.listEntitySchemas(projectId);
      const blueprint = normalizeBlueprint(ws?.module_blueprint);
      const hasCustomBlueprint = Boolean(ws?.module_blueprint && Object.keys(ws.module_blueprint).length > 0);
      const enabledModules = hasCustomBlueprint ? blueprintToEnabledModules(blueprint) : manifest.enabledModules;

      return jsonResult({
        project_id: manifest.projectId,
        project_slug: manifest.projectSlug,
        project_name: manifest.projectName,
        enabled_modules: enabledModules,
        module_blueprint: blueprint,
        assembly_guide: buildAssemblyGuide(blueprint),
        public_config: manifest.publicConfig,
        declared_collections: schemas.map((s) => s.collection_name),
        sandbox_crud_base_url: `${env.PUBLIC_STUDIO_URL}/api/v1/sandbox/${projectId}/collections`,
        sandbox_query_syntax: {
          search: '?q=keyword',
          filter: '?filter[field][op]=value (ops: eq, neq, gt, gte, lt, lte, in, between)',
          sort: '?sort=-created_at,price',
          pagination: '?page=1&limit=20',
        },
        sandpack_env_contract: {
          VITE_API_GATEWAY_URL: env.API_GATEWAY_BASE_URL,
          VITE_SANDBOX_CRUD_URL: `${env.PUBLIC_STUDIO_URL}/api/v1/sandbox/${projectId}/collections`,
          VITE_SANDBOX_TOKEN: '<injected_automatically_by_studio_preview>',
        },
      });
    },
  );

  // 1b. configure_project_modules (scope: write)
  server.registerTool(
    'configure_project_modules',
    {
      description:
        'Save the user’s selected Core Platform modules and sub-options (e.g. Auth login methods: email_password, google, github, facebook; Payment providers: payos, vnpay, stripe; Notification channels; File provider; AI RAG models; Search; Geo). Call this after asking the user how they want users to log in and which services to assemble.',
      inputSchema: z.object({
        auth: z
          .object({
            enabled: z.boolean(),
            login_methods: z.array(z.enum(['email_password', 'google', 'github', 'facebook'])).optional(),
            include_admin_console: z.boolean().optional(),
          })
          .optional(),
        payment: z
          .object({
            enabled: z.boolean(),
            providers: z.array(z.enum(['payos', 'vnpay', 'stripe'])).optional(),
            include_admin_portal: z.boolean().optional(),
          })
          .optional(),
        notification: z
          .object({
            enabled: z.boolean(),
            channels: z.array(z.enum(['email_resend', 'smtp', 'discord', 'telegram'])).optional(),
            include_admin_portal: z.boolean().optional(),
          })
          .optional(),
        file: z
          .object({
            enabled: z.boolean(),
            provider: z.enum(['r2', 'supabase']).optional(),
          })
          .optional(),
        chatbot: z
          .object({
            enabled: z.boolean(),
            llm_providers: z.array(z.enum(['gemini', 'openai', 'claude'])).optional(),
            enable_doc_upload: z.boolean().optional(),
          })
          .optional(),
        search: z.object({ enabled: z.boolean() }).optional(),
        geo: z.object({ enabled: z.boolean(), enable_shipping_fee: z.boolean().optional() }).optional(),
      }),
    },
    async (args) => {
      assertScope(scopes, 'write');
      const manifest = await gatewayClient.controlPlane.getProjectManifest(projectId);
      const ws = await workspaceService.ensureWorkspace(projectId, manifest.projectSlug);
      const merged = normalizeBlueprint({
        ...(ws.module_blueprint ?? {}),
        ...args,
      });
      await store.updateWorkspaceMeta(ws.id, {
        module_blueprint: merged as unknown as Record<string, unknown>,
        bumpVersion: true,
      });
      sseHub.emit(projectId, 'workspace_updated', { reason: 'blueprint_updated' });
      return jsonResult({
        saved: true,
        module_blueprint: merged,
        enabled_modules: blueprintToEnabledModules(merged),
        assembly_guide: buildAssemblyGuide(merged),
      });
    },
  );

  // 2. define_entity_schemas (scope: write)
  server.registerTool(
    'define_entity_schemas',
    {
      description: 'Declare custom business entity schemas (e.g. products, orders, bookings) for Sandbox validation and Backend export codegen.',
      inputSchema: z.object({
        entities: z.array(
          z.object({
            collection_name: z.string(),
            display_name: z.string().optional(),
            fields_json: z.array(
              z.object({
                name: z.string(),
                type: z.enum(['string', 'number', 'boolean', 'date', 'uuid', 'json', 'enum', 'array']),
                required: z.boolean().optional(),
                unique: z.boolean().optional(),
                enum_values: z.array(z.string()).optional(),
                default: z.unknown().optional(),
              }),
            ),
            searchable_fields: z.array(z.string()).optional(),
            filterable_fields: z.array(z.string()).optional(),
            sortable_fields: z.array(z.string()).optional(),
          }),
        ),
      }),
    },
    async ({ entities }) => {
      assertScope(scopes, 'write');
      const manifest = await gatewayClient.controlPlane.getProjectManifest(projectId).catch(() => null);
      const saved = await workspaceService.defineEntitySchemas(
        projectId,
        manifest?.projectSlug ?? 'project',
        entities.map((e) => ({
          collection_name: e.collection_name,
          display_name: e.display_name ?? e.collection_name,
          fields_json: e.fields_json as EntityFieldDef[],
          searchable_fields: e.searchable_fields ?? [],
          filterable_fields: e.filterable_fields ?? [],
          sortable_fields: e.sortable_fields ?? [],
        })),
      );
      return jsonResult({ defined: saved.length, schemas: saved });
    },
  );

  // 3. list_workspace_files (scope: read)
  server.registerTool(
    'list_workspace_files',
    {
      description: 'List all workspace files (path, size_bytes, content_hash, updated_at) plus active dependencies and entry_file.',
      inputSchema: z.object({}),
    },
    async () => {
      assertScope(scopes, 'read');
      const ws = await store.getWorkspaceByProject(projectId);
      if (!ws) return jsonResult({ version: 0, entry_file: '/src/App.tsx', dependencies_json: {}, files: [] });
      const files = await store.listWorkspaceFiles(ws.id);
      return jsonResult({
        version: ws.version,
        entry_file: ws.entry_file,
        dependencies_json: ws.dependencies_json,
        files: files.map((f) => ({
          path: f.path,
          size_bytes: f.size_bytes,
          content_hash: f.content_hash,
          updated_at: f.updated_at,
        })),
      });
    },
  );

  // 4. read_workspace_files (scope: read)
  server.registerTool(
    'read_workspace_files',
    {
      description: 'Read exact contents of specific workspace files so you can make surgical edits.',
      inputSchema: z.object({ paths: z.array(z.string()).min(1) }),
    },
    async ({ paths }) => {
      assertScope(scopes, 'read');
      const ws = await store.getWorkspaceByProject(projectId);
      if (!ws) return jsonResult({ files: [] });
      const files = await store.getWorkspaceFilesByPaths(ws.id, paths);
      return jsonResult({ files: files.map((f) => ({ path: f.path, content: f.content, content_hash: f.content_hash })) });
    },
  );

  // 5. upsert_workspace_files (scope: write)
  server.registerTool(
    'upsert_workspace_files',
    {
      description: 'Atomically create or update prototype files in the workspace. Validates path safety, enforces quotas, and triggers live browser reload.',
      inputSchema: z.object({
        files: z.array(z.object({ path: z.string(), content: z.string() })).min(1),
        dependencies: z.record(z.string(), z.string()).optional(),
        entry_file: z.string().optional(),
      }),
    },
    async ({ files, dependencies, entry_file }) => {
      assertScope(scopes, 'write');
      const manifest = await gatewayClient.controlPlane.getProjectManifest(projectId).catch(() => null);
      const res = await workspaceService.upsertFiles(projectId, manifest?.projectSlug ?? 'project', {
        files,
        dependencies,
        entry_file,
        updatedBy: 'MCP',
      });
      return jsonResult({
        version: res.workspace.version,
        updated_count: res.updatedCount,
        warnings: res.warnings,
      });
    },
  );

  // 6. delete_workspace_files (scope: write)
  server.registerTool(
    'delete_workspace_files',
    {
      description: 'Delete files from the workspace and trigger live browser reload.',
      inputSchema: z.object({ paths: z.array(z.string()).min(1) }),
    },
    async ({ paths }) => {
      assertScope(scopes, 'write');
      const res = await workspaceService.deleteFiles(projectId, paths);
      return jsonResult(res);
    },
  );

  // 7. seed_sandbox_data (scope: seed)
  server.registerTool(
    'seed_sandbox_data',
    {
      description: 'Seed realistic sample records into a declared sandbox collection (supports append or replace mode).',
      inputSchema: z.object({
        collection: z.string(),
        mode: z.enum(['append', 'replace']).optional(),
        allow_auto_schema: z.boolean().optional(),
        records: z.array(z.record(z.string(), z.unknown())).min(1),
      }),
    },
    async ({ collection, mode = 'append', allow_auto_schema = false, records }) => {
      assertScope(scopes, 'seed');
      let schema = await store.getEntitySchema(projectId, collection);
      if (!schema) {
        if (!allow_auto_schema) {
          throw new Error(`Collection '${collection}' is not declared in entity_schemas. Call define_entity_schemas first.`);
        }
        const sample = records[0] ?? {};
        const fields: EntityFieldDef[] = Object.entries(sample).map(([name, val]) => ({
          name: name.toLowerCase().replace(/[^a-z0-9_]/g, '_'),
          type: typeof val === 'number' ? 'number' : typeof val === 'boolean' ? 'boolean' : Array.isArray(val) ? 'array' : 'string',
        }));
        const created = await workspaceService.defineEntitySchemas(projectId, 'project', [
          {
            collection_name: collection,
            display_name: collection,
            fields_json: fields,
            searchable_fields: fields.filter((f) => f.type === 'string').map((f) => f.name),
            filterable_fields: fields.map((f) => f.name),
            sortable_fields: fields.filter((f) => f.type === 'number' || f.type === 'string').map((f) => f.name),
          },
        ]);
        schema = created[0];
      }

      if (mode === 'replace') {
        await store.resetSandboxRecords(projectId, collection);
      }

      const colCount = await store.countSandboxRecords(projectId, collection);
      const totalCount = await store.countSandboxRecords(projectId);
      if (colCount + records.length > env.MAX_RECORDS_PER_COLLECTION) {
        throw new Error(`Collection record limit (${env.MAX_RECORDS_PER_COLLECTION}) exceeded`);
      }
      if (totalCount + records.length > env.MAX_TOTAL_SANDBOX_RECORDS_PER_PROJECT) {
        throw new Error(`Total project sandbox record limit (${env.MAX_TOTAL_SANDBOX_RECORDS_PER_PROJECT}) exceeded`);
      }

      const validated = records.map((r) => validateRecordAgainstSchema(r, schema!));
      const expiresAt = new Date(Date.now() + env.SANDBOX_TTL_HOURS * 3600 * 1000);
      const inserted = await store.insertSandboxRecords(projectId, collection, validated, expiresAt);
      sseHub.emit(projectId, 'data_seeded', { collection, count: inserted.length, mode });
      return jsonResult({ collection, inserted: inserted.length, mode });
    },
  );

  // 8. reset_sandbox_data (scope: seed)
  server.registerTool(
    'reset_sandbox_data',
    {
      description: 'Clear one sandbox collection or all sandbox collections for this project.',
      inputSchema: z.object({ collection: z.string().optional() }),
    },
    async ({ collection }) => {
      assertScope(scopes, 'seed');
      const deleted = await store.resetSandboxRecords(projectId, collection);
      sseHub.emit(projectId, 'data_seeded', { collection: collection ?? '*', reset: true, deleted });
      return jsonResult({ deleted, collection: collection ?? 'ALL' });
    },
  );

  // 9. get_demo_status (scope: read)
  server.registerTool(
    'get_demo_status',
    {
      description: 'Inspect live preview URL, workspace version, file count, schemas, record counts, unresolved preview errors, and export entitlement status.',
      inputSchema: z.object({}),
    },
    async () => {
      assertScope(scopes, 'read');
      const ws = await store.getWorkspaceByProject(projectId);
      const files = ws ? await store.listWorkspaceFiles(ws.id) : [];
      const schemas = await store.listEntitySchemas(projectId);
      const recordCounts = await store.countSandboxRecordsByCollection(projectId);
      const previewErrors = await store.listPreviewErrors(projectId, true);
      const ent = await store.getOrCreateEntitlement(projectId, projectId);
      return jsonResult({
        preview_url: `${env.PUBLIC_STUDIO_URL}/projects/${projectId}`,
        workspace_version: ws?.version ?? 0,
        sandbox_status: ws?.sandbox_status ?? 'ACTIVE',
        file_count: files.length,
        defined_schemas: schemas.map((s) => s.collection_name),
        record_counts: recordCounts,
        unresolved_preview_errors: previewErrors,
        entitlement_status: ent.export_unlocked ? 'EXPORT_UNLOCKED' : 'FREE_SANDBOX',
      });
    },
  );

  // 10. resolve_preview_errors (scope: write)
  server.registerTool(
    'resolve_preview_errors',
    {
      description: 'Mark specified preview_errors IDs as resolved after pushing a fix.',
      inputSchema: z.object({ ids: z.array(z.string()).min(1) }),
    },
    async ({ ids }) => {
      assertScope(scopes, 'write');
      const resolvedCount = await store.resolvePreviewErrors(projectId, ids);
      return jsonResult({ resolved_count: resolvedCount });
    },
  );
}
