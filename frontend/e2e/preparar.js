import { CONTROL } from './entorno';

// Si no responde el backend de los tests, o no usa la base de datos de test, no se ejecuta nada.
export default async function preparar() {
  const salud = await fetch(`${CONTROL}/salud`).then((r) => r.json()).catch(() => null);
  if (salud?.bd !== 'animefav_test') {
    throw new Error('El backend de los tests no está en marcha con animefav_test. Usa: bash scripts/test-e2e.sh');
  }
}
