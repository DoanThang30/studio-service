import type { EntitySchema } from '../../db/types.js';

export type FilterOp = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'between';

export interface ParsedFilter {
  field: string;
  operator: FilterOp;
  value: unknown;
}

export interface ParsedSort {
  field: string;
  direction: 'asc' | 'desc';
}

export interface ParsedSandboxQuery {
  q: string;
  filters: ParsedFilter[];
  sorts: ParsedSort[];
  page: number;
  limit: number;
}

export class QueryValidationError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
    this.name = 'QueryValidationError';
  }
}

const VALID_OPS = new Set<FilterOp>(['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'between']);
const FILTER_KEY_RE = /^filter\[([a-zA-Z0-9_]+)\](?:\[([a-zA-Z]+)\])?$/;
const SAFE_IDENT_RE = /^[a-z_][a-z0-9_]*$/;

/**
 * Parses & strictly validates Sandbox CRUD query parameters against EntitySchema whitelists
 * (`filterable_fields`, `sortable_fields`, `searchable_fields`).
 * Rejects any SQL injection attempt or non-whitelisted field with QueryValidationError (HTTP 400).
 */
export function parseSandboxQuery(searchParams: URLSearchParams, schema: EntitySchema): ParsedSandboxQuery {
  const q = (searchParams.get('q') ?? '').trim();

  const rawPage = Number(searchParams.get('page') ?? '1');
  const rawLimit = Number(searchParams.get('limit') ?? '20');
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isInteger(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, 100) : 20;

  const filterable = new Set(schema.filterable_fields);
  const sortable = new Set([...schema.sortable_fields, 'created_at']);
  const fieldTypes = new Map(schema.fields_json.map((f) => [f.name, f.type]));

  const filters: ParsedFilter[] = [];
  for (const [key, rawVal] of searchParams.entries()) {
    if (!key.startsWith('filter[')) continue;
    const match = FILTER_KEY_RE.exec(key);
    if (!match) {
      throw new QueryValidationError(`Malformed filter parameter: ${key}`);
    }
    const field = match[1];
    const op = (match[2]?.toLowerCase() || 'eq') as FilterOp;

    if (!SAFE_IDENT_RE.test(field) || !filterable.has(field)) {
      throw new QueryValidationError(`Field '${field}' is not in filterable_fields whitelist`);
    }
    if (!VALID_OPS.has(op)) {
      throw new QueryValidationError(`Unsupported filter operator '${op}'`);
    }

    const fType = fieldTypes.get(field) ?? 'string';
    const coerced = coerceValue(field, op, fType, rawVal);
    filters.push({ field, operator: op, value: coerced });
  }

  const sorts: ParsedSort[] = [];
  const rawSort = (searchParams.get('sort') ?? '').trim();
  if (rawSort) {
    for (const part of rawSort.split(',')) {
      const p = part.trim();
      if (!p) continue;
      const direction: 'asc' | 'desc' = p.startsWith('-') ? 'desc' : 'asc';
      const field = p.replace(/^[-+]/, '');
      if (!SAFE_IDENT_RE.test(field) || !sortable.has(field)) {
        throw new QueryValidationError(`Field '${field}' is not in sortable_fields whitelist`);
      }
      sorts.push({ field, direction });
    }
  }

  return { q, filters, sorts, page, limit };
}

function coerceValue(field: string, op: FilterOp, fType: string, raw: string): unknown {
  const coerceScalar = (s: string): unknown => {
    const trimmed = s.trim();
    if (fType === 'number') {
      const n = Number(trimmed);
      if (trimmed === '' || Number.isNaN(n)) {
        throw new QueryValidationError(`Filter '${field}' expects a number, got '${trimmed}'`);
      }
      return n;
    }
    if (fType === 'boolean') {
      if (trimmed === 'true') return true;
      if (trimmed === 'false') return false;
      throw new QueryValidationError(`Filter '${field}' expects a boolean, got '${trimmed}'`);
    }
    return trimmed;
  };

  if (op === 'in') {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length === 0) {
      throw new QueryValidationError(`Operator 'in' on '${field}' requires at least one value`);
    }
    return parts.map(coerceScalar);
  }
  if (op === 'between') {
    const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length !== 2) {
      throw new QueryValidationError(`Operator 'between' on '${field}' requires exactly 2 comma-separated values`);
    }
    return [coerceScalar(parts[0]), coerceScalar(parts[1])];
  }
  return coerceScalar(raw);
}
