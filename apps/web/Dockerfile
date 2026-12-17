# 1. Build the shop with Node
FROM node:26-slim AS build
WORKDIR /apps
COPY web/package.json web/package-lock.json web/
RUN cd web && npm ci
COPY web web
COPY shared shared
COPY api/src/schemas api/src/schemas
ENV VITE_API_URL=""
RUN cd web && npx vite build

# 2. Serve the built files with Caddy
FROM caddy:2
COPY --from=build /apps/web/dist /srv
COPY web/Caddyfile /etc/caddy/Caddyfile
