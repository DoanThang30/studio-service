import { describe, expect, it } from 'vitest';
import { createTestHarness } from './testHelpers.js';

const PROJECT_A = '11111111-1111-1111-1111-111111111111';
const PROJECT_B = '22222222-2222-2222-2222-222222222222';

describe('Remote MCP v2 Server (POST /mcp/:projectId)', () => {
  it('rejects missing or invalid Bearer MCP tokens with 401', async () => {
    const { app } = createTestHarness();
    const res = await app.request(`/mcp/${PROJECT_A}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    expect(res.status).toBe(401);
  });

  it('rejects valid MCP token used against a different projectId with 403', async () => {
    const { app, tokenService } = createTestHarness();
    const { plaintextToken } = await tokenService.createToken(PROJECT_A, 'user-1', 'Cursor', ['read', 'write', 'seed']);

    const res = await app.request(`/mcp/${PROJECT_B}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${plaintextToken}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    expect(res.status).toBe(403);
  });

  it('rejects requests with an unauthorized Origin header with 403 (DNS rebinding defense)', async () => {
    const { app, tokenService } = createTestHarness();
    const { plaintextToken } = await tokenService.createToken(PROJECT_A, 'user-1', 'Cursor', ['read']);

    const res = await app.request(`/mcp/${PROJECT_A}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Origin: 'https://evil-site.attacker.com',
        Authorization: `Bearer ${plaintextToken}`,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    expect(res.status).toBe(403);
  });

  it('rejects Mcp-Method and Mcp-Name header/body mismatches with 400', async () => {
    const { app, tokenService } = createTestHarness();
    const { plaintextToken } = await tokenService.createToken(PROJECT_A, 'user-1', 'Cursor', ['read']);

    const resMethod = await app.request(`/mcp/${PROJECT_A}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${plaintextToken}`,
        'Mcp-Method': 'resources/list',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list', params: {} }),
    });
    expect(resMethod.status).toBe(400);

    const resName = await app.request(`/mcp/${PROJECT_A}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${plaintextToken}`,
        'Mcp-Method': 'tools/call',
        'Mcp-Name': 'delete_workspace_files',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'get_project_context', arguments: {} },
      }),
    });
    expect(resName.status).toBe(400);
  });

  it('returns 405 on GET /mcp/:projectId when ENABLE_LEGACY_SSE_COMPAT=false', async () => {
    const { app } = createTestHarness({ ENABLE_LEGACY_SSE_COMPAT: false });
    const res = await app.request(`/mcp/${PROJECT_A}`, { method: 'GET' });
    expect(res.status).toBe(405);
  });

  it('handles valid stateless MCP tools/list and tools/call (get_project_context) with non-cacheable headers', async () => {
    const { app, tokenService } = createTestHarness();
    const { plaintextToken } = await tokenService.createToken(PROJECT_A, 'user-1', 'Cursor', ['read', 'write', 'seed']);

    const resList = await app.request(`/mcp/${PROJECT_A}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Origin: 'http://localhost:5173',
        Authorization: `Bearer ${plaintextToken}`,
        'MCP-Protocol-Version': '2026-07-28',
        'Mcp-Method': 'tools/list',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 10,
        method: 'tools/list',
        params: {
          _meta: {
            'io.modelcontextprotocol/protocolVersion': '2026-07-28',
            'io.modelcontextprotocol/clientCapabilities': {},
          },
        },
      }),
    });
    expect(resList.status).toBe(200);
    expect(resList.headers.get('Cache-Control')).toContain('no-store');
    const bodyList = (await resList.json()) as { result: { tools: Array<{ name: string }> } };
    const toolNames = bodyList.result.tools.map((t) => t.name);
    expect(toolNames).toContain('get_project_context');
    expect(toolNames).toContain('configure_project_modules');
    expect(toolNames).toContain('upsert_workspace_files');
    expect(toolNames).toContain('seed_sandbox_data');
    expect(toolNames.length).toBe(11);

    const resCall = await app.request(`/mcp/${PROJECT_A}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        Authorization: `Bearer ${plaintextToken}`,
        'MCP-Protocol-Version': '2026-07-28',
        'Mcp-Method': 'tools/call',
        'Mcp-Name': 'get_project_context',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 11,
        method: 'tools/call',
        params: {
          name: 'get_project_context',
          arguments: {},
          _meta: {
            'io.modelcontextprotocol/protocolVersion': '2026-07-28',
            'io.modelcontextprotocol/clientCapabilities': {},
          },
        },
      }),
    });
    expect(resCall.status).toBe(200);
    const bodyCall = (await resCall.json()) as { result: { content: Array<{ text: string }> } };
    const parsed = JSON.parse(bodyCall.result.content[0]!.text);
    expect(parsed.project_slug).toBe('demo-shop');
    expect(parsed.enabled_modules.map((m: { name: string }) => m.name)).toEqual(['auth', 'payment', 'file']);
  });
});
