import { z } from 'zod';

const boolStr = z
  .union([z.boolean(), z.string()])
  .transform((v) => (typeof v === 'boolean' ? v : ['true', '1', 'yes'].includes(v.toLowerCase().trim())));

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(8085),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PUBLIC_STUDIO_URL: z.string().url().default('http://localhost:8085'),
  STUDIO_UI_ORIGINS: z.string().default('http://localhost:5173,http://localhost:8085'),
  MCP_ALLOWED_ORIGINS: z.string().default('http://localhost:5173,http://localhost:8085'),
  STUDIO_ADMIN_SECRET: z.string().min(8).default('dev-studio-admin-secret-change-me'),
  TOKEN_HASH_PEPPER: z.string().min(8).default('dev-token-hash-pepper-change-me'),
  ENABLE_LEGACY_SSE_COMPAT: boolStr.default(false),
  DEFAULT_LOCALE: z.enum(['en', 'vi']).default('en'),

  // Supabase PostgreSQL
  DATABASE_URL: z.string().optional().default(''),
  DIRECT_URL: z.string().optional().default(''),
  DB_SCHEMA: z
    .string()
    .regex(/^[a-z_][a-z0-9_]*$/)
    .default('svc_studio'),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(50).default(10),

  // Upstash Redis
  UPSTASH_REDIS_URL: z.string().optional().default(''),
  REDIS_KEY_PREFIX: z.string().default('studio:'),

  // Single API Gateway & Control Plane
  API_GATEWAY_BASE_URL: z.string().default('http://localhost:8080'),
  API_GATEWAY_TIMEOUT_MS: z.coerce.number().int().min(500).max(60000).default(8000),
  STUDIO_CONTROL_PLANE_KEY: z.string().default('dev-control-plane-key'),
  PLATFORM_API_GATEWAY_KEY: z.string().default('dev-platform-gateway-key'),
  PLATFORM_PAYMENT_PROVIDER: z.string().default('payos'),
  PLATFORM_PAYMENT_WEBHOOK_SECRET: z.string().default('dev-platform-payment-webhook-secret'),
  PLATFORM_DEFAULT_FILE_BUCKET: z.string().default('studio-exports'),

  // Auth App (OIDC / OAuth2 for Google & GitHub Sign-In)
  AUTH_SERVICE_PUBLIC_URL: z.string().optional().default(''),
  AUTH_CLIENT_ID: z.string().default('studio-web'),
  AUTH_CLIENT_SECRET: z.string().optional().default(''),
  AUTH_GOOGLE_CONNECTOR_ID: z.string().default('google'),
  AUTH_GITHUB_CONNECTOR_ID: z.string().default('github'),

  // Monetization & Quotas
  PAYWALL_ENABLED: boolStr.default(true),
  EXPORT_PRICE_AMOUNT: z.coerce.number().int().positive().default(190000),
  EXPORT_CURRENCY: z.string().length(3).default('VND'),
  MAX_FILES_PER_WORKSPACE: z.coerce.number().int().min(1).default(150),
  MAX_SINGLE_FILE_BYTES: z.coerce.number().int().min(1024).default(524288),
  MAX_COLLECTIONS_PER_PROJECT: z.coerce.number().int().min(1).default(20),
  MAX_RECORDS_PER_COLLECTION: z.coerce.number().int().min(1).default(50),
  MAX_TOTAL_SANDBOX_RECORDS_PER_PROJECT: z.coerce.number().int().min(1).default(500),
  SANDBOX_TTL_HOURS: z.coerce.number().int().min(1).default(48),
  EXPORT_ZIP_PRESIGN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
});

export type Env = z.infer<typeof envSchema> & {
  studioUiOriginList: string[];
  mcpAllowedOriginList: string[];
};

export function loadEnv(raw: Record<string, string | undefined> = process.env): Env {
  const parsed = envSchema.parse(raw);
  const split = (s: string) =>
    s
      .split(',')
      .map((x) => x.trim().replace(/\/+$/, ''))
      .filter(Boolean);
  return {
    ...parsed,
    PUBLIC_STUDIO_URL: parsed.PUBLIC_STUDIO_URL.replace(/\/+$/, ''),
    API_GATEWAY_BASE_URL: parsed.API_GATEWAY_BASE_URL.replace(/\/+$/, ''),
    AUTH_SERVICE_PUBLIC_URL: (parsed.AUTH_SERVICE_PUBLIC_URL || `${parsed.API_GATEWAY_BASE_URL.replace(/\/+$/, '')}/api/auth`).replace(/\/+$/, ''),
    studioUiOriginList: split(parsed.STUDIO_UI_ORIGINS),
    mcpAllowedOriginList: split(parsed.MCP_ALLOWED_ORIGINS),
  };
}
