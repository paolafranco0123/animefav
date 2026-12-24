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

module.exports = { paginacion, busqueda };
