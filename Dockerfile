# syntax=docker/dockerfile:1
# Multi-stage build for CMC Cobranzas Frontend (React 19 + Vite 8 + Nginx)

# ---------------------------------------------------------------------------
# Base: corepack habilita pnpm según "packageManager" de package.json
# ---------------------------------------------------------------------------
FROM node:22-alpine AS base
WORKDIR /app
RUN corepack enable

# ---------------------------------------------------------------------------
# Dependencias
# ---------------------------------------------------------------------------
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# ---------------------------------------------------------------------------
# Desarrollo local (docker-compose.yml usa target: dev)
# ---------------------------------------------------------------------------
FROM deps AS dev
COPY . .
EXPOSE 5173
CMD ["pnpm", "run", "dev"]

# ---------------------------------------------------------------------------
# Build de producción
# ---------------------------------------------------------------------------
FROM deps AS builder
COPY . .

# Variables de Vite: se inlinean en el bundle, por eso van como build args.
ARG VITE_API_BASE_URL
ARG VITE_USE_REAL_API
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_USE_REAL_API=${VITE_USE_REAL_API}

RUN pnpm run build

# ---------------------------------------------------------------------------
# Runtime: Nginx sirviendo la SPA
# ---------------------------------------------------------------------------
FROM nginx:alpine AS production

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
