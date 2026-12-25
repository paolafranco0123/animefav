const { z } = require('zod');

const texto = (max, error) => z.string({ error }).max(max, error).nullable();
const entero = (min, error) => z.int({ error }).min(min, error).max(2147483647, error).nullable();

// Imágenes: solo las de AniList, por HTTPS. Admitir otras permitiría colar imágenes de rastreo.
const esImagenAnilist = (valor) => {
  if (!URL.canParse(valor)) return false;
  const { protocol, host, username } = new URL(valor);
  return protocol === 'https:' && !username && (host === 'anilist.co' || host.endsWith('.anilist.co'));
};
const portada = z
  .string({ error: 'La URL de la portada no es válida' })
  .max(500, 'La URL de la portada no es válida')
  .refine(esImagenAnilist, 'La portada debe ser de AniList')
  .nullable();

const campos = {
  titulo: z
    .string({ error: 'El título es obligatorio' })
    .trim()
    .min(1, 'El título es obligatorio')
    .max(255, 'El título no puede superar los 255 caracteres'),
  descripcion: texto(10000, 'La descripción no es válida'),
  fecha_estreno: z.iso.date({ error: 'La fecha de estreno no es válida' }).nullable(),
  num_episodios: entero(0, 'El número de episodios no es válido'),
  edad_recomendada: texto(50, 'La edad recomendada no es válida'),
  imagen_portada: z.literal('').or(portada),
};

const crearAnime = z.object({
  titulo: campos.titulo,
  descripcion: campos.descripcion.default(null),
  fecha_estreno: campos.fecha_estreno.default(null),
  num_episodios: campos.num_episodios.default(0),
  edad_recomendada: campos.edad_recomendada.default(null),
  imagen_portada: campos.imagen_portada.default(null),
  mal_id: entero(1, 'El identificador de MyAnimeList no es válido').default(null),
});

const editarAnime = z
  .object(campos)
  .partial()
  .refine((datos) => Object.keys(datos).length > 0, 'No hay ningún campo que actualizar');

const errorId = 'El identificador de AniList no es válido';
const anilistId = z.int({ error: errorId }).min(1, errorId).max(2147483647, errorId);
// Lo único que se guarda de un anime de AniList. Cualquier otro campo se descarta.
const guardarAnime = z.object({
  anilistId,
  titulo: campos.titulo,
  imagen: portada,
});

module.exports = { crearAnime, editarAnime, guardarAnime, anilistId, esImagenAnilist };
