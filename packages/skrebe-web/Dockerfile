# Stage 1: Install dependencies
FROM node:20-alpine AS deps
RUN corepack enable pnpm

WORKDIR /app

# Copy workspace config files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./
COPY packages/text-core/package.json ./packages/text-core/
COPY packages/skrebe-web/package.json ./packages/skrebe-web/

# Skip postinstall (builds text-core) — source isn't available yet
RUN pnpm install --frozen-lockfile --ignore-scripts

# Stage 2: Build
FROM node:20-alpine AS builder
RUN corepack enable pnpm

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/text-core/node_modules ./packages/text-core/node_modules
COPY --from=deps /app/packages/skrebe-web/node_modules ./packages/skrebe-web/node_modules
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml .npmrc ./

ENV NEXT_TELEMETRY_DISABLED=1

# Supabase public keys — NEXT_PUBLIC_* must be available at build time
ARG NEXT_PUBLIC_SUPABASE_URL
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY

# Build text-core first (workspace dependency)
COPY packages/text-core/ ./packages/text-core/
RUN pnpm --filter @papia/text-core build

# Build skrebe-web
COPY packages/skrebe-web/ ./packages/skrebe-web/
RUN pnpm --filter @papia/skrebe-web build

# Stage 3: Production runner
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV HOSTNAME="0.0.0.0"
ENV PORT=3000

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy standalone output (monorepo preserves package paths)
COPY --from=builder /app/packages/skrebe-web/.next/standalone ./
COPY --from=builder /app/packages/skrebe-web/.next/static ./packages/skrebe-web/.next/static
COPY --from=builder /app/packages/skrebe-web/public ./packages/skrebe-web/public

USER nextjs

EXPOSE 3000

CMD ["node", "packages/skrebe-web/server.js"]
