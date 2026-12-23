FROM node:24-bookworm-slim AS build
WORKDIR /opt/siakad
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY src ./src
RUN npm run build && npm prune --omit=dev --no-fund --no-audit

FROM node:24-bookworm-slim
WORKDIR /opt/siakad
ENV NODE_ENV=production SIAKAD_CONTAINER=1
COPY --from=build /opt/siakad/node_modules ./node_modules
COPY --from=build /opt/siakad/aplikasi.js ./
COPY package*.json index.html style.css yayasan.css favicon.svg server.js ./
COPY src ./src
COPY db ./db
COPY scripts ./scripts
USER node
CMD ["node","server.js"]
