import crypto from 'node:crypto';
import path from 'node:path';

const DISALLOWED_EXTENSIONS = new Set([
  '.exe',
  '.dll',
  '.so',
  '.dylib',
  '.sh',
  '.bat',
  '.cmd',
  '.ps1',
  '.msi',
  '.bin',
  '.wasm',
  '.jar',
  '.zip',
  '.tar',
  '.gz',
  '.pem',
  '.key',
  '.p12',
]);

const SUSPICIOUS_SECRET_PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: 'stripe_or_platform_live_key', re: /\bsk_live_[A-Za-z0-9]{16,}\b/ },
  { name: 'mcp_live_token', re: /\bmcp_live_[A-Za-z0-9]{16,}\b/ },
  { name: 'aws_access_key', re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: 'resend_api_key', re: /\bre_[A-Za-z0-9_]{20,}\b/ },
  { name: 'postgres_uri_credentials', re: /\bpostgres(?:ql)?:\/\/[^:\s]+:[^@\s]+@/i },
  { name: 'redis_uri_credentials', re: /\brediss?:\/\/[^:\s]*:[^@\s]+@/i },
  { name: 'jwt_token', re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/ },
];

export class PathGuardError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
    this.name = 'PathGuardError';
  }
}

/**
 * Normalizes and validates a workspace file path:
 * - Must be a POSIX path starting with `/` (e.g., `/src/App.tsx`).
 * - Rejects `..`, null bytes, backslashes, Windows drive letters, `.env` files, and disallowed binary/executable extensions.
 */
export function sanitizeWorkspacePath(rawPath: string): string {
  if (!rawPath || typeof rawPath !== 'string') {
    throw new PathGuardError('File path is required');
  }
  if (rawPath.includes('\0') || rawPath.includes('\\')) {
    throw new PathGuardError(`Invalid characters in path: ${rawPath}`);
  }
  if (/^[a-zA-Z]:/.test(rawPath)) {
    throw new PathGuardError(`Absolute OS drive path rejected: ${rawPath}`);
  }
  const trimmed = rawPath.trim();
  const segments = trimmed.split('/').filter((s) => s.length > 0);
  if (segments.length === 0) {
    throw new PathGuardError('File path cannot be root or empty');
  }
  for (const seg of segments) {
    if (seg === '.' || seg === '..') {
      throw new PathGuardError(`Path traversal detected: ${rawPath}`);
    }
  }
  const normalized = '/' + path.posix.normalize(segments.join('/'));
  if (normalized.includes('..')) {
    throw new PathGuardError(`Path traversal detected: ${rawPath}`);
  }

  const base = path.posix.basename(normalized).toLowerCase();
  // Disallow committing real .env files into workspace (allow .env.example only)
  if ((base === '.env' || (base.startsWith('.env.') && base !== '.env.example')) || base.endsWith('.env')) {
    throw new PathGuardError(`Refusing to store sensitive env file in workspace: ${normalized}`);
  }

  const ext = path.posix.extname(base);
  if (ext && DISALLOWED_EXTENSIONS.has(ext)) {
    throw new PathGuardError(`Disallowed file extension (${ext}): ${normalized}`);
  }

  return normalized;
}

/**
 * Validates file size and scans for suspicious hardcoded secret patterns (returns warnings).
 */
export function inspectFileContent(
  filePath: string,
  content: string,
  maxSingleFileBytes: number,
): { sizeBytes: number; contentHash: string; warnings: string[] } {
  const buf = Buffer.from(content, 'utf8');
  if (buf.byteLength > maxSingleFileBytes) {
    throw new PathGuardError(`File ${filePath} exceeds maximum size of ${maxSingleFileBytes} bytes`);
  }
  const contentHash = crypto.createHash('sha256').update(buf).digest('hex');
  const warnings: string[] = [];
  for (const pat of SUSPICIOUS_SECRET_PATTERNS) {
    if (pat.re.test(content)) {
      throw new PathGuardError(
        `Refusing to save hardcoded secret (${pat.name}) in ${filePath}. Use environment variables instead.`,
      );
    }
  }
  return { sizeBytes: buf.byteLength, contentHash, warnings };
}
