import {
  type BackendGenerator,
  type BackendGeneratorInput,
  type GeneratedFile,
  generateDomainMigrationSql,
  generateSeedSql,
} from './types.js';

export class TypeScriptNodeGenerator implements BackendGenerator {
  readonly languageId = 'typescript-node';
  readonly displayName = 'TypeScript (Node.js + Hono + pg)';

  generate(input: BackendGeneratorInput): GeneratedFile[] {
    const files: GeneratedFile[] = [];
    const enabled = input.manifest.enabledModules.filter((m) => m.enabled);

    files.push({
      path: 'backend/package.json',
      content: JSON.stringify(
        {
          name: `${input.manifest.projectSlug}-backend`,
          version: '1.0.0',
          type: 'module',
          scripts: { dev: 'tsx watch src/index.ts', build: 'tsc', start: 'node dist/index.js' },
          dependencies: { '@hono/node-server': '^1.13.7', hono: '^4.7.4', pg: '^8.13.1' },
          devDependencies: { '@types/node': '^22.10.0', '@types/pg': '^8.11.10', tsx: '^4.19.2', typescript: '^5.7.3' },
        },
        null,
        2,
      ),
    });

    files.push({
      path: 'backend/Dockerfile',
      content: `FROM node:22-alpine\nWORKDIR /app\nCOPY package.json ./\nRUN npm install\nCOPY . .\nRUN npm run build\nEXPOSE 4000\nCMD ["node", "dist/index.js"]\n`,
    });

    files.push({
      path: 'backend/migrations/001_domain_schema.sql',
      content: generateDomainMigrationSql(input.schemas),
    });

    if (input.includeSeedSql) {
      files.push({
        path: 'backend/migrations/002_seed_data.sql',
        content: generateSeedSql(input.schemas, input.seedRecords),
      });
    }

    // Generate typed Core Service Client Wrappers STRICTLY for enabled modules
    const clientMethods = enabled
      .map(
        (m) => `  ${m.name}: {
    baseUrl: \`\${GATEWAY_URL}${m.basePath}\`,
    request: (path: string, init?: RequestInit) => fetch(\`\${GATEWAY_URL}${m.basePath}\${path}\`, init),
  },`,
      )
      .join('\n');

    files.push({
      path: 'backend/src/coreClients.ts',
      content: `const GATEWAY_URL = (process.env.API_GATEWAY_BASE_URL || 'http://localhost:8080').replace(/\\/+$/, '');\n\nexport const coreClients = {\n${clientMethods}\n};\n`,
    });

    // Generate CRUD routes with exact total-count pagination for every declared entity
    const routeBlocks = input.schemas
      .map(
        (s) => `
app.get('/api/${s.collection_name}', async (c) => {
  const page = Math.max(1, Number(c.req.query('page') || 1));
  const limit = Math.min(100, Math.max(1, Number(c.req.query('limit') || 20)));
  const offset = (page - 1) * limit;
  const cnt = await pool.query('SELECT COUNT(*)::int AS total FROM ${s.collection_name}');
  const total = cnt.rows[0].total;
  const rows = await pool.query('SELECT * FROM ${s.collection_name} ORDER BY created_at DESC LIMIT $1 OFFSET $2', [limit, offset]);
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
  return c.json({ items: rows.rows, pagination: { page, limit, total_items: total, total_pages: totalPages, has_next: page < totalPages, has_prev: page > 1 } });
});`,
      )
      .join('\n');

    files.push({
      path: 'backend/src/index.ts',
      content: `import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { Pool } from 'pg';

const app = new Hono();
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

app.get('/health', (c) => c.json({ status: 'ok', project: '${input.manifest.projectSlug}' }));
${routeBlocks}

const port = Number(process.env.PORT || 4000);
serve({ fetch: app.fetch, port }, () => console.log(\`Backend listening on :\${port}\`));
`,
    });

    return files;
  }
}
