import type { ProjectManifest } from '../../../clients/apiGatewayClient.js';
import type { EntitySchema, SandboxRecord } from '../../../db/types.js';

export interface GeneratedFile {
  path: string; // Relative path inside export archive, e.g. "backend/src/index.ts"
  content: string;
}

export interface BackendGeneratorInput {
  manifest: ProjectManifest;
  schemas: EntitySchema[];
  seedRecords: Record<string, SandboxRecord[]>;
  includeSeedSql: boolean;
}

/**
 * Strategy Pattern Port for generating target-language Backend boilerplate upon export.
 * Adding new languages (e.g. Python FastAPI, Java Spring) only requires implementing this interface.
 */
export interface BackendGenerator {
  readonly languageId: string; // typescript-node | csharp-dotnet | go
  readonly displayName: string;
  generate(input: BackendGeneratorInput): GeneratedFile[];
}

export function generateDomainMigrationSql(schemas: EntitySchema[]): string {
  const lines: string[] = [
    '-- Auto-generated Domain Schema Migration from Studio entity_schemas',
    '',
  ];
  for (const s of schemas) {
    const colLines = ['  id UUID PRIMARY KEY DEFAULT gen_random_uuid()'];
    for (const f of s.fields_json) {
      const sqlType = mapFieldToPgType(f.type);
      const notNull = f.required ? ' NOT NULL' : '';
      const uniq = f.unique ? ' UNIQUE' : '';
      colLines.push(`  ${f.name} ${sqlType}${notNull}${uniq}`);
    }
    colLines.push('  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()');
    colLines.push('  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()');
    lines.push(`CREATE TABLE IF NOT EXISTS ${s.collection_name} (\n${colLines.join(',\n')}\n);\n`);
  }
  return lines.join('\n');
}

export function generateSeedSql(schemas: EntitySchema[], seedRecords: Record<string, SandboxRecord[]>): string {
  const lines: string[] = ['-- Optional Seed Data exported from Studio Sandbox', ''];
  for (const s of schemas) {
    const recs = seedRecords[s.collection_name] ?? [];
    for (const rec of recs) {
      const cols = s.fields_json.map((f) => f.name).filter((n) => rec.data[n] !== undefined);
      if (cols.length === 0) continue;
      const vals = cols.map((c) => sqlLiteral(rec.data[c]));
      lines.push(`INSERT INTO ${s.collection_name} (${cols.join(', ')}) VALUES (${vals.join(', ')});`);
    }
  }
  return lines.join('\n') + '\n';
}

function mapFieldToPgType(type: string): string {
  switch (type) {
    case 'number':
      return 'NUMERIC';
    case 'boolean':
      return 'BOOLEAN';
    case 'date':
      return 'TIMESTAMPTZ';
    case 'uuid':
      return 'UUID';
    case 'json':
    case 'array':
      return 'JSONB';
    default:
      return 'TEXT';
  }
}

function sqlLiteral(v: unknown): string {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  const str = typeof v === 'object' ? JSON.stringify(v) : String(v);
  return `'${str.replace(/'/g, "''")}'`;
}
