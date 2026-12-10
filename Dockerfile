# syntax=docker/dockerfile:1

ARG NODE_IMAGE=node:26-bookworm-slim

# ---- Build ----------------------------------------------------------------
FROM ${NODE_IMAGE} AS build
WORKDIR /app
# Werkzeuge, falls native Module (better-sqlite3) aus dem Quellcode gebaut werden müssen
RUN apt-get update \
	&& apt-get install -y --no-install-recommends python3 make g++ \
	&& rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json .npmrc ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev

# ---- Laufzeit -------------------------------------------------------------
FROM ${NODE_IMAGE} AS runtime
ENV NODE_ENV=production \
	TZ=Europe/Berlin \
	PORT=3000 \
	DATA_DIR=/data
WORKDIR /app
COPY --from=build --chown=node:node /app/package.json /app/server.js /app/CHANGELOG.md ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/build ./build
COPY --from=build --chown=node:node /app/drizzle ./drizzle
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME ["/data"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
	CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "server.js"]
