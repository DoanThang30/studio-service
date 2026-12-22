import type { ProjectManifest } from '../../clients/apiGatewayClient.js';

export interface GeneratedComposeBundle {
  dockerComposeYml: string;
  caddyfile: string;
  envExample: string;
}

const MODULE_SERVICE_DEFS: Record<
  string,
  { serviceName: string; image: string; port: number; route: string; envVars: string[] }
> = {
  auth: {
    serviceName: 'auth-service',
    image: 'ghcr.io/giahuy83/authentication_app:latest',
    port: 10000,
    route: '/api/auth/*',
    envVars: ['AUTH_ADMIN_TOKEN=YOUR_AUTH_ADMIN_TOKEN'],
  },
  payment: {
    serviceName: 'payment-service',
    image: 'ghcr.io/giahuy83/payment_gateway_wrapper:latest',
    port: 8080,
    route: '/api/payments/*',
    envVars: [
      'PAYMENT_API_KEY=YOUR_PAYMENT_API_KEY',
      'PAYMENT_WEBHOOK_SIGNING_SECRET=YOUR_PAYMENT_WEBHOOK_SECRET',
      'PAYOS_CLIENT_ID=YOUR_PAYOS_CLIENT_ID',
      'PAYOS_API_KEY=YOUR_PAYOS_API_KEY',
      'PAYOS_CHECKSUM_KEY=YOUR_PAYOS_CHECKSUM_KEY',
    ],
  },
  notification: {
    serviceName: 'notification-service',
    image: 'ghcr.io/giahuy83/notification_service:latest',
    port: 8081,
    route: '/api/notifications/*',
    envVars: ['NOTIFICATION_API_KEY=YOUR_NOTIFICATION_API_KEY', 'RESEND_API_KEY=YOUR_RESEND_API_KEY'],
  },
  file: {
    serviceName: 'file-service',
    image: 'ghcr.io/giahuy83/file_service:latest',
    port: 8082,
    route: '/api/files/*',
    envVars: [
      'FILE_API_KEY=YOUR_FILE_API_KEY',
      'R2_ACCESS_KEY_ID=YOUR_R2_ACCESS_KEY_ID',
      'R2_SECRET_ACCESS_KEY=YOUR_R2_SECRET_ACCESS_KEY',
    ],
  },
  chatbot: {
    serviceName: 'rag-service',
    image: 'ghcr.io/giahuy83/rag_service:latest',
    port: 8083,
    route: '/api/chat/*',
    envVars: ['CHATBOT_API_KEY=YOUR_CHATBOT_API_KEY', 'GEMINI_API_KEY=YOUR_GEMINI_API_KEY'],
  },
  search: {
    serviceName: 'meilisearch',
    image: 'getmeili/meilisearch:v1.11',
    port: 7700,
    route: '/api/search/*',
    envVars: ['MEILI_MASTER_KEY=YOUR_MEILI_MASTER_KEY'],
  },
  geo: {
    serviceName: 'geo-service',
    image: 'ghcr.io/giahuy83/geo-service:latest',
    port: 8084,
    route: '/api/geo/*',
    envVars: ['GEO_API_KEY=YOUR_GEO_API_KEY', 'OSRM_BASE_URL=https://router.project-osrm.org'],
  },
};

/**
 * Dynamically renders docker-compose.yml, gateway/Caddyfile, and scrubbed .env.example
 * containing STRICTLY the modules enabled in the Control Plane project manifest.
 */
export function generateComposeBundle(manifest: ProjectManifest): GeneratedComposeBundle {
  const enabledNames = manifest.enabledModules.filter((m) => m.enabled).map((m) => m.name);

  const composeLines: string[] = [
    `# Generated for project: ${manifest.projectName} (${manifest.projectSlug})`,
    `# Enabled modules: ${enabledNames.join(', ') || 'none'}`,
    '',
    'networks:',
    '  app-net:',
    '    driver: bridge',
    '',
    'services:',
    '  gateway:',
    '    image: caddy:2.8-alpine',
    '    ports:',
    '      - "8080:80"',
    '    volumes:',
    '      - ./gateway/Caddyfile:/etc/caddy/Caddyfile:ro',
    '    networks: [app-net]',
    '',
    '  frontend:',
    '    build: ./frontend',
    '    environment:',
    '      VITE_API_BASE_URL: http://localhost:8080/api/app',
    '      VITE_API_GATEWAY_URL: http://localhost:8080',
    '    networks: [app-net]',
    '',
    '  backend:',
    '    build: ./backend',
    '    environment:',
    '      PORT: "4000"',
    '      DATABASE_URL: ${DATABASE_URL}',
    '      API_GATEWAY_BASE_URL: http://gateway:80',
    '    networks: [app-net]',
  ];

  const caddyRoutes: string[] = [
    ':80 {',
    '  handle_path /api/app/* {',
    '    reverse_proxy backend:4000',
    '  }',
  ];

  const envLines: string[] = [
    '# ============================================================================',
    `# ${manifest.projectName} — Environment Variables (Scrubbed Placeholders)`,
    '# ============================================================================',
    '# Cloud Managed (Recommended): Supabase PostgreSQL + Upstash Redis',
    'DATABASE_URL=postgres://user:YOUR_DB_PASSWORD@db.YOUR_PROJECT.supabase.co:6543/postgres?sslmode=require',
    'DIRECT_URL=postgres://user:YOUR_DB_PASSWORD@db.YOUR_PROJECT.supabase.co:5432/postgres?sslmode=require',
    'UPSTASH_REDIS_URL=rediss://default:YOUR_UPSTASH_PASSWORD@YOUR_ENDPOINT.upstash.io:6379',
    '',
  ];

  for (const modName of enabledNames) {
    const def = MODULE_SERVICE_DEFS[modName];
    if (!def) continue;
    composeLines.push(
      '',
      `  ${def.serviceName}:`,
      `    image: ${def.image}`,
      `    environment:`,
      `      DATABASE_URL: \${DATABASE_URL}`,
      `    networks: [app-net]`,
    );
    caddyRoutes.push(
      `  handle_path ${def.route} {`,
      `    reverse_proxy ${def.serviceName}:${def.port}`,
      '  }',
    );
    envLines.push(`# --- Module: ${modName.toUpperCase()} ---`, ...def.envVars, '');
  }

  // Optional local-db profile (Postgres 16 + Redis 7) for offline local development
  composeLines.push(
    '',
    '  # Optional local database profile: `docker compose --profile local-db up`',
    '  local-postgres:',
    '    image: postgres:16-alpine',
    '    profiles: ["local-db"]',
    '    environment:',
    '      POSTGRES_USER: postgres',
    '      POSTGRES_PASSWORD: YOUR_LOCAL_PASSWORD',
    '      POSTGRES_DB: app_db',
    '    ports:',
    '      - "5432:5432"',
    '    networks: [app-net]',
    '',
    '  local-redis:',
    '    image: redis:7-alpine',
    '    profiles: ["local-db"]',
    '    ports:',
    '      - "6379:6379"',
    '    networks: [app-net]',
  );

  caddyRoutes.push('  handle /* {', '    reverse_proxy frontend:80', '  }', '}');

  return {
    dockerComposeYml: composeLines.join('\n') + '\n',
    caddyfile: caddyRoutes.join('\n') + '\n',
    envExample: envLines.join('\n'),
  };
}
