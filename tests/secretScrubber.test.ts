import { describe, expect, it } from 'vitest';
import { scanExportFiles } from '../src/modules/export/secretScrubber.js';
import { createTestHarness, makeTestEnv } from './testHelpers.js';

const PROJECT_ID = '66666666-6666-6666-6666-666666666666';

describe('Hard-Fail SecretScrubber', () => {
  it('detects known platform keys, DB/Redis credentials, mcp_live_ tokens, and JWT patterns', () => {
    const env = makeTestEnv();

    const report = scanExportFiles(
      [
        { path: 'frontend/src/a.ts', content: `const k = "${env.PLATFORM_API_GATEWAY_KEY}";` },
        { path: 'frontend/src/b.ts', content: 'const db = "postgresql://postgres:secretpass@db.supabase.co:5432/postgres";' },
        { path: 'frontend/src/c.ts', content: 'const redis = "rediss://default:abc123pass@upstash.io:6379";' },
        { path: 'frontend/src/d.ts', content: 'const mcp = "mcp_live_1234567890abcdef123456";' },
        {
          path: 'frontend/src/e.ts',
          content: 'const jwt = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";',
        },
      ],
      env,
    );

    expect(report.passed).toBe(false);
    expect(report.findings.length).toBeGreaterThanOrEqual(5);
    expect(report.findings.some((f) => f.rule === 'known_secret:PLATFORM_API_GATEWAY_KEY')).toBe(true);
    expect(report.findings.some((f) => f.rule === 'regex:postgres_uri_with_password')).toBe(true);
    expect(report.findings.some((f) => f.rule === 'regex:redis_uri_with_password')).toBe(true);
    expect(report.findings.some((f) => f.rule === 'regex:mcp_live_token')).toBe(true);
    expect(report.findings.some((f) => f.rule === 'regex:jwt_token')).toBe(true);
  });

  it('aborts export hard with status FAILED when a workspace file leaks a real platform secret', async () => {
    const { env, workspaceService, orchestrator, tracker, store } = createTestHarness({ PAYWALL_ENABLED: false });

    await workspaceService.upsertFiles(PROJECT_ID, 'demo-shop', {
      files: [
        {
          path: '/src/App.tsx',
          content: `export const leaked = "${env.PLATFORM_API_GATEWAY_KEY}";`,
        },
      ],
      updatedBy: 'MCP',
    });

    const job = await orchestrator.runExport({
      projectId: PROJECT_ID,
      userId: 'user-owner-001',
      targetBackendLang: 'typescript-node',
      docLocale: 'en',
      includeSeedSql: false,
    });

    expect(job.status).toBe('FAILED');
    expect(job.scrubber_report?.passed).toBe(false);
    expect(job.error_message).toMatch(/SecretScrubber/i);
    // Archive MUST NOT be uploaded to File Service
    expect(tracker.uploadedFiles).toHaveLength(0);
    // Security alert logged to audit table
    const logs = await store.listAuditLogs(PROJECT_ID);
    expect(logs.some((l) => l.action === 'export.scrubber_blocked')).toBe(true);
  });
});
