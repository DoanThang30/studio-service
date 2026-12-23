import { describe, expect, it } from 'vitest';
import { createStudioApp } from '../src/app.js';
import { MemoryCache } from '../src/cache/redis.js';
import { MemoryStudioStore } from '../src/db/store.js';
import { createFakeGatewayClient, makeTestEnv } from './testHelpers.js';

function createMultiUserHarness() {
  const env = makeTestEnv();
  const store = new MemoryStudioStore();
  const cache = new MemoryCache();
  const { client: baseClient } = createFakeGatewayClient(env);

  // Realistic multi-user OIDC session verifier: NEVER echoes requested projectId into projectIds
  const gatewayClient = {
    ...baseClient,
    controlPlane: {
      ...baseClient.controlPlane,
      async verifyUserSession(bearerToken: string) {
        if (bearerToken === 'google-token-alice') {
          return { userId: 'google-sub-alice', email: 'huy.personal@gmail.com', projectIds: [], isAdmin: false };
        }
        if (bearerToken === 'google-token-bob') {
          return { userId: 'google-sub-bob', email: 'huy.work@gmail.com', projectIds: [], isAdmin: false };
        }
        if (bearerToken === env.STUDIO_ADMIN_SECRET) {
          return {
            userId: '00000000-0000-0000-0000-000000000001',
            email: 'studio-admin@local',
            projectIds: [],
            isAdmin: true,
          };
        }
        return null;
      },
    },
  };

  const ctx = createStudioApp({ env, store, cache, gatewayClient });
  return { ...ctx, env, store, cache };
}

describe('Per-user tenant isolation in Studio', () => {
  it('assigns two different Google accounts completely separate workspaces (never 00000000-...-0001)', async () => {
    const { app } = createMultiUserHarness();

    const aliceRes = await app.request('/api/v1/my-projects', {
      headers: { Authorization: 'Bearer google-token-alice' },
    });
    expect(aliceRes.status).toBe(200);
    const aliceBody = (await aliceRes.json()) as {
      user: { id: string; email: string };
      projects: Array<{ project_id: string; project_name: string }>;
    };

    const bobRes = await app.request('/api/v1/my-projects', {
      headers: { Authorization: 'Bearer google-token-bob' },
    });
    expect(bobRes.status).toBe(200);
    const bobBody = (await bobRes.json()) as {
      user: { id: string; email: string };
      projects: Array<{ project_id: string; project_name: string }>;
    };

    expect(aliceBody.projects).toHaveLength(1);
    expect(bobBody.projects).toHaveLength(1);
    const aliceProjectId = aliceBody.projects[0]!.project_id;
    const bobProjectId = bobBody.projects[0]!.project_id;

    expect(aliceProjectId).not.toBe('00000000-0000-0000-0000-000000000001');
    expect(bobProjectId).not.toBe('00000000-0000-0000-0000-000000000001');
    expect(aliceProjectId).not.toBe(bobProjectId);

    // Calling /my-projects again returns the exact same workspace idempotently
    const aliceRes2 = await app.request('/api/v1/my-projects', {
      headers: { Authorization: 'Bearer google-token-alice' },
    });
    const aliceBody2 = (await aliceRes2.json()) as { projects: Array<{ project_id: string }> };
    expect(aliceBody2.projects[0]!.project_id).toBe(aliceProjectId);
  });

  it('blocks cross-tenant IDOR (403) across studio, blueprint, MCP tokens, entitlement, checkout, export & SSE', async () => {
    const { app } = createMultiUserHarness();

    const aliceRes = await app.request('/api/v1/my-projects', {
      headers: { Authorization: 'Bearer google-token-alice' },
    });
    const aliceProjectId = ((await aliceRes.json()) as { projects: Array<{ project_id: string }> }).projects[0]!
      .project_id;

    // Alice can read her own studio state and create an MCP token
    const aliceStudio = await app.request(`/api/v1/projects/${aliceProjectId}/studio`, {
      headers: { Authorization: 'Bearer google-token-alice' },
    });
    expect(aliceStudio.status).toBe(200);

    const aliceToken = await app.request(`/api/v1/projects/${aliceProjectId}/mcp-tokens`, {
      method: 'POST',
      headers: { Authorization: 'Bearer google-token-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Alice Cursor' }),
    });
    expect(aliceToken.status).toBe(201);

    // Bob trying to access ANY endpoint on Alice's projectId must receive 403 Forbidden
    const bobHeaders = { Authorization: 'Bearer google-token-bob', 'Content-Type': 'application/json' };
    const checks = [
      app.request(`/api/v1/projects/${aliceProjectId}/studio`, { headers: bobHeaders }),
      app.request(`/api/v1/projects/${aliceProjectId}/blueprint`, { headers: bobHeaders }),
      app.request(`/api/v1/projects/${aliceProjectId}/blueprint`, {
        method: 'PUT',
        headers: bobHeaders,
        body: JSON.stringify({ payment: { enabled: false } }),
      }),
      app.request(`/api/v1/projects/${aliceProjectId}/mcp-tokens`, {
        method: 'POST',
        headers: bobHeaders,
        body: JSON.stringify({ name: 'Stolen Token' }),
      }),
      app.request(`/api/v1/projects/${aliceProjectId}/mcp-snippets`, { headers: bobHeaders }),
      app.request(`/api/v1/projects/${aliceProjectId}/entitlement`, { headers: bobHeaders }),
      app.request(`/api/v1/projects/${aliceProjectId}/checkout`, {
        method: 'POST',
        headers: { ...bobHeaders, 'Idempotency-Key': 'bob-idem-1' },
      }),
      app.request(`/api/v1/projects/${aliceProjectId}/export`, {
        method: 'POST',
        headers: bobHeaders,
        body: JSON.stringify({ target_backend_lang: 'typescript-node' }),
      }),
      app.request(`/api/v1/projects/${aliceProjectId}/events`, { headers: bobHeaders }),
    ];

    const responses = await Promise.all(checks);
    for (const r of responses) {
      expect(r.status).toBe(403);
    }
  });

  it('blocks normal users from accessing legacy unowned workspace 00000000-...-0001 while allowing Studio admin', async () => {
    const { app, store, env } = createMultiUserHarness();
    const legacyId = '00000000-0000-0000-0000-000000000001';

    // Simulate pre-migration legacy workspace row with empty owner_user_id
    await store.getOrCreateWorkspace(legacyId, 'project-00000000', 48);

    const aliceLegacy = await app.request(`/api/v1/projects/${legacyId}/studio`, {
      headers: { Authorization: 'Bearer google-token-alice' },
    });
    expect(aliceLegacy.status).toBe(403);

    const bobLegacy = await app.request(`/api/v1/projects/${legacyId}/studio`, {
      headers: { Authorization: 'Bearer google-token-bob' },
    });
    expect(bobLegacy.status).toBe(403);

    // Random unowned project UUID is also forbidden for normal users
    const randomRes = await app.request('/api/v1/projects/11111111-2222-3333-4444-555555555555/studio', {
      headers: { Authorization: 'Bearer google-token-alice' },
    });
    expect(randomRes.status).toBe(403);

    // Studio admin secret can still inspect legacy workspaces
    const adminLegacy = await app.request(`/api/v1/projects/${legacyId}/studio`, {
      headers: { Authorization: `Bearer ${env.STUDIO_ADMIN_SECRET}` },
    });
    expect(adminLegacy.status).toBe(200);
  });

  it('allows creating additional isolated projects via POST /api/v1/my-projects and isolates them per user', async () => {
    const { app } = createMultiUserHarness();

    const invalidRes = await app.request('/api/v1/my-projects', {
      method: 'POST',
      headers: { Authorization: 'Bearer google-token-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '   ' }),
    });
    expect(invalidRes.status).toBe(400);

    const createRes = await app.request('/api/v1/my-projects', {
      method: 'POST',
      headers: { Authorization: 'Bearer google-token-alice', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Coffee Shop POS' }),
    });
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { project_id: string; project_name: string };
    expect(created.project_name).toBe('Coffee Shop POS');

    // Alice can open it, Bob gets 403, and Bob's /my-projects does not list it
    const aliceOpen = await app.request(`/api/v1/projects/${created.project_id}/studio`, {
      headers: { Authorization: 'Bearer google-token-alice' },
    });
    expect(aliceOpen.status).toBe(200);

    const bobOpen = await app.request(`/api/v1/projects/${created.project_id}/studio`, {
      headers: { Authorization: 'Bearer google-token-bob' },
    });
    expect(bobOpen.status).toBe(403);

    const bobList = await app.request('/api/v1/my-projects', {
      headers: { Authorization: 'Bearer google-token-bob' },
    });
    const bobProjects = ((await bobList.json()) as { projects: Array<{ project_id: string }> }).projects;
    expect(bobProjects.some((p) => p.project_id === created.project_id)).toBe(false);
  });

  it('does not inject hardcoded 00000000-...-0001 into OAuth login redirect when projectId is omitted', async () => {
    const { app } = createMultiUserHarness();
    const res = await app.request('/api/v1/auth/login/google');
    expect(res.status).toBe(302);
    const location = res.headers.get('Location') ?? '';
    expect(location).toContain('connector_id=google');
    expect(location).not.toContain('00000000-0000-0000-0000-000000000001');
  });
});
