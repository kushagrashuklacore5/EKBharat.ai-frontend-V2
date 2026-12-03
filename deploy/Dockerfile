# syntax=docker/dockerfile:1.7
# Every image of the platform, built from the repository root:
#   web       static website + Vidya app (nginx), proxies /vidya-api to the gateway and /api to the contact server
#   node      Tutor API, worker, migrations, Vidya gateway and contact server (one image, different commands)
# Node 24 runs the platform's TypeScript sources directly; there is no separate compile step.
# Pin the base images by digest in your registry before production.

FROM node:24-bookworm-slim AS deps
WORKDIR /app
ENV npm_config_fund=false npm_config_audit=false
COPY package.json package-lock.json ./
COPY platform ./platform
COPY server ./server
RUN npm ci --ignore-scripts

FROM deps AS build-web
COPY index.html vite.config.ts tsconfig.json ./
COPY src ./src
COPY public ./public
COPY tools ./tools
RUN npm run build

FROM nginx:1.27-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build-web /app/dist /usr/share/nginx/html
HEALTHCHECK --interval=15s --timeout=3s CMD wget -qO /dev/null http://127.0.0.1/ || exit 1

FROM node:24-bookworm-slim AS node
WORKDIR /app
ENV NODE_ENV=production npm_config_fund=false npm_config_audit=false \
    NODE_OPTIONS="--enable-source-maps --max-old-space-size=512" \
    DOCUMENT_STORE_DIR=/data/documents VIDYA_DB=/data/vidya.sqlite VIDYA_HOST=0.0.0.0
COPY package.json package-lock.json ./
COPY platform ./platform
COPY server ./server
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force \
 && mkdir -p /data/documents && chown -R node:node /data && chmod 0700 /data
# application files stay root-owned and read-only for the runtime user; only /data and /tmp are writable
USER node
STOPSIGNAL SIGTERM
CMD ["node", "platform/apps/api/src/main.ts"]
