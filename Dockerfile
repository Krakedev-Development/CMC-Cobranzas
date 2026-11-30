# Multi-stage build for CMC Cobranzas Frontend (React 19 + Vite 8 + Nginx)
# Etapa 1: Build Vite app
FROM node:22-alpine AS builder
WORKDIR /app

# Install dependencies
COPY package.json package-lock.json* ./
RUN npm ci

# Copy source code
COPY . .

# Build Vite app (variables de build se pasan via --build-arg)
ARG VITE_API_BASE_URL
ARG VITE_USE_REAL_API
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_USE_REAL_API=${VITE_USE_REAL_API}

RUN npm run build

# Etapa 2: Nginx para servir SPA
FROM nginx:alpine AS production

# Copy built assets
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy nginx config for SPA (history API fallback)
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]