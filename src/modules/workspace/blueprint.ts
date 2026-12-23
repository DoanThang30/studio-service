import type { ModuleManifestSummary } from '../../clients/apiGatewayClient.js';

export type AuthLoginMethod = 'email_password' | 'google' | 'github' | 'facebook';
export type PaymentProviderOption = 'payos' | 'vnpay' | 'stripe';
export type NotificationChannelOption = 'email_resend' | 'smtp' | 'discord' | 'telegram';
export type FileProviderOption = 'r2' | 'supabase';
export type RagModelOption = 'gemini' | 'openai' | 'claude';

export interface ModuleBlueprint {
  auth: {
    enabled: boolean;
    login_methods: AuthLoginMethod[];
    include_admin_console: boolean;
  };
  payment: {
    enabled: boolean;
    providers: PaymentProviderOption[];
    include_admin_portal: boolean;
  };
  notification: {
    enabled: boolean;
    channels: NotificationChannelOption[];
    include_admin_portal: boolean;
  };
  file: {
    enabled: boolean;
    provider: FileProviderOption;
  };
  chatbot: {
    enabled: boolean;
    llm_providers: RagModelOption[];
    enable_doc_upload: boolean;
  };
  search: {
    enabled: boolean;
    engine: 'meilisearch_postgres_fallback';
  };
  geo: {
    enabled: boolean;
    enable_shipping_fee: boolean;
  };
}

export const DEFAULT_MODULE_BLUEPRINT: ModuleBlueprint = {
  auth: {
    enabled: true,
    login_methods: ['email_password', 'google', 'github'],
    include_admin_console: true,
  },
  payment: {
    enabled: true,
    providers: ['payos'],
    include_admin_portal: true,
  },
  notification: {
    enabled: true,
    channels: ['email_resend', 'discord'],
    include_admin_portal: true,
  },
  file: {
    enabled: true,
    provider: 'r2',
  },
  chatbot: {
    enabled: false,
    llm_providers: ['gemini'],
    enable_doc_upload: true,
  },
  search: {
    enabled: false,
    engine: 'meilisearch_postgres_fallback',
  },
  geo: {
    enabled: false,
    enable_shipping_fee: true,
  },
};

export function normalizeBlueprint(raw?: Partial<ModuleBlueprint> | Record<string, unknown> | null): ModuleBlueprint {
  const r = (raw ?? {}) as Partial<ModuleBlueprint>;
  return {
    auth: {
      enabled: r.auth?.enabled ?? DEFAULT_MODULE_BLUEPRINT.auth.enabled,
      login_methods:
        Array.isArray(r.auth?.login_methods) && r.auth.login_methods.length > 0
          ? r.auth.login_methods
          : DEFAULT_MODULE_BLUEPRINT.auth.login_methods,
      include_admin_console: r.auth?.include_admin_console ?? true,
    },
    payment: {
      enabled: r.payment?.enabled ?? DEFAULT_MODULE_BLUEPRINT.payment.enabled,
      providers:
        Array.isArray(r.payment?.providers) && r.payment.providers.length > 0
          ? r.payment.providers
          : DEFAULT_MODULE_BLUEPRINT.payment.providers,
      include_admin_portal: r.payment?.include_admin_portal ?? true,
    },
    notification: {
      enabled: r.notification?.enabled ?? DEFAULT_MODULE_BLUEPRINT.notification.enabled,
      channels:
        Array.isArray(r.notification?.channels) && r.notification.channels.length > 0
          ? r.notification.channels
          : DEFAULT_MODULE_BLUEPRINT.notification.channels,
      include_admin_portal: r.notification?.include_admin_portal ?? true,
    },
    file: {
      enabled: r.file?.enabled ?? DEFAULT_MODULE_BLUEPRINT.file.enabled,
      provider: r.file?.provider ?? DEFAULT_MODULE_BLUEPRINT.file.provider,
    },
    chatbot: {
      enabled: r.chatbot?.enabled ?? DEFAULT_MODULE_BLUEPRINT.chatbot.enabled,
      llm_providers:
        Array.isArray(r.chatbot?.llm_providers) && r.chatbot.llm_providers.length > 0
          ? r.chatbot.llm_providers
          : DEFAULT_MODULE_BLUEPRINT.chatbot.llm_providers,
      enable_doc_upload: r.chatbot?.enable_doc_upload ?? true,
    },
    search: {
      enabled: r.search?.enabled ?? DEFAULT_MODULE_BLUEPRINT.search.enabled,
      engine: 'meilisearch_postgres_fallback',
    },
    geo: {
      enabled: r.geo?.enabled ?? DEFAULT_MODULE_BLUEPRINT.geo.enabled,
      enable_shipping_fee: r.geo?.enable_shipping_fee ?? true,
    },
  };
}

/** Converts a user's ModuleBlueprint into enabled ModuleManifestSummary items for MCP & Export. */
export function blueprintToEnabledModules(bp: ModuleBlueprint): ModuleManifestSummary[] {
  const out: ModuleManifestSummary[] = [];
  if (bp.auth.enabled) {
    out.push({
      name: 'auth',
      enabled: true,
      basePath: '/api/auth',
      summary: `Aegis Auth OIDC (${bp.auth.login_methods.join(', ')}) + Admin Console`,
      endpoints: [
        'GET /api/auth/auth?connector_id=google|github',
        'POST /api/auth/token (grant_type=password|authorization_code)',
        'GET /api/auth/userinfo',
        'GET /api/auth/console (Admin Portal to configure OAuth Client ID/Secret)',
      ],
    });
  }
  if (bp.payment.enabled) {
    out.push({
      name: 'payment',
      enabled: true,
      provider: bp.payment.providers.join(','),
      basePath: '/api/payments',
      summary: `Payment Gateway (${bp.payment.providers.join(', ')}) + Key/Transaction Portal`,
      endpoints: [
        'POST /api/payments/api/v1/payments (Idempotency-Key)',
        'GET /api/payments/api/v1/payments/{id}',
        'POST /api/payments/api/v1/webhooks/{provider}',
      ],
    });
  }
  if (bp.notification.enabled) {
    out.push({
      name: 'notification',
      enabled: true,
      provider: bp.notification.channels.join(','),
      basePath: '/api/notifications',
      summary: `Notification Service (${bp.notification.channels.join(', ')}) + Admin Portal`,
      endpoints: [
        'POST /api/notifications/api/v1/notifications',
        'POST /api/notifications/api/v1/notifications/batch',
      ],
    });
  }
  if (bp.file.enabled) {
    out.push({
      name: 'file',
      enabled: true,
      provider: bp.file.provider,
      basePath: '/api/files',
      summary: `Multi-Cloud File Service (${bp.file.provider})`,
      endpoints: [
        'POST /api/files/api/v1/files/presign-upload',
        'POST /api/files/api/v1/files/{id}/confirm',
        'GET /api/files/api/v1/files/{id}/url',
      ],
    });
  }
  if (bp.chatbot.enabled) {
    out.push({
      name: 'chatbot',
      enabled: true,
      provider: bp.chatbot.llm_providers.join(','),
      basePath: '/api/chat',
      summary: `AI RAG Chatbot (${bp.chatbot.llm_providers.join(', ')}) + Doc Ingestion`,
      endpoints: [
        'POST /api/chat/api/v1/documents (upload & chunk)',
        'POST /api/chat/api/v1/chat (RAG query)',
      ],
    });
  }
  if (bp.search.enabled) {
    out.push({
      name: 'search',
      enabled: true,
      basePath: '/api/search',
      summary: 'Unified Search (Meilisearch + Postgres Fallback)',
      endpoints: ['GET /api/search?q=...&filter[field][op]=...&sort=...&page=1&limit=20'],
    });
  }
  if (bp.geo.enabled) {
    out.push({
      name: 'geo',
      enabled: true,
      basePath: '/api/geo',
      summary: 'OSRM Routing, Geocoding & Shipping Fee Calculator',
      endpoints: [
        'POST /api/geo/api/v1/geo/route',
        'POST /api/geo/api/v1/geo/shipping-fee',
        'GET /api/geo/api/v1/geo/geocode?q=...',
      ],
    });
  }
  return out;
}

/** Generates structured instructions for AI Coding Agents & Export SETUP_CHECKLIST. */
export function buildAssemblyGuide(bp: ModuleBlueprint): {
  agent_steps: string[];
  admin_consoles_after_export: Array<{ module: string; local_url: string; purpose: string }>;
} {
  const steps: string[] = [
    'Before generating UI, review `module_blueprint`. If the user wants different login methods or modules, ask them and call `configure_project_modules` first.',
  ];
  const consoles: Array<{ module: string; local_url: string; purpose: string }> = [];

  if (bp.auth.enabled) {
    steps.push(
      `AUTH MODULE ENABLED: Generate a dedicated Login/Sign-Up screen containing ONLY the selected login buttons: [${bp.auth.login_methods.join(', ')}]. Wire OAuth buttons to \`\${VITE_API_GATEWAY_URL}/api/auth/auth?connector_id=<provider>\` and Email/Password form to \`POST \${VITE_API_GATEWAY_URL}/api/auth/token\`.`,
    );
    if (bp.auth.include_admin_console) {
      consoles.push({
        module: 'Auth Service (Aegis Auth)',
        local_url: 'http://localhost:8080/api/auth/console',
        purpose: `Configure OAuth Client ID & Secret for [${bp.auth.login_methods.join(', ')}] and manage users/clients.`,
      });
    }
  }
  if (bp.payment.enabled) {
    steps.push(
      `PAYMENT MODULE ENABLED: Generate a Checkout flow supporting [${bp.payment.providers.join(', ')}] calling \`POST \${VITE_API_GATEWAY_URL}/api/payments/api/v1/payments\` with an \`Idempotency-Key\` header.`,
    );
    if (bp.payment.include_admin_portal) {
      consoles.push({
        module: 'Payment Gateway Portal',
        local_url: 'http://localhost:8080/api/payments/',
        purpose: `Enter provider keys (${bp.payment.providers.join(', ')}) and monitor live payment transactions & webhooks.`,
      });
    }
  }
  if (bp.notification.enabled) {
    steps.push(
      `NOTIFICATION MODULE ENABLED: Wire transactional alerts (${bp.notification.channels.join(', ')}) to \`POST \${VITE_API_GATEWAY_URL}/api/notifications/api/v1/notifications\`.`,
    );
    if (bp.notification.include_admin_portal) {
      consoles.push({
        module: 'Notification Service Portal',
        local_url: 'http://localhost:8080/api/notifications/',
        purpose: `Configure ${bp.notification.channels.join(', ')} credentials, templates, and view delivery logs.`,
      });
    }
  }
  if (bp.file.enabled) {
    steps.push(
      `FILE MODULE ENABLED (${bp.file.provider}): Implement file/image upload using presigned URLs via \`POST \${VITE_API_GATEWAY_URL}/api/files/api/v1/files/presign-upload\`.`,
    );
  }
  if (bp.chatbot.enabled) {
    steps.push(
      `AI RAG CHATBOT ENABLED (${bp.chatbot.llm_providers.join(', ')}): Include an AI Assistant widget + document upload panel calling \`/api/chat/api/v1/documents\` and \`/api/chat/api/v1/chat\`.`,
    );
    consoles.push({
      module: 'AI RAG Service',
      local_url: 'http://localhost:8080/api/chat/',
      purpose: `Insert AI provider API keys (${bp.chatbot.llm_providers.join(', ')}) and upload knowledge base documents.`,
    });
  }
  if (bp.geo.enabled) {
    steps.push(
      `GEO / SHIPPING MODULE ENABLED: Add address lookup & shipping fee estimator calling \`POST \${VITE_API_GATEWAY_URL}/api/geo/api/v1/geo/shipping-fee\`.`,
    );
  }

  return { agent_steps: steps, admin_consoles_after_export: consoles };
}
