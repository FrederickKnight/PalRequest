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
RUN pnpm install --frozen-lockfile

FROM deps AS dev
EXPOSE 8787
# install antes de arrancar: los volúmenes de node_modules solo se llenan desde la imagen la primera vez.
CMD ["sh", "-c", "pnpm install --frozen-lockfile && pnpm --filter @palrequest/api dev"]

FROM deps AS ci
ENV CI=true
COPY . .
CMD ["pnpm", "ci"]
