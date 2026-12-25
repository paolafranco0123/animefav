#!/usr/bin/env bash
# Tests de extremo a extremo con Playwright, contra animefav_test y con los servicios externos simulados.
# Uso (Git Bash, desde la raíz): bash scripts/test-e2e.sh [opciones de Playwright]
# No lo ejecutes a la vez que scripts/test-docker.sh: comparten base de datos.
set -u
compose() { docker compose -f docker-compose.yml -f docker-compose.e2e.yml "$@"; }
LOGS=$(mktemp -d)
# Solo se borran los contenedores de los tests; la app y su base de datos siguen como estaban.
trap 'compose rm -sf backend-e2e redis-e2e >/dev/null 2>&1' EXIT

# Arrancar el backend y compilar la web no dependen entre sí: van a la vez.
compose up -d --build --wait backend-e2e >"$LOGS/backend.log" 2>&1 & backend=$!
(cd frontend && npm run build:e2e) >"$LOGS/web.log" 2>&1 & web=$!
wait $backend || { cat "$LOGS/backend.log"; compose logs --tail 40 backend-e2e; echo "ABORTADO: no arranca el backend de los tests"; wait; exit 1; }
wait $web || { cat "$LOGS/web.log"; echo "ABORTADO: la web no compila"; exit 1; }

(cd frontend && npm run test:e2e -- "$@")
rc=$?
[ $rc -eq 0 ] || compose logs --no-log-prefix --tail 30 backend-e2e
exit $rc
