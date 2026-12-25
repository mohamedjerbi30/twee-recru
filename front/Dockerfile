# Frontend (Next.js - using AWS Mirror for reliability)
# Targets:
#   dev  -> `next dev` with hot reload (used by docker-compose.yml)
#   prod -> optimized `next build` + `next start` (default, used by CI/CD)

FROM public.ecr.aws/docker/library/node:20-slim AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --legacy-peer-deps

# ---------- Development ----------
FROM public.ecr.aws/docker/library/node:20-slim AS dev
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
CMD ["npm", "run", "dev"]

# ---------- Production build ----------
FROM public.ecr.aws/docker/library/node:20-slim AS build
WORKDIR /app
# NEXT_PUBLIC_* values are inlined into the browser bundle at build time
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_CORE_API_URL
ARG NEXT_PUBLIC_AI_WS_URL
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_CORE_API_URL=$NEXT_PUBLIC_CORE_API_URL \
    NEXT_PUBLIC_AI_WS_URL=$NEXT_PUBLIC_AI_WS_URL \
    NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && npm prune --omit=dev --legacy-peer-deps

# ---------- Production runtime ----------
FROM public.ecr.aws/docker/library/node:20-slim AS prod
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build --chown=node:node /app/package*.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/.next ./.next
COPY --from=build --chown=node:node /app/public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3000', (r) => process.exit(r.statusCode < 500 ? 0 : 1))"
CMD ["npm", "run", "start"]
