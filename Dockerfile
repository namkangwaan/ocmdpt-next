# ── Stage 1: Build ──────────────────────────────────────────────────────
FROM node:24-alpine AS builder
WORKDIR /app

# Enable pnpm via corepack
RUN corepack enable && corepack prepare pnpm@latest --activate

COPY package.json pnpm-lock.yaml* ./
RUN pnpm install --frozen-lockfile

COPY prisma ./prisma
RUN pnpm dlx prisma generate

COPY . .
RUN pnpm run build

# ── Stage 2: Production ─────────────────────────────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production

# Standalone output from next build
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public

# Custom server + socket files
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/tsconfig*.json ./
COPY --from=builder /app/src/lib/socket ./src/lib/socket
COPY --from=builder /app/src/lib/auth ./src/lib/auth
COPY --from=builder /app/node_modules ./node_modules

# Prisma generated client
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/prisma ./prisma

EXPOSE 3000

CMD ["node", "-e", "require('ts-node').register({ project: 'tsconfig.server.json' }); require('./server.ts')"]
