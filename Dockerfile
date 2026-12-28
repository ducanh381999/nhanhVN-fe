# Dependencies — installed from the lock file only.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Build stage.
FROM node:22-alpine AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Empty on purpose: the browser calls relative /api/... addresses and nginx routes them,
# so the image does not depend on the server address (ADR-034 D-2, D-3).
ENV NEXT_PUBLIC_API_URL=""
ENV NEXT_PUBLIC_USE_MOCK="false"
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# Runtime stage — standalone server only, non-root.
FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static

USER node
EXPOSE 3000
CMD ["node", "server.js"]
