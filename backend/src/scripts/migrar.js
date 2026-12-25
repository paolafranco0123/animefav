// Aplica las migraciones pendientes. Abrir Prisma tarda casi medio minuto en un servidor
// gratuito, así que antes se mira en la base de datos si hay alguna.
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const db = require('../config/database');

const RAIZ = path.resolve(__dirname, '../..');
// Base de datos nueva: aún no existe, o no tiene la tabla de Prisma.
const SIN_ESTRENAR = ['ER_BAD_DB_ERROR', 'ER_NO_SUCH_TABLE'];

async function pendientes() {
  const carpetas = fs
    .readdirSync(path.join(RAIZ, 'prisma/migrations'), { withFileTypes: true })
    .filter((entrada) => entrada.isDirectory())
    .map((entrada) => entrada.name);
  try {
    const [filas] = await db.query('SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL');
    const aplicadas = new Set(filas.map((fila) => fila.migration_name));
    return carpetas.filter((carpeta) => !aplicadas.has(carpeta));
  } catch (error) {
    if (SIN_ESTRENAR.includes(error.code)) return carpetas;
    throw error;
  }
}

const urlPrisma = () => {
  const { DATABASE_URL, DB_USER, DB_PASS, DB_HOST, DB_PORT, DB_NAME, DB_SSL } = process.env;
  if (DATABASE_URL) return DATABASE_URL;
  const credenciales = `${encodeURIComponent(DB_USER)}:${encodeURIComponent(DB_PASS)}`;
  return `mysql://${credenciales}@${DB_HOST}:${DB_PORT || 3306}/${DB_NAME}${DB_SSL === 'true' ? '?sslaccept=strict' : ''}`;
};

async function migrar() {
  const lista = await pendientes();
  if (!lista.length) return console.log('✅ Base de datos al día');
  console.log(`Aplicando migraciones: ${lista.join(', ')}`);
  const { status } = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: RAIZ,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: urlPrisma() },
  });
  if (status !== 0) throw new Error('Prisma no ha podido aplicar las migraciones');
}

module.exports = { migrar, pendientes, urlPrisma };
