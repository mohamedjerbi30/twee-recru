# Multi-stage build for Core Service (using AWS Mirror for reliability)
FROM public.ecr.aws/docker/library/node:20-slim AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (with legacy-peer-deps to fix cloudinary conflict)
RUN npm install --omit=dev --legacy-peer-deps

# Production stage
FROM public.ecr.aws/docker/library/node:20-slim

WORKDIR /app

# Copy node_modules from builder
COPY --from=builder /app/node_modules ./node_modules

# Copy application code (owned by the unprivileged "node" user)
COPY --chown=node:node . .

# Local upload/log folders must be writable by the runtime user
RUN mkdir -p uploads logs && chown -R node:node uploads logs

USER node

# Expose port
EXPOSE 3005

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3005/health', (r) => process.exit(r.statusCode === 200 ? 0 : 1))"

# Start application
CMD ["node", "src/server.js"]
