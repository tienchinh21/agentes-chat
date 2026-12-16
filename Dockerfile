# agentes.chat image: API, WebSocket, workers and the web app in one Bun process.
# Self-hosting runs it with docker-compose.yml; agentes.chat Cloud runs the same image.
# The fonts live files use (ADR 0220): downloaded from the commits scripts/fonts/fonts.lock.json pins, each file
# checked against its SHA-256, then instanced and converted. Cached until the lock or the script changes.
FROM python:3.13-slim AS fonts
RUN pip install --no-cache-dir --root-user-action=ignore "fonttools[woff]==4.60.1"
COPY scripts/fonts /fonts-src
RUN python -I /fonts-src/build.py /fonts-src/fonts.lock.json /fonts

FROM oven/bun:1.4.4 AS manifests
WORKDIR /app
COPY package.json bun.lock bunfig.toml ./
COPY patches ./patches
COPY apps/browser-extension/package.json ./apps/browser-extension/package.json
COPY apps/desktop/package.json ./apps/desktop/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
COPY apps/server/package.json ./apps/server/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/adapters/package.json ./packages/adapters/package.json
COPY packages/analytics/package.json ./packages/analytics/package.json
COPY packages/client/package.json ./packages/client/package.json
COPY packages/config/package.json ./packages/config/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY packages/engine/package.json ./packages/engine/package.json
COPY packages/i18n/package.json ./packages/i18n/package.json
COPY packages/live/package.json ./packages/live/package.json
COPY packages/modules/package.json ./packages/modules/package.json
COPY packages/providers/package.json ./packages/providers/package.json
COPY packages/setup/package.json ./packages/setup/package.json
COPY packages/tokens/package.json ./packages/tokens/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY tools/catalog/package.json ./tools/catalog/package.json

FROM manifests AS deps
RUN bun install --frozen-lockfile --backend=copyfile \
 && rm -rf /root/.bun/install/cache

FROM manifests AS server-deps
RUN bun install --frozen-lockfile --production --filter '@agenteschat/server' --backend=copyfile \
 && rm -rf /root/.bun/install/cache

FROM deps AS shared-packages
COPY tsconfig.base.json ./
COPY packages/adapters ./packages/adapters
COPY packages/analytics ./packages/analytics
COPY packages/client ./packages/client
COPY packages/config ./packages/config
COPY packages/db ./packages/db
COPY packages/engine/src/errors.ts packages/engine/src/format.ts packages/engine/src/zip.ts ./packages/engine/src/
COPY packages/i18n ./packages/i18n
COPY packages/live ./packages/live
COPY packages/providers ./packages/providers
COPY packages/tokens ./packages/tokens
COPY packages/ui ./packages/ui

FROM shared-packages AS web-builder
COPY apps/browser-extension ./apps/browser-extension
COPY apps/web ./apps/web
RUN bun run --filter '@agenteschat/web' build

FROM shared-packages AS runner-builder
COPY apps/server/runner ./apps/server/runner
COPY packages/setup ./packages/setup
RUN bun build apps/server/runner/main.ts --target=node --banner '#!/usr/bin/env node' --outfile /tmp/agentes-runner.mjs

FROM oven/bun:1.4.4
WORKDIR /app
# A named volume mounted on an empty image directory takes its owner: FILES_DIR in docker-compose.yml.
RUN install -d -o bun -g bun /data/files /data/speech
COPY --from=fonts /fonts /app/fonts
COPY --from=server-deps /app /app
COPY tsconfig.base.json docker-compose.yml install.sh ./
COPY packages ./packages
COPY apps/server ./apps/server
COPY --from=web-builder /app/apps/web/dist /app/apps/web/dist
COPY --from=runner-builder /tmp/agentes-runner.mjs /app/apps/web/dist/runner/agentes-runner.mjs
# The root filesystem can be read-only: the server writes only to /tmp and FILES_DIR, and the
# base image already turns off Bun's transpiler cache (BUN_RUNTIME_TRANSPILER_CACHE_PATH=0).
ENV NODE_ENV=production \
    WEB_DIR=/app/apps/web/dist \
    FONTS_DIR=/app/fonts \
    PORT=3000
USER bun
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=120s \
  CMD ["bun", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
# ENTRYPOINT, not CMD, so `docker compose run --rm agentes migrate` reaches main.ts as argv. An
# absolute path: `docker run -w /work … setup` runs it from the directory being set up.
ENTRYPOINT ["bun", "/app/apps/server/src/main.ts"]
