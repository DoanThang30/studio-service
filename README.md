# `studio-service` — Core Platform Studio, Remote MCP v2 & Export Engine

`studio-service` is the standalone, stateless prototyping and template-export service for the Core Platform. It lets external developers connect their AI coding agents (**Cursor, Claude Code, Windsurf**) to a per-project **Remote MCP v2 Server** (`2026-07-28` stateless Streamable HTTP), preview live prototypes in the browser via **Sandpack** (`@codesandbox/sandpack-react`), query custom business entities through a **Generic Sandbox CRUD API**, and unlock & export a clean, vendor-lock-in-free `.zip` template gated by the platform's own Payment Service.

---

## Architecture & Strict Boundaries

1. **Single Gateway Rule:** `studio-service` NEVER stores or calls individual URLs of the 6+ core microservices. Every call to the Control Plane and Core Microservices goes exclusively through `API_GATEWAY_BASE_URL`.
2. **Strict Tenant Separation:**
   - **Browser Preview / Sandbox:** Uses a short-lived, scope-restricted Publishable/Sandbox Token (`sbx_...`) issued by the Control Plane. Never exposes `sk_live_...`, `PLATFORM_API_GATEWAY_KEY`, `STUDIO_CONTROL_PLANE_KEY`, or raw provider credentials.
   - **Export Paywall & ZIP Storage:** Uses `PLATFORM_API_GATEWAY_KEY` (the Platform's own tenant credentials) so real export revenue is strictly isolated from user sandbox test payments.
3. **Managed Cloud Infrastructure Only:**
   - **Supabase PostgreSQL:** Isolated schema `svc_studio` (`DATABASE_URL` port `6543` Transaction Pooler for runtime, `DIRECT_URL` port `5432` for migrations).
   - **Upstash Redis:** TLS `rediss://` (DB index `0`) with mandatory key prefix `studio:`. Zero high-frequency polling loops.
4. **MCP v2 (`2026-07-28`):** Single stateless `POST /mcp/:projectId` endpoint via `@modelcontextprotocol/server` v2 + `@modelcontextprotocol/hono`. Optional legacy compatibility toggle via `ENABLE_LEGACY_SSE_COMPAT=true`.

---

## API Gateway & Control Plane Integration Contract (Required 4 Endpoints)

`studio-service` communicates exclusively with `API_GATEWAY_BASE_URL` using the following 4 contracts:

### 1. `GET /api/control-plane/internal/projects/:projectId/manifest`
- **Auth:** `Authorization: Bearer ${STUDIO_CONTROL_PLANE_KEY}`
- **Purpose:** Fetches enabled core modules, non-sensitive tenant config (`payment_provider`, `file_provider`, etc.), and simplified OpenAPI endpoint summaries. Cached in Upstash Redis (`studio:manifest:{projectId}`, TTL 5 min).
- **Expected Response (`200 OK`):**
```json
{
  "projectId": "uuid",
  "projectSlug": "my-shop",
  "projectName": "My Shop",
  "enabledModules": [
    {
      "key": "auth",
      "name": "Auth Service",
      "description": "JWT Auth",
      "gatewayPrefix": "/api/auth",
      "endpoints": ["POST /api/auth/login", "POST /api/auth/register"]
    }
  ],
  "nonSensitiveConfig": {
    "payment_provider": "payos",
    "file_provider": "r2"
  }
}
```

### 2. `POST /api/control-plane/internal/projects/:projectId/sandbox-token`
- **Auth:** `Authorization: Bearer ${STUDIO_CONTROL_PLANE_KEY}`
- **Purpose:** Issues a short-lived (1–2h) scope-restricted Publishable/Sandbox Token (`sbx_...`) safe to inject into Sandpack preview frames.
- **Expected Response (`200 OK`):**
```json
{
  "token": "sbx_11111111_...",
  "expiresAt": "2026-12-22T20:00:00Z"
}
```
*(Session ownership verification also calls `GET /api/control-plane/internal/auth/verify?projectId=:id` with the Studio user's Bearer JWT.)*

### 3. `POST /api/payments/api/v1/payments` (Platform Checkout)
- **Auth:** `X-API-Key: ${PLATFORM_API_GATEWAY_KEY}` + `Idempotency-Key: <order-key>`
- **Purpose:** Creates a real export-unlock checkout session under the Platform's own tenant account.
- **Webhook Callback:** Payment Service forwards signed status events to `POST ${PUBLIC_STUDIO_URL}/api/v1/webhooks/platform-payment` with `X-Payment-Signature` (HMAC-SHA256 using `PLATFORM_PAYMENT_WEBHOOK_SECRET`).

### 4. `POST /api/files/api/v1/files/presign-upload` & `POST /api/files/api/v1/files/confirm`
- **Auth:** `X-API-Key: ${PLATFORM_API_GATEWAY_KEY}`
- **Purpose:** Uploads scrubbed export `.zip` archives into `PLATFORM_DEFAULT_FILE_BUCKET` and generates short-lived (`EXPORT_ZIP_PRESIGN_TTL_SECONDS`, default 900s) download URLs via `GET /api/files/api/v1/files/:fileId/download-url`.

---

## Remote MCP Tools & Resources (`POST /mcp/:projectId`)

- **Tools (10):** `get_project_context`, `define_entity_schemas`, `list_workspace_files`, `read_workspace_files`, `upsert_workspace_files`, `delete_workspace_files`, `seed_sandbox_data`, `reset_sandbox_data`, `get_demo_status`, `resolve_preview_errors`.
- **Resources (3):**
  - `studio://project/{projectId}/manifest`
  - `studio://project/{projectId}/preview-errors`
  - `studio://project/{projectId}/sdk-guide`

---

## Quick Start

### 1. Configure Environment
```bash
cp .env.example .env
# Fill in DATABASE_URL (6543), DIRECT_URL (5432), UPSTASH_REDIS_URL, API_GATEWAY_BASE_URL, and secrets
```

### 2. Run SQL Migration (Supabase `svc_studio` schema)
Apply [`migrations/001_init_svc_studio.sql`](./migrations/001_init_svc_studio.sql) against `DIRECT_URL` (port `5432`).

### 3. Install, Test & Run
```bash
# Backend
npm install
npm test
npm run dev

# Studio Web UI (in another terminal)
cd web
npm install
npm run dev
```

### 4. Build Production Docker Image
```bash
docker build -t studio-service:latest .
docker run --rm -p 8090:8090 --env-file .env studio-service:latest
```
