import crypto from 'node:crypto';
import type { Env } from '../../config/env.js';
import type { StudioStore, WorkspaceOwnerInput } from '../../db/store.js';
import type { EntitySchema, Workspace } from '../../db/types.js';
import type { SseHub } from '../../realtime/sseHub.js';
import { inspectFileContent, PathGuardError, sanitizeWorkspacePath } from './pathGuard.js';
import { validateEntitySchemaInput } from '../sandbox/schemaValidator.js';

const MAX_PROJECTS_PER_USER = 20;

function slugifyProjectName(input: string): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base || 'project'}-${suffix}`;
}

export class WorkspaceService {
  constructor(
    private readonly store: StudioStore,
    private readonly sseHub: SseHub,
    private readonly env: Env,
  ) {}

  async ensureWorkspace(projectId: string, projectSlug = 'project', owner?: WorkspaceOwnerInput) {
    return this.store.getOrCreateWorkspace(projectId, projectSlug, this.env.SANDBOX_TTL_HOURS, owner);
  }

  async getOrCreateDefaultWorkspacesForUser(userId: string, email: string): Promise<Workspace[]> {
    const existing = await this.store.listWorkspacesByOwner(userId);
    if (existing.length > 0) return existing;

    const emailPrefix = (email.split('@')[0] ?? '').replace(/[^a-zA-Z0-9 _-]/g, '').trim();
    const defaultName = emailPrefix ? `${emailPrefix}'s Project` : 'My Studio Project';
    const created = await this.store.createUserWorkspace({
      ownerUserId: userId,
      ownerEmail: email,
      projectName: defaultName.slice(0, 60),
      projectSlug: slugifyProjectName(emailPrefix || 'workspace'),
      ttlHours: this.env.SANDBOX_TTL_HOURS,
    });
    return [created];
  }

  async createProjectForUser(userId: string, email: string, rawName: string): Promise<Workspace> {
    const name = rawName.trim();
    if (!name || name.length > 60) {
      throw new PathGuardError('Project name must be between 1 and 60 characters');
    }
    const existing = await this.store.listWorkspacesByOwner(userId);
    if (existing.length >= MAX_PROJECTS_PER_USER) {
      throw new PathGuardError(`Maximum projects per user (${MAX_PROJECTS_PER_USER}) exceeded`);
    }
    return this.store.createUserWorkspace({
      ownerUserId: userId,
      ownerEmail: email,
      projectName: name,
      projectSlug: slugifyProjectName(name),
      ttlHours: this.env.SANDBOX_TTL_HOURS,
    });
  }

  async upsertFiles(
    projectId: string,
    projectSlug: string,
    input: {
      files: Array<{ path: string; content: string }>;
      dependencies?: Record<string, string>;
      entry_file?: string;
      updatedBy: 'MCP' | 'USER' | 'SYSTEM';
    },
  ) {
    const ws = await this.ensureWorkspace(projectId, projectSlug);
    const existingFiles = await this.store.listWorkspaceFiles(ws.id);
    const existingPaths = new Set(existingFiles.map((f) => f.path));

    const prepared: Array<{
      path: string;
      content: string;
      size_bytes: number;
      content_hash: string;
      updated_by: 'MCP' | 'USER' | 'SYSTEM';
    }> = [];
    const warnings: string[] = [];

    for (const f of input.files) {
      const safePath = sanitizeWorkspacePath(f.path);
      const { sizeBytes, contentHash, warnings: fileWarnings } = inspectFileContent(
        safePath,
        f.content,
        this.env.MAX_SINGLE_FILE_BYTES,
      );
      warnings.push(...fileWarnings);
      prepared.push({
        path: safePath,
        content: f.content,
        size_bytes: sizeBytes,
        content_hash: contentHash,
        updated_by: input.updatedBy,
      });
      existingPaths.add(safePath);
    }

    if (existingPaths.size > this.env.MAX_FILES_PER_WORKSPACE) {
      throw new PathGuardError(
        `Workspace file limit exceeded (${existingPaths.size} > ${this.env.MAX_FILES_PER_WORKSPACE})`,
      );
    }

    let safeEntry: string | undefined;
    if (input.entry_file) {
      safeEntry = sanitizeWorkspacePath(input.entry_file);
    }

    await this.store.upsertWorkspaceFiles(ws.id, prepared);
    const updatedWs = await this.store.updateWorkspaceMeta(ws.id, {
      dependencies_json: input.dependencies,
      entry_file: safeEntry,
      ttlHours: this.env.SANDBOX_TTL_HOURS,
      bumpVersion: true,
    });

    this.sseHub.emit(projectId, 'workspace_updated', {
      version: updatedWs.version,
      updated_paths: prepared.map((p) => p.path),
    });

    return { workspace: updatedWs, updatedCount: prepared.length, warnings };
  }

  async deleteFiles(projectId: string, paths: string[]) {
    const ws = await this.store.getWorkspaceByProject(projectId);
    if (!ws) return { deletedCount: 0, version: 0 };
    const safePaths = paths.map((p) => sanitizeWorkspacePath(p));
    const deletedCount = await this.store.deleteWorkspaceFiles(ws.id, safePaths);
    const updatedWs = await this.store.updateWorkspaceMeta(ws.id, { bumpVersion: true });
    this.sseHub.emit(projectId, 'workspace_updated', {
      version: updatedWs.version,
      deleted_paths: safePaths,
    });
    return { deletedCount, version: updatedWs.version };
  }

  async defineEntitySchemas(
    projectId: string,
    projectSlug: string,
    entities: Array<Omit<EntitySchema, 'id' | 'project_id' | 'created_at' | 'updated_at'>>,
  ) {
    const ws = await this.ensureWorkspace(projectId, projectSlug);
    const existing = await this.store.listEntitySchemas(projectId);
    const names = new Set(existing.map((e) => e.collection_name));

    const validated = entities.map((e) => {
      const clean = validateEntitySchemaInput(e);
      names.add(clean.collection_name);
      return clean;
    });

    if (names.size > this.env.MAX_COLLECTIONS_PER_PROJECT) {
      throw new PathGuardError(`Maximum collections per project (${this.env.MAX_COLLECTIONS_PER_PROJECT}) exceeded`);
    }

    const saved = await this.store.upsertEntitySchemas(projectId, validated);
    const updatedWs = await this.store.updateWorkspaceMeta(ws.id, { bumpVersion: true });
    this.sseHub.emit(projectId, 'schema_updated', {
      version: updatedWs.version,
      collections: saved.map((s) => s.collection_name),
    });
    return saved;
  }
}
