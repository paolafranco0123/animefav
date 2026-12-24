const { z } = require('zod');

const numero = (min, max, error) => z.coerce.number({ error }).int(error).min(min, error).max(max, error);

const paginacion = (limitePorDefecto) =>
  z.object({
    limit: numero(1, 100, 'El límite debe ser un número entre 1 y 100').default(limitePorDefecto),
    offset: numero(0, 2147483647, 'El desplazamiento no es válido').default(0),
  });

const busqueda = z.object({
  query: z
    .string({ error: 'Se requiere un término de búsqueda' })
    .trim()
    .min(1, 'Se requiere un término de búsqueda')
    .max(100, 'La búsqueda es demasiado larga'),
});

const paginaAnilist = z.object({
  page: numero(1, 200, 'La página no es válida').default(1),
  limit: numero(1, 50, 'El límite debe ser un número entre 1 y 50').default(25),
});
const busquedaAnilist = paginaAnilist.extend({
  query: z.string({ error: 'La búsqueda no es válida' }).trim().max(100, 'La búsqueda es demasiado larga').default(''),
  tipo: z.enum(['TV', 'MOVIE', 'OVA', 'SPECIAL', 'ONA'], { error: 'El tipo no es válido' }).optional(),
  estado: z.enum(['RELEASING', 'FINISHED', 'NOT_YET_RELEASED'], { error: 'El estado no es válido' }).optional(),
  anio: numero(1940, 2100, 'El año no es válido').optional(),
  puntuacion_min: numero(1, 10, 'La puntuación no es válida').optional(),
  genero: z.string({ error: 'El género no es válido' }).max(50, 'El género no es válido').optional(),
});

module.exports = { paginacion, busqueda, paginaAnilist, busquedaAnilist };
