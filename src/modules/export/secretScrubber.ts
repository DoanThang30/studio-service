import type { Env } from '../../config/env.js';

export interface ScrubberFinding {
  file: string;
  rule: string;
  severity: 'CRITICAL';
  preview: string;
}

export interface ScrubberReport {
  passed: boolean;
  scannedFiles: number;
  findings: ScrubberFinding[];
}

const REGEX_RULES: Array<{ name: string; re: RegExp }> = [
  { name: 'aws_r2_access_key', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'stripe_or_platform_sk_live', re: /\bsk_live_[A-Za-z0-9]{16,}\b/g },
  { name: 'mcp_live_token', re: /\bmcp_live_[A-Za-z0-9]{16,}\b/g },
  { name: 'resend_api_key', re: /\bre_[A-Za-z0-9_]{20,}\b/g },
  { name: 'jwt_token', re: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g },
  { name: 'postgres_uri_with_password', re: /\bpostgres(?:ql)?:\/\/[^:\s"']+:[^@\s"']+@/gi },
  { name: 'redis_uri_with_password', re: /\brediss?:\/\/[^:\s"']*:[^@\s"']+@/gi },
];

function extractUriPassword(rawUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const u = new URL(rawUrl);
    return u.password && u.password.length >= 6 ? decodeURIComponent(u.password) : null;
  } catch {
    return null;
  }
}

/**
 * Mandatory post-assembly SecretScrubber.
 * Scans EVERY generated text file for known platform secrets and high-entropy secret patterns.
 * Any match triggers a HARD FAIL — export aborts and ZIP is never uploaded or served.
 */
export function scanExportFiles(
  files: Array<{ path: string; content: string }>,
  env: Env,
  extraKnownSecrets: string[] = [],
): ScrubberReport {
  const knownSecrets: Array<{ name: string; value: string }> = [
    { name: 'PLATFORM_API_GATEWAY_KEY', value: env.PLATFORM_API_GATEWAY_KEY },
    { name: 'STUDIO_CONTROL_PLANE_KEY', value: env.STUDIO_CONTROL_PLANE_KEY },
    { name: 'STUDIO_ADMIN_SECRET', value: env.STUDIO_ADMIN_SECRET },
    { name: 'TOKEN_HASH_PEPPER', value: env.TOKEN_HASH_PEPPER },
    { name: 'PLATFORM_PAYMENT_WEBHOOK_SECRET', value: env.PLATFORM_PAYMENT_WEBHOOK_SECRET },
  ];

  const dbPass = extractUriPassword(env.DATABASE_URL);
  if (dbPass) knownSecrets.push({ name: 'DATABASE_PASSWORD', value: dbPass });
  const directPass = extractUriPassword(env.DIRECT_URL);
  if (directPass) knownSecrets.push({ name: 'DIRECT_DATABASE_PASSWORD', value: directPass });
  const redisPass = extractUriPassword(env.UPSTASH_REDIS_URL);
  if (redisPass) knownSecrets.push({ name: 'UPSTASH_REDIS_PASSWORD', value: redisPass });

  for (const s of extraKnownSecrets) {
    if (s && s.length >= 8) {
      knownSecrets.push({ name: 'ACTIVE_RUNTIME_SECRET', value: s });
    }
  }

  const findings: ScrubberFinding[] = [];

  for (const file of files) {
    // 1. Check exact known platform/runtime secret values
    for (const sec of knownSecrets) {
      if (sec.value && sec.value.length >= 8 && file.content.includes(sec.value)) {
        findings.push({
          file: file.path,
          rule: `known_secret:${sec.name}`,
          severity: 'CRITICAL',
          preview: '[REDACTED_KNOWN_SECRET]',
        });
      }
    }

    // 2. Check high-entropy secret regexes
    for (const rule of REGEX_RULES) {
      rule.re.lastIndex = 0;
      const match = rule.re.exec(file.content);
      if (match) {
        // Ignore obvious placeholder examples like postgres://user:YOUR_PASSWORD@
        const matchedStr = match[0];
        if (/YOUR_|CHANGE_ME|<password>|<upstash-password>|example/i.test(matchedStr)) {
          continue;
        }
        findings.push({
          file: file.path,
          rule: `regex:${rule.name}`,
          severity: 'CRITICAL',
          preview: matchedStr.slice(0, 8) + '••••',
        });
      }
    }
  }

  return {
    passed: findings.length === 0,
    scannedFiles: files.length,
    findings,
  };
}
