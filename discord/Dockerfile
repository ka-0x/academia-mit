# Khaos Group Discord bot. The provisioner runs on a host or through the
# optional compose service, using the same compiled code.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY shared ./shared
COPY provisioner ./provisioner
COPY bot ./bot
RUN npm run build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    BOT_HEALTH_HOST=0.0.0.0 \
    BOT_HEALTH_PORT=3001
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && mkdir -p /app/data && chown -R node:node /app/data
COPY --from=build /app/dist ./dist
COPY provisioner/config ./provisioner/config
USER node
EXPOSE 3001
VOLUME ["/app/data"]
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3001/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/bot/src/index.js"]
