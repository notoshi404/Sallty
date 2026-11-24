
# ─────────────────────────────
# Dependencies
# ─────────────────────────────
FROM node:22-bookworm-slim AS deps

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci


# ─────────────────────────────
# Build
# ─────────────────────────────
FROM deps AS builder

ENV NEXT_TELEMETRY_DISABLED=1 \
    DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build?schema=public \
    JWT_SECRET=build-only-jwt-secret-with-at-least-32-characters \
    DATA_ENCRYPTION_KEY=build-only-encryption-key-with-at-least-32-characters

COPY . .

RUN npx prisma generate \
    && npm run build -- --no-lint


# ─────────────────────────────
# Runtime
# ─────────────────────────────
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=8081 \
    HOSTNAME=0.0.0.0

RUN apt-get update \
    && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd -g 1001 nodejs \
    && useradd -u 1001 -g nodejs -s /usr/sbin/nologin nextjs

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/scripts/telegram-poll.js ./scripts/telegram-poll.js
COPY --from=builder --chown=nextjs:nodejs /app/scripts/telegram-webhook.js ./scripts/telegram-webhook.js
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/prisma ./node_modules/prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

USER nextjs

EXPOSE 8081

CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && exec node server.js"]
