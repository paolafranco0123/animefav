// Arranque en producción: pone la base de datos al día, espera a Redis y abre el servidor.
// Si la base de datos falla no arranca, y el proveedor mantiene en marcha la versión anterior.
const { migrar, urlPrisma } = require('./src/scripts/migrar');
const redis = require('./src/config/redis');

const ESPERA_REDIS_MS = 15000;

// Sin Redis la aplicación funciona, pero sin caché ni límites de peticiones: se le da un margen.
const esperarRedis = () =>
  new Promise((resolve) => {
    if (redis.isReady) return resolve();
    redis.once('ready', resolve);
    setTimeout(resolve, ESPERA_REDIS_MS).unref();
  });

process.env.DATABASE_URL = urlPrisma();
Promise.all([migrar(), esperarRedis()])
  .then(() => require('./server'))
  .catch((error) => {
    console.error('❌ No se pudo arrancar:', error.message);
    process.exit(1);
  });
