const { z } = require('zod');
const { progreso } = require('./valores');

// Los mismos colores que ofrece la web en COLORES (frontend/src/lib/listas.js).
const COLORES = ['blue', 'green', 'purple', 'yellow', 'rose', 'orange', 'cyan', 'gray'];

const nombre = z
  .string({ error: 'El nombre de la lista es obligatorio' })
  .trim()
  .min(1, 'El nombre de la lista es obligatorio')
  .max(100, 'El nombre de la lista no puede superar los 100 caracteres');

const color = z.enum(COLORES, { error: 'El color no es válido' });
const crearLista = z.object({ nombre, color: color.default('gray') });
const editarLista = z.object({ nombre, color: color.optional() });
const privacidadLista = z.object({ publica: z.boolean({ error: 'La privacidad debe ser true o false' }) });

const id = z.int({ error: 'El identificador no es válido' }).min(1, 'El identificador no es válido').max(2147483647, 'El identificador no es válido');
// El total de episodios lo envía el navegador y solo afecta al progreso de quien lo añade.
const anadirAnime = z.object({ animeId: id, episodios: progreso.shape.episodios_vistos.optional() });
const moverAnime = z.object({ destino: id, episodios: progreso.shape.episodios_vistos.optional() });

module.exports = { crearLista, editarLista, privacidadLista, anadirAnime, moverAnime };
