import { CONTROL } from './entorno';

export default async function limpiar() {
  await fetch(`${CONTROL}/datos`, { method: 'DELETE' });
}
