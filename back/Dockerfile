# Auth Service (using AWS Mirror for reliability)
FROM public.ecr.aws/docker/library/node:20-slim AS deps

WORKDIR /app
COPY package*.json ./
# Production dependencies only, reproducible install from the lockfile
RUN npm ci --omit=dev --legacy-peer-deps

FROM public.ecr.aws/docker/library/node:20-slim

ENV NODE_ENV=production
WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY --chown=node:node . .

# Run as the unprivileged "node" user shipped with the official image
USER node

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:5000/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

CMD ["node", "server.js"]
