# Stage 1: Build Studio Web UI (/web)
FROM node:22-alpine AS web-builder
WORKDIR /app/web
COPY web/package.json web/package-lock.json* ./
RUN npm install --no-audit --no-fund
COPY web/ ./
RUN npm run build

# Stage 2: Build Studio Backend (TypeScript + Hono + MCP v2)
FROM node:22-alpine AS api-builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund
COPY tsconfig.json ./
COPY src/ ./src/
RUN npm run build

# Stage 3: Minimal stateless runtime image (< 512MB RAM)
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json* ./
RUN npm install --omit=dev --no-audit --no-fund
COPY --from=api-builder /app/dist ./dist
COPY --from=web-builder /app/web/dist ./web/dist
COPY migrations ./migrations

ENV PORT=8085
EXPOSE 8085
CMD ["node", "dist/index.js"]
