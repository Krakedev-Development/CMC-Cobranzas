# CMC Cobranzas

Sistema de cobranzas de ClearMinds Consultores CMC (Gestión de Cobranzas y Conciliación): SPA en React 19, TypeScript y Vite 8 con Tailwind CSS 4, que gestiona clientes, deudas, pagos, conciliación, OCR de comprobantes y auditoría, consumiendo la API del repositorio `CMC-Cobranzas-Backend`.

## Requisitos

- Node.js 22 (el Dockerfile se basa en `node:22-alpine`).
- pnpm gestionado con Corepack; la versión está fijada en `package.json` (`"packageManager": "pnpm@12.23.0"`):

```bash
corepack enable
```

## Instalación y desarrollo

```bash
pnpm install
pnpm run dev
```

La aplicación queda disponible en `http://localhost:5173` (el script fija `--port=5173 --host=0.0.0.0`).

Por defecto la API apunta a `http://localhost:3000`; define `VITE_API_BASE_URL` si tu backend corre en otro host o puerto (ver [Variables de entorno](#variables-de-entorno)).

## Scripts disponibles

| Script    | Comando                            | Descripción                                                   |
| --------- | ---------------------------------- | ------------------------------------------------------------- |
| `dev`     | `vite --port=5173 --host=0.0.0.0`  | Servidor de desarrollo en `http://localhost:5173`.            |
| `build`   | `vite build`                       | Build de producción en `dist/`.                               |
| `preview` | `vite preview`                     | Sirve el build de `dist/` (puerto por defecto de Vite: 4173). |
| `clean`   | `rm -rf dist server.js`            | Elimina artefactos de build (sintaxis de shell Unix).         |
| `lint`    | `eslint "src/**/*.{ts,tsx}" --fix` | ESLint sobre `src/`, con corrección automática en el lugar.   |
| `format`  | `prettier --write .`               | Formatea el proyecto con Prettier.                            |

## Variables de entorno

El código solo lee las variables siguientes. Defínelas en un archivo `.env.local` (los archivos `.env*` están excluidos por `.gitignore`, salvo `.env.example`).

| Variable            | Obligatoria | Descripción                                                                                                          |
| ------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | No          | URL base de la API del backend, por ejemplo `https://<host-de-la-api>/api`. Tiene la máxima prioridad.               |
| `VITE_API_URL`      | No          | Fallback secundario por compatibilidad; solo se usa si `VITE_API_BASE_URL` no está definida.                         |
| `DISABLE_HMR`       | No          | Variable del proceso de Node, no llega al bundle del cliente: con `"true"` desactiva HMR y el file watching de Vite. |

Orden de resolución de la URL base de la API (en `src/services/api.ts`):

1. `VITE_API_BASE_URL`
2. `VITE_API_URL`
3. `http://localhost:3000`

## Build y lint

```bash
pnpm run build
pnpm run lint
```

## Docker

Desarrollo local con Docker:

```bash
docker compose up --build
```

El servicio `web` (target `dev` del Dockerfile) publica el puerto `3004` del host hacia el `5173` del contenedor: abre `http://localhost:3004`. Ese compose fija `VITE_API_BASE_URL=http://localhost:4004/api`, el puerto en que el backend queda expuesto en el host.

La imagen de producción es multi-stage: compila con pnpm vía Corepack (Node 22) y sirve `dist/` con Nginx en el puerto 80, con fallback SPA. Como Vite inlinea las variables `VITE_*` en el bundle durante el build, `VITE_API_BASE_URL` se recibe como build argument en el Dockerfile; declararla solo en `environment` no afectaría al bundle. El compose de producción vive en el repositorio `CMC-Cobranzas-Backend` (`deploy/compose.yml`) y pasa `VITE_API_BASE_URL` como build argument con el valor de producción.

Nota: el Dockerfile y los composes también declaran `VITE_USE_REAL_API`, pero el código actual no la lee, por lo que no tiene efecto.

## Despliegue

El frontend se publica en `https://cobranzas.clearmindsec.com` (proxy Nginx hacia `127.0.0.1:3004`) y consume `https://api.cobranzas.clearmindsec.com/api`. El procedimiento completo (VPS, Nginx, certificados y scripts de despliegue) está en el runbook `deploy/DESPLIEGUE-VPS.md` del repositorio `CMC-Cobranzas-Backend`.
