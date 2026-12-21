# Imagen base: Linux mínimo (alpine) con Node 26, el mismo que usas en local
FROM node:26-alpine
WORKDIR /app

# Node 26 ya no trae corepack, así que pnpm se instala a mano
RUN npm install -g pnpm@11.5.0

# Primero SOLO los ficheros que definen dependencias.
# Así la capa de "pnpm install" se reutiliza mientras no cambien.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/shared/package.json packages/shared/
RUN pnpm install --frozen-lockfile --filter "@finex/api..."

# Ahora el código, que cambia mucho más a menudo
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
RUN pnpm --filter @finex/shared build

ENV NODE_ENV=production
WORKDIR /app/apps/api
# No ejecutar como root dentro del contenedor
USER node
EXPOSE 3000
CMD ["node", "--import", "tsx", "src/index.ts"]