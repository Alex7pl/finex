# Etapa común: Node, pnpm y los ficheros de dependencias
FROM node:26-alpine AS base
WORKDIR /app
RUN npm install -g pnpm@11.5.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/

# Etapa de construcción: todas las dependencias + compilar
FROM base AS build
RUN pnpm install --frozen-lockfile --filter "@finex/web..."
COPY tsconfig.base.json ./
COPY scripts scripts
COPY packages/shared packages/shared
COPY apps/web apps/web
RUN pnpm --filter @finex/shared build && pnpm --filter @finex/web build

# Etapa final: solo dependencias de producción + lo compilado
FROM base
ENV NODE_ENV=production
RUN pnpm install --frozen-lockfile --prod --filter "@finex/web..."
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/web/build apps/web/build
WORKDIR /app/apps/web
USER node
EXPOSE 3000
CMD ["node_modules/.bin/react-router-serve", "./build/server/index.js"]