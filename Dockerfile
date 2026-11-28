# Imagen del truco: compila la web y la sirve junto al servidor Colyseus.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/engine/package.json packages/engine/
COPY packages/server/package.json packages/server/
COPY packages/web/package.json packages/web/
RUN npm ci --ignore-scripts
COPY packages ./packages
RUN npm run build --workspace @truco/web

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=2567 HOST=0.0.0.0
COPY package.json package-lock.json ./
COPY packages/engine/package.json packages/engine/
COPY packages/server/package.json packages/server/
COPY packages/web/package.json packages/web/
RUN npm ci --omit=dev --ignore-scripts --workspace @truco/server && npm cache clean --force
COPY packages/engine/src packages/engine/src
COPY packages/server/src packages/server/src
COPY --from=build /app/packages/web/dist packages/web/dist
USER node
EXPOSE 2567
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:2567/salud || exit 1
CMD ["node", "--import", "tsx", "packages/server/src/index.ts"]
