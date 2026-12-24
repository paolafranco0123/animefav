#!/usr/bin/env bash
# Ejecuta todos los tests del backend dentro de Docker, contra animefav_test.
# Uso (Git Bash, desde la raíz): bash scripts/test-docker.sh
set -u
LOGS=$(mktemp -d)
export MSYS_NO_PATHCONV=1 # Git Bash no debe convertir /tmp en una ruta de Windows
COPIA=/tmp/animefav-tests
en_test() { docker compose exec -T -w "$COPIA" -e NODE_ENV=test -e DB_NAME=animefav_test backend "$@"; }
jest() { local log=$1; shift; en_test npx jest --silent "$@" >"$LOGS/$log.log" 2>&1; }
# Los tests de login comparten un contador de 10 fallos por IP: se vacía entre pasos.
limpiar() { docker compose exec -T redis sh -c "redis-cli --scan --pattern 'rl:login:*' | xargs -r redis-cli del; redis-cli --scan --pattern 'rl:register:*' | xargs -r redis-cli del" >/dev/null 2>&1; }
IGNORAR=(--testPathIgnorePatterns /node_modules/ env.setup.js)
CON_LOGIN=(auth.test.js peticionesMalFormadas.test.js registerEmail.test.js loginPrivacidad.test.js)

# Copia el código actual a una carpeta temporal del contenedor: ni la app en marcha
# ni su base de datos se tocan, y no hace falta reconstruir la imagen.
docker compose exec -T backend sh -c "rm -rf $COPIA && mkdir $COPIA && ln -s /app/node_modules $COPIA/node_modules" \
  && tar -C backend --exclude=node_modules --exclude=".env*" -cf - . | docker compose exec -T backend tar -xf - -C "$COPIA" \
  || { echo "ABORTADO: no se pudo copiar el código"; exit 1; }

en_test node -e 'require("./src/config/database").query("SELECT DATABASE() d").then(([r])=>process.exit(r[0].d==="animefav_test"?0:1),()=>process.exit(1))' >/dev/null 2>&1 \
  || { echo "ABORTADO: no se está usando animefav_test"; exit 1; }

en_test sh -c 'DATABASE_URL="mysql://$DB_USER:$DB_PASS@$DB_HOST:3306/animefav_test" npx prisma migrate deploy' >"$LOGS/migraciones.txt" 2>&1 \
  || { cat "$LOGS/migraciones.txt"; exit 1; }

cadena_login() {
  local ok=0
  limpiar; jest login1 __tests__/auth.test.js peticionesMalFormadas registerEmail || ok=1
  limpiar; jest login2 loginPrivacidad || ok=1
  return $ok
}

rc=0; pids=()
for i in 1 2; do jest "grupo$i" --shard=$i/2 "${IGNORAR[@]}" "${CON_LOGIN[@]}" rateLimit.test.js & pids+=($!); done
cadena_login & pids+=($!)
for p in "${pids[@]}"; do wait "$p" || rc=1; done
# Borra todos los contadores: solo y al final.
jest limites rateLimit || rc=1

grep -hE '^(Tests|Test Suites|FAIL)|●' "$LOGS"/*.log
# Ningún archivo puede quedarse sin ejecutar por un patrón mal escrito.
hay=$(en_test sh -c 'ls __tests__/*.test.js | wc -l' 2>/dev/null | tr -d '[:space:]')
hechos=$(sed -nE 's/^Test Suites:.* ([0-9]+) total.*/\1/p' "$LOGS"/*.log | awk '{s+=$1} END {print s+0}')
total=$(sed -nE 's/^Tests:.* ([0-9]+) total.*/\1/p' "$LOGS"/*.log | awk '{s+=$1} END {print s+0}')
echo "Archivos: $hechos de $hay. Tests: $total"
[ "$hechos" = "$hay" ] || rc=1
echo "Registros: $LOGS"
[ $rc -eq 0 ] && echo "TODO CORRECTO" || echo "HAY FALLOS"
exit $rc
