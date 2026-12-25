const { rateLimit } = require('express-rate-limit');
const { RedisStore } = require('rate-limit-redis');
const redis = require('../config/redis');

const MINUTO = 60 * 1000;

// Al arrancar, Redis tarda un instante en conectar: se espera como mucho 1 s.
// Después, si Redis falla, los comandos se rechazan sin esperar.
const conexionInicial = new Promise((resolve) => {
  if (redis.isReady) return resolve();
  redis.once('ready', resolve);
  setTimeout(resolve, 1000);
});

// Los contadores se guardan en Redis para que todos los contenedores del
// backend compartan el mismo límite. Si Redis no está disponible se deja pasar
// la petición: es preferible quedarse sin límite un rato a dejar la web caída.
const createLimiter = ({ name, message = 'Demasiadas peticiones. Inténtalo más tarde.', ...options }) =>
  rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    passOnStoreError: true,
    message: { error: message, code: 'RATE_LIMITED' },
    store: new RedisStore({
      prefix: `rl:${name}:`,
      sendCommand: async (...args) => {
        await conexionInicial;
        return redis.sendCommand(args);
      },
    }),
    ...options,
  });

const apiLimiter = createLimiter({ name: 'api', windowMs: 15 * MINUTO, limit: 1000 });

// Solo cuentan los intentos fallidos.
const loginLimiter = createLimiter({
  name: 'login',
  windowMs: 15 * MINUTO,
  limit: 10,
  skipSuccessfulRequests: true,
  message: 'Demasiados intentos de inicio de sesión. Espera 15 minutos.',
});

const registerLimiter = createLimiter({
  name: 'register',
  windowMs: 60 * MINUTO,
  limit: 10,
  message: 'Demasiados intentos de registro. Espera una hora.',
});

// Impide llenar el catálogo de animes inventados.
const guardarAnimeLimiter = createLimiter({ name: 'guardar-anime', windowMs: MINUTO, limit: 30 });

// Por usuario y no por IP: exigen sesión, así que van siempre detrás de authMiddleware.
const porUsuario = { windowMs: MINUTO, limit: 30, keyGenerator: (req) => String(req.user.id) };
const buscarUsuariosLimiter = createLimiter({ name: 'buscar-usuarios', ...porUsuario });
const seguirLimiter = createLimiter({ name: 'seguir', ...porUsuario });

// Foro. Editar cuenta igual que escribir: si no, serviría para saltarse el límite.
const crearHiloLimiter = createLimiter({
  name: 'foro-hilos', ...porUsuario, windowMs: 10 * MINUTO, limit: 3,
  message: 'Has creado varios hilos seguidos. Espera unos minutos para abrir otro.',
});
const mensajeForoLimiter = createLimiter({
  name: 'foro-mensajes', ...porUsuario, limit: 10,
  message: 'Vas muy deprisa. Espera un minuto antes de escribir otra vez.',
});
const reportarLimiter = createLimiter({
  name: 'foro-reportes', ...porUsuario, windowMs: 60 * MINUTO, limit: 10,
  message: 'Has enviado muchos reportes seguidos. Inténtalo más tarde.',
});

module.exports = {
  createLimiter,
  apiLimiter,
  loginLimiter,
  registerLimiter,
  guardarAnimeLimiter,
  buscarUsuariosLimiter,
  seguirLimiter,
  crearHiloLimiter,
  mensajeForoLimiter,
  reportarLimiter,
};
