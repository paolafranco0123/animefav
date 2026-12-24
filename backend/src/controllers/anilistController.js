const db = require('../config/database');
const anilist = require('../services/anilistService');
const importarAnime = require('../services/importarAnime');

const responderError = (res, error, mensaje) => {
  console.error(mensaje, error.message);
  if (error.name !== 'AnilistError') return res.status(500).json({ error: mensaje });
  if (error.status === 404) return res.status(404).json({ error: 'Anime no encontrado' });
  return res.status(error.status).json({
    error: 'El servicio de anime no está disponible ahora mismo. Inténtalo en unos minutos.',
    code: 'ANILIST_NO_DISPONIBLE',
  });
};

const manejar = (mensaje, accion) => async (req, res) => {
  try {
    res.json(await accion(req));
  } catch (error) {
    responderError(res, error, mensaje);
  }
};

const search = manejar('Error al buscar animes', (req) => anilist.buscar(req.query));
const getTop = manejar('Error al obtener top animes', (req) => anilist.getTop(req.query));
const getTemporada = manejar('Error al obtener temporada actual', (req) => anilist.getTemporada(req.query));
const getAnime = manejar('Error al obtener anime', (req) => anilist.getAnime(req.params.anilistId));
const getPersonajes = manejar('Error al obtener personajes', async (req) => ({ data: await anilist.getPersonajes(req.params.anilistId) }));

const importar = manejar('Error al importar anime', async (req) => {
  const { id, nuevo } = await importarAnime(Number(req.params.anilistId));
  return { message: nuevo ? 'Anime importado exitosamente' : 'Anime ya existe', animeId: id };
});

const getCalendario = manejar('Error al obtener calendario de emisiones', async (req) => {
  const [viendo] = await db.execute(
    `SELECT a.anilist_id, a.num_episodios, la.episodios_vistos
     FROM Lista_Anime la
     INNER JOIN Lista l ON la.id_lista = l.id_lista
     INNER JOIN Anime a ON la.id_anime = a.id_anime
     WHERE l.id_usuario = ? AND l.nombre = 'Watching' AND a.anilist_id IS NOT NULL`,
    [req.user.id]
  );
  if (viendo.length === 0) return { data: [] };

  const emisiones = await anilist.getEmisiones(viendo.map((anime) => anime.anilist_id));
  return {
    data: emisiones.map((emision) => {
      const local = viendo.find((anime) => anime.anilist_id === emision.anilist_id);
      return {
        anilist_id: emision.anilist_id,
        titulo: emision.titulo,
        imagen: emision.imagen,
        score: emision.score,
        episodios_totales: emision.episodios || local.num_episodios,
        episodios_vistos: local.episodios_vistos,
        proximo_episodio: emision.proximo_episodio,
        proxima_emision: emision.proxima_emision,
      };
    }),
  };
});

module.exports = { search, getTop, getTemporada, getAnime, getPersonajes, importar, getCalendario, responderError };
