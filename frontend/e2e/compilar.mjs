// Compila la web para los tests en su propia carpeta: .next lleva dentro la dirección del
// backend normal y aquí hace falta la del backend de los tests.
import { spawnSync } from 'node:child_process';

const { status } = spawnSync(process.execPath, ['node_modules/next/dist/bin/next', 'build'], {
  stdio: 'inherit',
  env: { ...process.env, NEXT_DIST_DIR: '.next-e2e', NEXT_PUBLIC_API_URL: 'http://localhost:3002/api' },
});
process.exit(status ?? 1);
