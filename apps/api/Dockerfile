# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS base
WORKDIR /app
RUN apk add --no-cache openssl libc6-compat

# --- Dependencies stage ---
FROM base AS deps
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY packages/shared-types/package.json ./packages/shared-types/package.json
COPY packages/shared-validation/package.json ./packages/shared-validation/package.json
COPY packages/api-contracts/package.json ./packages/api-contracts/package.json
COPY packages/domain/package.json ./packages/domain/package.json
RUN npm ci --workspace=@career-nav/api --include-workspace-root

# --- Build stage ---
FROM deps AS builder
COPY packages ./packages
COPY apps/api ./apps/api
RUN npm run db:generate
RUN npm run build --workspace=@career-nav/api

# --- Controlled migration runner stage ---
FROM builder AS migrator
ENV NODE_ENV=production
USER node
CMD ["npx", "prisma", "migrate", "deploy", "--schema=apps/api/prisma/schema.prisma"]

# --- Production runtime base ---
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/packages ./packages
USER node

# --- API target ---
FROM runtime AS api
EXPOSE 3000
CMD ["node", "apps/api/dist/main.js"]

# --- Worker target ---
FROM runtime AS worker
ENV WORKER_MODE=true
CMD ["node", "apps/api/dist/main.js"]
