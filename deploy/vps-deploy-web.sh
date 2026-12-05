#!/usr/bin/env bash
# Despliegue de CMC Cobranzas Web (Frontend) en el VPS, invocado por el workflow de GitHub Actions.
# Uso: bash vps-deploy-web.sh /tmp/cmc-web.tgz <release-id>
#
# Estructura esperada: /srv/docker/cmc/{compose.yml,.env,api/,web/}
# La primera vez hay que crear el stack a mano (ver deploy/DESPLIEGUE-VPS.md del repo CMC-Cobranzas-Backend).

set -Eeuo pipefail

TARBALL="${1:?falta tarball}"
RELEASE_ID="${2:-$(date +%Y%m%d%H%M%S)}"
STACK_DIR="${VPS_STACK_DIR:-/srv/docker/${VPS_STACK_NAME:-cmc}}"
COMPOSE_FILE="${STACK_DIR}/compose.yml"
WEB_DIR="${STACK_DIR}/web"
NEW_DIR="${STACK_DIR}/web.new"
OLD_DIR="${STACK_DIR}/web.old"
IMAGE="cmc-web:latest"
# Healthcheck HTTP en el puerto publicado (host 3004)
HEALTH_URL="http://127.0.0.1:3004/"
HEALTH_EXPECT="${HEALTH_EXPECT:-200}"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-60}"
HEALTH_INTERVAL=5
STAGE="inicio"

compose() {
  # --project-name fijo: sin él, Compose deriva el proyecto del directorio
  # de trabajo y los container_name explícitos entrarían en conflicto entre ejecuciones.
  docker compose --project-name "${VPS_COMPOSE_PROJECT:-cmc}" \
    -f "$COMPOSE_FILE" --env-file "$STACK_DIR/.env" "$@"
}

rollback_image() {
  local rollback_tag="cmc-web:back-${RELEASE_ID}"
  if docker image inspect "$rollback_tag" >/dev/null 2>&1; then
    docker tag "$rollback_tag" "$IMAGE"
  fi
}

on_error() {
  local exit_code=$?
  printf '[deploy-web] ERROR stage=%s line=%s exit=%s\n' "$STAGE" "$1" "$exit_code" >&2
  exit "$exit_code"
}
trap 'on_error "$LINENO"' ERR

STAGE="validaciones previas"
[ -f "$TARBALL" ] || { echo "No existe el tarball: $TARBALL" >&2; exit 2; }
[ -f "$COMPOSE_FILE" ] || { echo "No existe el compose: $COMPOSE_FILE" >&2; exit 3; }
[ -f "$STACK_DIR/.env" ] || { echo "No existe $STACK_DIR/.env (POSTGRES_PASSWORD)" >&2; exit 3; }
docker info >/dev/null 2>&1 || { echo "Docker no responde" >&2; exit 3; }
command -v curl >/dev/null 2>&1 || { echo "curl no instalado" >&2; exit 3; }

STAGE="preparar rollback de imagen"
if docker image inspect "$IMAGE" >/dev/null 2>&1; then
  docker tag "$IMAGE" "cmc-web:back-${RELEASE_ID}" || true
fi

STAGE="extraer release en web.new"
rm -rf "$NEW_DIR"
mkdir -p "$NEW_DIR"
tar -xzf "$TARBALL" -C "$NEW_DIR"

STAGE="conservar configuracion local"
if [ -f "$WEB_DIR/.env" ]; then cp -a "$WEB_DIR/.env" "$NEW_DIR/.env"; fi

STAGE="intercambiar version Web"
if [ -d "$WEB_DIR" ]; then rm -rf "$OLD_DIR"; mv "$WEB_DIR" "$OLD_DIR"; fi
mv "$NEW_DIR" "$WEB_DIR"

STAGE="construir y arrancar Web"
if ! compose up -d --build web; then
  echo "Fallo build/arranque Web" >&2
  if [ -d "$OLD_DIR" ]; then rm -rf "$WEB_DIR"; mv "$OLD_DIR" "$WEB_DIR"; fi
  rollback_image || true
  compose up -d --force-recreate web || true
  exit 1
fi

STAGE="healthcheck Web"
deadline=$(( $(date +%s) + HEALTH_TIMEOUT ))
healthy=0
last_code="000"
while [ "$(date +%s)" -lt "$deadline" ]; do
  last_code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$HEALTH_URL" || true)
  if [ "$last_code" = "$HEALTH_EXPECT" ] || [ "$last_code" = "200" ]; then
    healthy=1
    break
  fi
  sleep "$HEALTH_INTERVAL"
done
if [ "$healthy" -ne 1 ]; then
  echo "Healthcheck fallo Web: $HEALTH_URL (ultimo codigo: $last_code, esperado: $HEALTH_EXPECT)" >&2
  compose ps web || true
  curl -i --max-time 5 "$HEALTH_URL" || true
  compose logs --tail=100 web || true
  if [ -d "$OLD_DIR" ]; then rm -rf "$WEB_DIR"; mv "$OLD_DIR" "$WEB_DIR"; fi
  rollback_image || true
  compose up -d --force-recreate web || true
  exit 1
fi

STAGE="limpieza posterior al despliegue"
if command -v docker >/dev/null 2>&1; then
  while IFS= read -r img; do
    [ -z "$img" ] && continue
    if [ "$img" != "cmc-web:latest" ] && [ "$img" != "cmc-web:back-${RELEASE_ID}" ]; then
      docker rmi -f "$img" >/dev/null 2>&1 || true
    fi
  done < <(docker images --format '{{.Repository}}:{{.Tag}}' | grep '^cmc-web:' || true)

  # BuildKit comparte cache entre stacks: se purga solo la no usada y con
  # antiguedad minima. Desactivable con DEPLOY_PRUNE_BUILD_CACHE=0.
  if [ "${DEPLOY_PRUNE_BUILD_CACHE:-1}" = "1" ]; then
    echo "[limpieza] cache de build no usada (until=${DEPLOY_BUILD_CACHE_MAX_AGE:-168h})"
    docker builder prune -f --filter "until=${DEPLOY_BUILD_CACHE_MAX_AGE:-168h}" 2>&1 | tail -n 3 || true
  fi

  rm -f "$TARBALL" /tmp/vps-deploy-web.sh
fi

STAGE="limpiar version anterior"
rm -rf "$OLD_DIR"
echo "Web desplegada: $RELEASE_ID"
echo "Comprobacion: curl -s -o /dev/null -w '%{http_code}' $HEALTH_URL  -> $HEALTH_EXPECT"