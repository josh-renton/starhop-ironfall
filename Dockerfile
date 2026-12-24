# Starhop: Ironfall game server. Builds Starhop.html from source, then runs the
# public server, which serves the page and hosts the private rooms.
#   docker build -t ironfall .
#   docker run -p 8080:8080 -e PUBLIC_ORIGIN=https://ironfall.example.com ironfall

# Stage 1: bundle the game page with esbuild.
FROM node:22-alpine AS page
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY hop/ hop/
RUN node hop/build.mjs

# Stage 2: the server needs only the page, the game rules and two packages.
FROM node:22-alpine
WORKDIR /app
COPY hop/online/package.json hop/online/package-lock.json hop/online/
RUN npm ci --omit=dev --no-audit --no-fund --prefix hop/online && npm cache clean --force
COPY hop/rules.js hop/levels.js hop/creatures.js hop/expansion.js hop/arsenal.js hop/duel.js hop/survival.js hop/solids.js hop/obstacles.js hop/operations.js hop/guards.js hop/
COPY hop/online/server.mjs hop/online/room.mjs hop/online/
COPY --from=page /app/Starhop.html ./
ENV NODE_ENV=production PORT=8080 TRUST_PROXY=1
EXPOSE 8080
USER node
HEALTHCHECK CMD wget -qO- http://127.0.0.1:${PORT}/healthz || exit 1
CMD ["node","hop/online/server.mjs"]
