import { serve } from '@hono/node-server';
import { createStudioApp } from './app.js';
import { createCacheClient } from './cache/redis.js';
import { HttpApiGatewayClient } from './clients/apiGatewayClient.js';
import { loadEnv } from './config/env.js';
import { MemoryStudioStore, PostgresStudioStore, type StudioStore } from './db/store.js';

const env = loadEnv();
const cache = createCacheClient(env.UPSTASH_REDIS_URL, env.REDIS_KEY_PREFIX);
const store: StudioStore = env.DATABASE_URL
  ? new PostgresStudioStore(env.DATABASE_URL, env.DB_SCHEMA, env.DB_POOL_MAX)
  : new MemoryStudioStore();

const gatewayClient = new HttpApiGatewayClient(env, cache);
const { app } = createStudioApp({ env, store, cache, gatewayClient });

const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(
    JSON.stringify({
      level: 'info',
      msg: 'studio-service listening',
      port: info.port,
      schema: env.DB_SCHEMA,
      gateway: env.API_GATEWAY_BASE_URL,
      mcp_spec: '2026-07-28',
    }),
  );
});

const shutdown = async () => {
  server.close();
  await cache.close();
  await store.close();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());
