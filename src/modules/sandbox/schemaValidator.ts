import type { EntityFieldDef, EntitySchema } from '../../db/types.js';

const SNAKE_CASE_RE = /^[a-z][a-z0-9_]{1,48}$/;

const SQL_RESERVED_KEYWORDS = new Set([
  'select', 'insert', 'update', 'delete', 'drop', 'alter', 'create', 'table', 'index',
  'where', 'from', 'join', 'user', 'users', 'order', 'group', 'limit', 'offset', 'grant',
  'revoke', 'union', 'null', 'true', 'false', 'primary', 'foreign', 'references', 'constraint',
]);

const VALID_FIELD_TYPES = new Set(['string', 'number', 'boolean', 'date', 'uuid', 'json', 'enum', 'array']);

export class SchemaValidationError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
    this.name = 'SchemaValidationError';
  }
}

export function validateEntitySchemaInput(
  input: Omit<EntitySchema, 'id' | 'project_id' | 'created_at' | 'updated_at'>,
): Omit<EntitySchema, 'id' | 'project_id' | 'created_at' | 'updated_at'> {
  const col = (input.collection_name ?? '').trim().toLowerCase();
  if (!SNAKE_CASE_RE.test(col)) {
    throw new SchemaValidationError(`collection_name '${col}' must be snake_case (2-49 chars)`);
  }
  if (SQL_RESERVED_KEYWORDS.has(col)) {
    throw new SchemaValidationError(`collection_name '${col}' is a reserved SQL keyword`);
  }
  if (!Array.isArray(input.fields_json) || input.fields_json.length === 0) {
    throw new SchemaValidationError(`Entity '${col}' must declare at least one field`);
  }

  const fieldNames = new Set<string>();
  const cleanFields: EntityFieldDef[] = input.fields_json.map((f) => {
    const name = (f.name ?? '').trim().toLowerCase();
    if (!SNAKE_CASE_RE.test(name)) {
      throw new SchemaValidationError(`Field name '${name}' in '${col}' must be snake_case`);
    }
    if (!VALID_FIELD_TYPES.has(f.type)) {
      throw new SchemaValidationError(`Invalid field type '${f.type}' on '${col}.${name}'`);
    }
    fieldNames.add(name);
    return { ...f, name };
  });

  const filterValid = (arr: string[] | undefined) => (arr ?? []).filter((f) => fieldNames.has(f));

  return {
    collection_name: col,
    display_name: input.display_name?.trim() || col,
    fields_json: cleanFields,
    searchable_fields: filterValid(input.searchable_fields),
    filterable_fields: filterValid(input.filterable_fields),
    sortable_fields: filterValid(input.sortable_fields),
  };
}

export function validateRecordAgainstSchema(
  record: Record<string, unknown>,
  schema: EntitySchema,
  partial = false,
): Record<string, unknown> {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new SchemaValidationError('Record payload must be a JSON object');
  }
  for (const field of schema.fields_json) {
    const val = record[field.name];
    if (val === undefined || val === null) {
      if (!partial && field.required && field.default === undefined) {
        throw new SchemaValidationError(`Missing required field '${field.name}' for collection '${schema.collection_name}'`);
      }
      continue;
    }
    switch (field.type) {
      case 'string':
      case 'uuid':
      case 'date':
        if (typeof val !== 'string') {
          throw new SchemaValidationError(`Field '${field.name}' must be a string`);
        }
        break;
      case 'number':
        if (typeof val !== 'number' || Number.isNaN(val)) {
          throw new SchemaValidationError(`Field '${field.name}' must be a number`);
        }
        break;
      case 'boolean':
        if (typeof val !== 'boolean') {
          throw new SchemaValidationError(`Field '${field.name}' must be a boolean`);
        }
        break;
      case 'enum':
        if (typeof val !== 'string' || (field.enum_values && !field.enum_values.includes(val))) {
          throw new SchemaValidationError(`Field '${field.name}' must be one of [${(field.enum_values ?? []).join(', ')}]`);
        }
        break;
      case 'array':
        if (!Array.isArray(val)) {
          throw new SchemaValidationError(`Field '${field.name}' must be an array`);
        }
        break;
      case 'json':
        if (typeof val !== 'object') {
          throw new SchemaValidationError(`Field '${field.name}' must be a JSON object or array`);
        }
        break;
    }
  }
  return record;
}
