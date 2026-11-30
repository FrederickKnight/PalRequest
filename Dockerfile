# Solo dev y CI: no hay target de producción, producción se despliega con `wrangler deploy`.
# glibc (bookworm), no Alpine: workerd no funciona con musl.
FROM node:22-bookworm-slim AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    WRANGLER_SEND_METRICS=false
# workerd recientes cargan los certificados CA del sistema al arrancar y la imagen slim no trae ninguno.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

# Solo los manifiestos: la capa de dependencias se reutiliza mientras no cambie el lockfile.
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY api/package.json api/
COPY web/package.json web/
RUN pnpm install --frozen-lockfile

FROM deps AS dev
# 8787: wrangler dev (API y build de la SPA). 5173: Vite con HMR, que reenvía /api, /img y /health a 8787.
EXPOSE 8787 5173
# install antes de arrancar: los volúmenes de node_modules solo se llenan desde la imagen la primera vez.
# Un solo contenedor para los dos servidores: así hay un único install sobre los volúmenes compartidos.
# web/dist tiene que existir aunque no haya build: wrangler falla si falta el directorio de assets.
CMD ["sh", "-c", "mkdir -p web/dist && pnpm install --frozen-lockfile && pnpm -r --parallel dev"]

FROM deps AS ci
ENV CI=true
COPY . .
# El build de la SPA va en la imagen: CI falla si no compila, y el servicio deploy sube web/dist.
RUN pnpm build
CMD ["pnpm", "ci"]
