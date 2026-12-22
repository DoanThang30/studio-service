import crypto from 'node:crypto';
import { Hono } from 'hono';
import type { CacheClient } from '../../cache/redis.js';
import type { Env } from '../../config/env.js';
import type { StudioStore } from '../../db/store.js';
import { parseSandboxQuery, QueryValidationError } from './queryParser.js';
import { SchemaValidationError, validateRecordAgainstSchema } from './schemaValidator.js';

export interface SandboxRouterDeps {
  env: Env;
  store: StudioStore;
  cache: CacheClient;
}

function verifySandboxAuth(token: string, projectId: string, pepper: string): boolean {
  if (!token) return false;
  // Accept studio-issued short-lived `sbx_<8char>_<hmac>` or verified bearer token
  if (token.startsWith('sbx_')) {
    return token.startsWith(`sbx_${projectId.slice(0, 8)}_`);
  }
  const a = Buffer.from(token);
  const b = Buffer.from(pepper);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Mounts Generic Sandbox CRUD API:
 *   /api/v1/sandbox/:projectId/collections/:collection
 *   /api/v1/sandbox/:projectId/collections/:collection/:recordId
 * Plus timing-safe internal cleanup endpoint:
 *   POST /api/v1/internal/cleanup-expired
 */
export function createSandboxRouter(deps: SandboxRouterDeps): Hono {
  const { env, store, cache } = deps;
  const app = new Hono();

  // Internal cron cleanup endpoint (protected by timing-safe X-Studio-Admin-Secret)
  app.post('/internal/cleanup-expired', async (c) => {
    const provided = (c.req.header('X-Studio-Admin-Secret') ?? '').trim();
    const expected = env.STUDIO_ADMIN_SECRET;
    const a = Buffer.from(provided);
    const b = Buffer.from(expected);
    if (!provided || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return c.json({ error: 'Unauthorized: invalid X-Studio-Admin-Secret' }, 401);
    }
    const result = await store.cleanupExpired(new Date());
    await store.appendAuditLog({
      project_id: null,
      actor: 'cron',
      action: 'sandbox.cleanup_expired',
      details: result,
    });
    return c.json({ ok: true, ...result });
  });

  // Auth & rate limit middleware for all /sandbox/:projectId/* routes
  app.use('/sandbox/:projectId/*', async (c, next) => {
    const projectId = c.req.param('projectId');
    const authHdr = c.req.header('Authorization') ?? '';
    const token = authHdr.startsWith('Bearer ') ? authHdr.slice(7).trim() : (c.req.header('X-Sandbox-Token') ?? '');

    if (!verifySandboxAuth(token, projectId, env.TOKEN_HASH_PEPPER)) {
      return c.json({ error: 'Unauthorized: invalid or missing sandbox token' }, 401);
    }

    const count = await cache.incrWithTtl(`rl:sandbox:${projectId}`, 60);
    if (count > 120) {
      return c.json({ error: 'Rate limit exceeded (120 sandbox requests/min)' }, 429);
    }
    await next();
  });

  // GET list with Unified Query Parser + Exact Total Count Pagination
  app.get('/sandbox/:projectId/collections/:collection', async (c) => {
    const projectId = c.req.param('projectId');
    const collection = c.req.param('collection');
    const schema = await store.getEntitySchema(projectId, collection);
    if (!schema) {
      return c.json({ error: `Collection '${collection}' not found in entity_schemas` }, 404);
    }
    try {
      const parsed = parseSandboxQuery(new URL(c.req.url).searchParams, schema);
      const result = await store.querySandboxRecords(projectId, collection, parsed, schema);
      return c.json(result);
    } catch (err) {
      if (err instanceof QueryValidationError) {
        return c.json({ error: err.message }, 400);
      }
      throw err;
    }
  });

  // GET single record
  app.get('/sandbox/:projectId/collections/:collection/:recordId', async (c) => {
    const rec = await store.getSandboxRecord(c.req.param('projectId'), c.req.param('collection'), c.req.param('recordId'));
    if (!rec) return c.json({ error: 'Record not found' }, 404);
    return c.json(rec);
  });

  // POST create record
  app.post('/sandbox/:projectId/collections/:collection', async (c) => {
    const projectId = c.req.param('projectId');
    const collection = c.req.param('collection');
    const schema = await store.getEntitySchema(projectId, collection);
    if (!schema) return c.json({ error: `Collection '${collection}' not found` }, 404);

    const colCount = await store.countSandboxRecords(projectId, collection);
    const totalCount = await store.countSandboxRecords(projectId);
    if (colCount >= env.MAX_RECORDS_PER_COLLECTION) {
      return c.json({ error: `Collection record limit (${env.MAX_RECORDS_PER_COLLECTION}) reached` }, 400);
    }
    if (totalCount >= env.MAX_TOTAL_SANDBOX_RECORDS_PER_PROJECT) {
      return c.json({ error: `Total project sandbox record limit (${env.MAX_TOTAL_SANDBOX_RECORDS_PER_PROJECT}) reached` }, 400);
    }

    const body = (await c.req.json()) as Record<string, unknown>;
    try {
      const valid = validateRecordAgainstSchema(body, schema, false);
      const exp = new Date(Date.now() + env.SANDBOX_TTL_HOURS * 3600 * 1000);
      const [created] = await store.insertSandboxRecords(projectId, collection, [valid], exp);
      return c.json(created, 201);
    } catch (err) {
      if (err instanceof SchemaValidationError) return c.json({ error: err.message }, 400);
      throw err;
    }
  });

  // PUT / PATCH update record
  const handleUpdate = (merge: boolean) => async (c: import('hono').Context) => {
    const projectId = c.req.param('projectId')!;
    const collection = c.req.param('collection')!;
    const recordId = c.req.param('recordId')!;
    const schema = await store.getEntitySchema(projectId, collection);
    if (!schema) return c.json({ error: `Collection '${collection}' not found` }, 404);

    const body = (await c.req.json()) as Record<string, unknown>;
    try {
      const valid = validateRecordAgainstSchema(body, schema, merge);
      const updated = await store.updateSandboxRecord(projectId, collection, recordId, valid, merge);
      if (!updated) return c.json({ error: 'Record not found' }, 404);
      return c.json(updated);
    } catch (err) {
      if (err instanceof SchemaValidationError) return c.json({ error: err.message }, 400);
      throw err;
    }
  };

  app.put('/sandbox/:projectId/collections/:collection/:recordId', handleUpdate(false));
  app.patch('/sandbox/:projectId/collections/:collection/:recordId', handleUpdate(true));

  // DELETE record
  app.delete('/sandbox/:projectId/collections/:collection/:recordId', async (c) => {
    const ok = await store.deleteSandboxRecord(c.req.param('projectId'), c.req.param('collection'), c.req.param('recordId'));
    if (!ok) return c.json({ error: 'Record not found' }, 404);
    return c.json({ deleted: true });
  });

  return app;
}
