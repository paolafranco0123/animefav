const redis = require('../config/redis');

// AniList admite 30 peticiones por minuto; dejamos margen.
const LIMITE = 25;
const VENTANA_MS = 60 * 1000;
const ESPERA_MAXIMA_MS = 5000;
// Los tests usan sus propias claves para no gastar el límite de la app en marcha.
const PREFIJO = process.env.NODE_ENV === 'test' ? 'test:anilist' : 'anilist';
const CLAVE = `${PREFIJO}:limite`;
const CLAVE_PAUSA = `${PREFIJO}:pausa`;

// Ventana deslizante. Devuelve 0 si hay hueco o los ms que faltan para que lo haya.
const RESERVAR = `
local pausa = redis.call('PTTL', KEYS[2])
if pausa > 0 then return pausa end
local t = redis.call('TIME')
local ahora = t[1] * 1000 + math.floor(t[2] / 1000)
local ventana = tonumber(ARGV[2])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', ahora - ventana)
if redis.call('ZCARD', KEYS[1]) < tonumber(ARGV[1]) then
  redis.call('ZADD', KEYS[1], ahora, t[1] .. '-' .. t[2])
  redis.call('PEXPIRE', KEYS[1], ventana)
  return 0
end
local primera = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
return math.max(1, tonumber(primera[2]) + ventana - ahora)
`;

// Si Redis no está disponible, cada proceso lleva su propia cuenta.
let usos = [];
let pausaHasta = 0;
const reservarEnMemoria = () => {
  const ahora = Date.now();
  if (pausaHasta > ahora) return pausaHasta - ahora;
  usos = usos.filter((uso) => uso > ahora - VENTANA_MS);
  if (usos.length < LIMITE) {
    usos.push(ahora);
    return 0;
  }
  return usos[0] + VENTANA_MS - ahora;
};

const reservar = async () => {
  try {
    return await redis.eval(RESERVAR, { keys: [CLAVE, CLAVE_PAUSA], arguments: [String(LIMITE), String(VENTANA_MS)] });
  } catch {
    return reservarEnMemoria();
  }
};

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Espera un hueco como mucho 5 s. Devuelve false si no lo hay.
async function pedirTurno() {
  const fin = Date.now() + ESPERA_MAXIMA_MS;
  for (;;) {
    const falta = await reservar();
    if (falta === 0) return true;
    if (Date.now() + falta > fin) return false;
    await esperar(falta);
  }
}

// Tras un 429, nadie vuelve a llamar hasta que pase el tiempo que pide AniList.
async function pausar(segundos) {
  const ms = Math.max(1, Number(segundos) || 60) * 1000;
  pausaHasta = Date.now() + ms;
  try {
    await redis.set(CLAVE_PAUSA, '1', { PX: ms });
  } catch {
    // Sin Redis vale la pausa en memoria.
  }
}

module.exports = { pedirTurno, pausar, LIMITE };
