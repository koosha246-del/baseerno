# =================================================================
# Multi-stage Dockerfile for Next.js 15 (App Router) production
# =================================================================

# ---------- Dependencies stage ----------
FROM node:22-alpine AS deps
RUN apk add --no-cache libc6-compat
WORKDIR /app

# Install dependencies with a clean cache layer
# (prisma.config.ts is required by Prisma 7 CLI commands)
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma/
RUN npm ci

# Generate Prisma client (outputs to src/generated/prisma per schema)
RUN npx prisma generate

# ---------- Builder stage ----------
FROM node:22-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Regenerate the Prisma client inside the full source tree
# (src/generated is gitignored, so COPY . . would wipe the deps copy)
RUN npx prisma generate

# Disable telemetry during build
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

# Railway injects service variables at build time ONLY when declared as ARG.
# `next build` runs route modules (env.ts validates in production), so the
# build needs these three; NEXT_PUBLIC_SITE_URL is inlined into client
# bundles. At runtime Railway injects the real values separately — these ENVs
# stay inside this builder stage and do not leak into the runner image.
ARG DATABASE_URL
ARG JWT_SECRET
ARG PAYMENT_SIGNATURE_SECRET
ARG NEXT_PUBLIC_SITE_URL

ENV DATABASE_URL=$DATABASE_URL
ENV JWT_SECRET=$JWT_SECRET
ENV PAYMENT_SIGNATURE_SECRET=$PAYMENT_SIGNATURE_SECRET
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL

RUN npm run build

# ---------- Runner stage ----------
FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Prisma's migration engine needs OpenSSL on Alpine.
RUN apk add --no-cache openssl libc6-compat

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy built artifacts
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
# Prisma 7 generates the client to src/generated/prisma (not node_modules/.prisma)
COPY --from=builder --chown=nextjs:nodejs /app/src/generated ./src/generated

# The standalone output has no Prisma CLI, but Railway runs the
# `preDeployCommand` (prisma migrate deploy) inside THIS image. Install the
# CLI + dotenv locally so `prisma.config.ts` resolves `prisma/config`.
COPY --from=builder --chown=nextjs:nodejs /app/prisma.config.ts ./prisma.config.ts
RUN npm install --no-save --no-package-lock prisma@7.8.0 dotenv@17.4.2 && \
    chown -R nextjs:nodejs /app/node_modules

USER nextjs

EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3000/api/health || exit 1

CMD ["node", "server.js"]
