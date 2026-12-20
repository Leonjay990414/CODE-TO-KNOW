# CODE TO KNOW Backend API — Cloud Run / Container Dockerfile (Staging Prep)
# NOTE: Reference build artifact only. Do NOT deploy to Production without approval.

FROM node:22-alpine AS builder
WORKDIR /app

# Install dependencies (including devDependencies for tsc & prisma generate)
COPY package.json package-lock.json ./
RUN npm ci

# Copy Prisma config, schema, TypeScript config & source (prisma.config.ts imports src/config/db-validation.js)
COPY prisma.config.ts ./
COPY prisma ./prisma
COPY tsconfig.json ./
COPY src ./src

# Generate Prisma Client and build dist/
RUN npx prisma generate && npm run build

# Prune devDependencies for minimal runtime image
RUN npm prune --omit=dev

FROM node:22-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Security: run as non-root built-in node user
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/prisma ./prisma

# Optional Supabase Root CA cert for verify-full TLS when connecting to Supabase PG
COPY --chown=node:node certs ./certs

USER node

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "const p=process.env.PORT||8080; fetch('http://127.0.0.1:'+p+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1));"

CMD ["node", "dist/server.js"]
