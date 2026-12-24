const { z } = require('zod');

// Los mismos colores que ofrece la web en COLOR_OPTIONS (frontend/src/app/lists/page.js).
const COLORES = ['blue', 'green', 'purple', 'yellow', 'rose', 'orange', 'cyan', 'gray'];

const nombre = z
  .string({ error: 'El nombre de la lista es obligatorio' })
  .trim()
  .min(1, 'El nombre de la lista es obligatorio')
  .max(100, 'El nombre de la lista no puede superar los 100 caracteres');

const crearLista = z.object({ nombre, color: z.enum(COLORES, { error: 'El color no es válido' }).default('gray') });
const editarLista = z.object({ nombre });

const id = z.int({ error: 'El identificador no es válido' }).min(1, 'El identificador no es válido').max(2147483647, 'El identificador no es válido');
const anadirAnime = z
  .object({ animeId: id.optional(), malId: id.optional(), anilistId: id.optional() })
  .refine(({ animeId, malId, anilistId }) => animeId || malId || anilistId, 'Debes proporcionar animeId o anilistId');

module.exports = { crearLista, editarLista, anadirAnime };
