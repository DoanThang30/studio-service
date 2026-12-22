import { Hono } from 'hono';
import { McpServer, createMcpHandler } from '@modelcontextprotocol/server';
import type { ApiGatewayClient } from '../../clients/apiGatewayClient.js';
import type { CacheClient } from '../../cache/redis.js';
import type { Env } from '../../config/env.js';
import type { StudioStore } from '../../db/store.js';
import type { McpScope } from '../../db/types.js';
import type { SseHub } from '../../realtime/sseHub.js';
import type { TokenService } from '../workspace/tokenService.js';
import type { WorkspaceService } from '../workspace/workspaceService.js';
import { registerStudioMcpTools } from './tools.js';
import { registerStudioMcpResources } from './resources.js';

export interface McpRouterDeps {
  env: Env;
  store: StudioStore;
  cache: CacheClient;
  tokenService: TokenService;
  workspaceService: WorkspaceService;
  gatewayClient: ApiGatewayClient;
  sseHub: SseHub;
}

/**
 * Mounts the per-project Remote MCP v2 Streamable HTTP endpoint (`POST /mcp/:projectId`),
 * compliant with MCP 2026-07-28 stateless spec + strict Origin / Bearer / Header consistency / Rate Limit guards.
 */
export function createMcpRouter(deps: McpRouterDeps): Hono {
  const { env, store, cache, tokenService, workspaceService, gatewayClient, sseHub } = deps;
  const app = new Hono();

  const allowedOriginHostnames = new Set(
    env.mcpAllowedOriginList
      .map((o) => {
        try {
          return new URL(o).hostname.toLowerCase();
        } catch {
          return o.toLowerCase();
        }
      })
      .filter(Boolean),
  );

  app.post('/:projectId', async (c) => {
    const projectId = c.req.param('projectId');

    // 1. DNS Rebinding Defense: Validate Origin header if present
    const origin = c.req.header('Origin');
    if (origin) {
      let host = '';
      try {
        host = new URL(origin).hostname.toLowerCase();
      } catch {
        return c.json({ error: 'Forbidden: malformed Origin header' }, 403);
      }
      if (!allowedOriginHostnames.has(host)) {
        return c.json({ error: `Forbidden: Origin '${origin}' is not in MCP_ALLOWED_ORIGINS` }, 403);
      }
    }

    // 2. Bearer MCP Token Authentication & Strict Project Binding
    const authHeader = c.req.header('Authorization') ?? '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const authResult = await tokenService.verifyBearerToken(bearer, projectId);
    if (!authResult.valid) {
      return c.json({ error: authResult.reason }, authResult.status);
    }

    // 3. Per-token Upstash Redis Rate Limiting (60 tool calls / minute)
    const rateCount = await cache.incrWithTtl(`rl:mcp:${authResult.token.id}`, 60);
    if (rateCount > 60) {
      return c.json({ error: 'Rate limit exceeded (60 MCP requests/min)' }, 429);
    }

    // 4. Validate MCP Routing Header consistency (Mcp-Method / Mcp-Name vs JSON-RPC body)
    const rawBody = await c.req.text();
    let parsedJson: { method?: string; params?: { name?: string } } | null = null;
    try {
      parsedJson = JSON.parse(rawBody) as { method?: string; params?: { name?: string } };
    } catch {
      return c.json({ jsonrpc: '2.0', error: { code: -32700, message: 'Parse error: invalid JSON' } }, 400);
    }

    const hdrMethod = c.req.header('Mcp-Method');
    if (hdrMethod && parsedJson?.method && hdrMethod !== parsedJson.method) {
      return c.json(
        { error: `Header/body mismatch: Mcp-Method '${hdrMethod}' != JSON-RPC method '${parsedJson.method}'` },
        400,
      );
    }
    const hdrName = c.req.header('Mcp-Name');
    if (hdrName && parsedJson?.params?.name && hdrName !== parsedJson.params.name) {
      return c.json(
        { error: `Header/body mismatch: Mcp-Name '${hdrName}' != tool name '${parsedJson.params.name}'` },
        400,
      );
    }

    // 5. Dispatch through official @modelcontextprotocol/server v2 stateless handler
    const scopes = new Set<McpScope>(authResult.token.scopes);
    const handler = createMcpHandler(
      () => {
        const srv = new McpServer({ name: `studio-mcp-${projectId.slice(0, 8)}`, version: '1.0.0' });
        const toolDeps = { projectId, scopes, store, workspaceService, gatewayClient, sseHub, env };
        registerStudioMcpTools(srv, toolDeps);
        registerStudioMcpResources(srv, toolDeps);
        return srv;
      },
      {
        // 2026-07-28 stateless mode by default; legacy 2025-11-25 compat toggleable via env
        legacy: env.ENABLE_LEGACY_SSE_COMPAT ? 'stateless' : 'reject',
        responseMode: 'json',
      },
    );

    // Clone request with the already-read body so createMcpHandler can consume it cleanly
    const forwardedReq = new Request(c.req.url, {
      method: 'POST',
      headers: c.req.raw.headers,
      body: rawBody,
    });

    const response = await handler.fetch(forwardedReq, {
      authInfo: {
        token: bearer,
        clientId: authResult.token.id,
        scopes: authResult.token.scopes,
      },
    });

    // Enforce non-cacheable tenant-scoped responses
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-store, private');
    return new Response(response.body, { status: response.status, headers });
  });

  // Explicit 405 on GET unless legacy SSE compat is enabled
  app.get('/:projectId', (c) => {
    if (!env.ENABLE_LEGACY_SSE_COMPAT) {
      return c.json({ error: 'Method Not Allowed: MCP 2026-07-28 uses stateless POST /mcp/:projectId only' }, 405);
    }
    return c.json({ status: 'legacy_sse_compat_enabled', endpoint: `${env.PUBLIC_STUDIO_URL}/mcp/${c.req.param('projectId')}` }, 200);
  });

  return app;
}
