import { describe, expect, it } from 'vitest';
import { PathGuardError, sanitizeWorkspacePath } from '../src/modules/workspace/pathGuard.js';
import { createTestHarness } from './testHelpers.js';

const PROJECT_ID = '33333333-3333-3333-3333-333333333333';

describe('PathGuard & WorkspaceService quotas / SSE', () => {
  it('blocks path traversal attempts and forbidden files (.env, executables)', () => {
    expect(() => sanitizeWorkspacePath('../../etc/passwd')).toThrow(PathGuardError);
    expect(() => sanitizeWorkspacePath('/src/../../../secret.ts')).toThrow(PathGuardError);
    expect(() => sanitizeWorkspacePath('.env')).toThrow(PathGuardError);
    expect(() => sanitizeWorkspacePath('/.env.production')).toThrow(PathGuardError);
    expect(() => sanitizeWorkspacePath('/bin/payload.exe')).toThrow(PathGuardError);
    expect(() => sanitizeWorkspacePath('C:\\Windows\\System32\\cmd.exe')).toThrow(PathGuardError);

    expect(sanitizeWorkspacePath('src/App.tsx')).toBe('/src/App.tsx');
    expect(sanitizeWorkspacePath('/src//components/Button.tsx')).toBe('/src/components/Button.tsx');
  });

  it('hard-blocks saving hardcoded secrets into workspace files', async () => {
    const { workspaceService } = createTestHarness();
    await expect(
      workspaceService.upsertFiles(PROJECT_ID, 'demo-shop', {
        files: [{ path: '/src/leak.ts', content: 'export const k = "sk_live_1234567890abcdef123456";' }],
        updatedBy: 'MCP',
      }),
    ).rejects.toThrow(/hardcoded secret/i);
  });

  it('enforces single-file byte limit and max files per workspace', async () => {
    const { workspaceService } = createTestHarness({
      MAX_FILES_PER_WORKSPACE: 2,
      MAX_SINGLE_FILE_BYTES: 64,
    });

    // Oversized file rejected
    await expect(
      workspaceService.upsertFiles(PROJECT_ID, 'demo-shop', {
        files: [{ path: '/src/Big.tsx', content: 'x'.repeat(100) }],
        updatedBy: 'MCP',
      }),
    ).rejects.toThrow(/exceeds max|size/i);

    // Exceeding file count cap rejected
    await expect(
      workspaceService.upsertFiles(PROJECT_ID, 'demo-shop', {
        files: [
          { path: '/src/A.tsx', content: 'export const A = 1;' },
          { path: '/src/B.tsx', content: 'export const B = 2;' },
          { path: '/src/C.tsx', content: 'export const C = 3;' },
        ],
        updatedBy: 'MCP',
      }),
    ).rejects.toThrow(/file limit/i);
  });

  it('emits workspace_updated SSE event and bumps workspace version on upsert & delete', async () => {
    const { workspaceService, sseHub } = createTestHarness();
    const events: Array<{ type: string; payload: Record<string, unknown> }> = [];
    const unsub = sseHub.subscribe(PROJECT_ID, (evt) => events.push({ type: evt.type, payload: evt.payload }));

    const res1 = await workspaceService.upsertFiles(PROJECT_ID, 'demo-shop', {
      files: [{ path: '/src/App.tsx', content: 'export default function App() { return <h1>Hi</h1>; }' }],
      updatedBy: 'MCP',
    });
    expect(res1.workspace.version).toBe(2);
    expect(events).toHaveLength(1);
    expect(events[0]!.type).toBe('workspace_updated');

    const res2 = await workspaceService.deleteFiles(PROJECT_ID, ['/src/App.tsx']);
    expect(res2.deletedCount).toBe(1);
    expect(events).toHaveLength(2);
    expect(events[1]!.type).toBe('workspace_updated');
    unsub();
  });
});
