const axios = require('axios');
const redis = require('../config/redis');
const { pedirTurno, pausar } = require('./limiteAnilist');

const anilist = axios.create({ baseURL: 'https://graphql.anilist.co', timeout: 8000 });

const MINUTO = 60;
const HORA = 60 * MINUTO;
const TTL = { BUSQUEDA: 15 * MINUTO, TOP: HORA, TEMPORADA: 30 * MINUTO, EMISION: 30 * MINUTO, DETALLE: 6 * HORA, PERSONAJES: 24 * HORA };
// Copia de respaldo: dura más y solo se usa si AniList no responde.
const TTL_RESPALDO = 7 * 24 * HORA;

class AnilistError extends Error {
  constructor(message, status, cause) {
    super(message);
    this.name = 'AnilistError';
    this.status = status;
    this.cause = cause;
  }
}

// Lo que ha respondido AniList, en una línea corta para los registros.
function motivo({ response, code, message }) {
  if (!response) return code || message;
  const cuerpo = typeof response.data === 'string' ? response.data : JSON.stringify(response.data ?? '');
  const texto = cuerpo.replace(/<(style|script)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return `${response.status}: ${texto.slice(0, 300)}`;
}

async function consultar(query, variables) {
  if (!(await pedirTurno())) throw new AnilistError('AniList: límite de peticiones alcanzado', 429);
  try {
    // JSON descarta las variables undefined, así AniList ignora esos filtros.
    const { data } = await anilist.post('/', { query, variables });
    return data.data;
  } catch (error) {
    const status = error.response?.status;
    if (status === 404) throw new AnilistError('Anime no encontrado', 404, error);
    if (status === 429) {
      await pausar(error.response.headers?.['retry-after']);
      throw new AnilistError('AniList: demasiadas peticiones', 429, error);
    }
    throw new AnilistError(`AniList no disponible (${motivo(error)})`, 503, error);
  }
}

async function leer(clave) {
  try {
    const valor = await redis.get(clave);
    return valor ? JSON.parse(valor) : null;
  } catch {
    return null;
  }
}

async function guardar(clave, datos, ttl) {
  try {
    await redis.setEx(clave, ttl, JSON.stringify(datos));
  } catch {
    // Sin Redis seguimos funcionando, solo que sin caché.
  }
}

// Caché fresca -> AniList -> copia de respaldo -> error.
async function conCache(clave, ttl, obtener) {
  const fresco = await leer(clave);
  if (fresco) return fresco;
  try {
    const datos = await obtener();
    await guardar(clave, datos, ttl);
    await guardar(`respaldo:${clave}`, datos, TTL_RESPALDO);
    return datos;
  } catch (error) {
    if (error.status === 404) throw error;
    const respaldo = await leer(`respaldo:${clave}`);
    if (!respaldo) throw error;
    console.warn(`⚠️ ${error.message}. Sirviendo copia de respaldo: ${clave}`);
    return respaldo;
  }
}

const CAMPOS_RESUMEN = `
  id idMal title { romaji english } coverImage { large extraLarge }
  averageScore episodes startDate { year month day }`;

const PAGINA = `
  query ($page: Int, $perPage: Int, $search: String, $season: MediaSeason, $seasonYear: Int, $sort: [MediaSort],
         $format: MediaFormat, $status: MediaStatus, $desde: FuzzyDateInt, $hasta: FuzzyDateInt, $notaMayorQue: Int, $genre: String) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { currentPage hasNextPage }
      media(type: ANIME, isAdult: false, search: $search, season: $season, seasonYear: $seasonYear, sort: $sort,
            format: $format, status: $status, startDate_greater: $desde, startDate_lesser: $hasta, averageScore_greater: $notaMayorQue, genre: $genre) { ${CAMPOS_RESUMEN} }
    }
  }`;

const DETALLE = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      ${CAMPOS_RESUMEN}
      description(asHtml: false) genres format status season seasonYear duration source isAdult
      studios(isMain: true) { nodes { name } }
      trailer { id site }
      relations { edges { relationType(version: 2) node { id type title { romaji } } } }
    }
  }`;

const PERSONAJES = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      characters(sort: [ROLE, RELEVANCE], perPage: 25) { nodes { id name { full } image { large } } }
    }
  }`;

const EMISION = `
  query ($ids: [Int]) {
    Page(perPage: 50) {
      media(id_in: $ids, type: ANIME, status: RELEASING) { ${CAMPOS_RESUMEN} nextAiringEpisode { airingAt episode } }
    }
  }`;

const POR_MAL = `
  query ($ids: [Int]) {
    Page(perPage: 50) { media(idMal_in: $ids, type: ANIME) { id idMal title { romaji } } }
  }`;

const FORMATOS = { TV: 'TV', TV_SHORT: 'TV corto', MOVIE: 'Película', OVA: 'OVA', ONA: 'ONA', SPECIAL: 'Especial', MUSIC: 'Musical' };
const ESTADOS = { RELEASING: 'En emisión', FINISHED: 'Finalizado', NOT_YET_RELEASED: 'Próximamente', CANCELLED: 'Cancelado', HIATUS: 'En pausa' };
const TEMPORADAS = { WINTER: 'Invierno', SPRING: 'Primavera', SUMMER: 'Verano', FALL: 'Otoño' };
const RELACIONES = {
  PREQUEL: 'Precuela', SEQUEL: 'Secuela', PARENT: 'Historia principal', SIDE_STORY: 'Historia paralela', SUMMARY: 'Resumen',
  ALTERNATIVE: 'Versión alternativa', SPIN_OFF: 'Spin-off', CHARACTER: 'Personajes en común', COMPILATION: 'Recopilación', CONTAINS: 'Contiene',
};
// MANGA -> Manga, LIGHT_NOVEL -> Light novel
const legible = (codigo) => (codigo ? codigo.charAt(0) + codigo.slice(1).toLowerCase().replaceAll('_', ' ') : null);

const ENTIDADES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#039;': "'", '&#39;': "'", '&nbsp;': ' ', '&mdash;': '—' };
const limpiarTexto = (html) =>
  (html || '')
    .replace(/\r?\n/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:amp|lt|gt|quot|nbsp|mdash|#0?39);/g, (entidad) => ENTIDADES[entidad])
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

// Solo si se conoce el día exacto: la columna fecha_estreno es DATE.
const aFecha = ({ year, month, day } = {}) =>
  year && month && day ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : null;

const aResumen = (media) => ({
  anilist_id: media.id,
  mal_id: media.idMal,
  titulo: media.title.romaji || media.title.english || 'Sin título',
  titulo_ingles: media.title.english,
  imagen: media.coverImage?.large || '',
  imagen_grande: media.coverImage?.extraLarge || media.coverImage?.large || '',
  score: media.averageScore ? media.averageScore / 10 : null,
  episodios: media.episodes,
  fecha_estreno: aFecha(media.startDate ?? {}),
  anio: media.startDate?.year ?? null,
});

const aDetalle = (media) => ({
  ...aResumen(media),
  sinopsis: limpiarTexto(media.description),
  generos: media.genres || [],
  estudios: media.studios?.nodes.map((estudio) => estudio.name) || [],
  trailer: media.trailer?.site === 'youtube' ? `https://www.youtube.com/embed/${media.trailer.id}` : null,
  tipo: FORMATOS[media.format] || null,
  estado: ESTADOS[media.status] || null,
  en_emision: media.status === 'RELEASING',
  temporada: media.season ? `${TEMPORADAS[media.season]} ${media.seasonYear}` : null,
  duracion: media.duration ? `${media.duration} min` : null,
  fuente: legible(media.source),
  adulto: Boolean(media.isAdult),
  relacionados: (media.relations?.edges || [])
    .filter(({ node }) => node.type === 'ANIME')
    .map(({ relationType, node }) => ({ anilist_id: node.id, titulo: node.title.romaji, relacion: RELACIONES[relationType] || 'Otro' })),
});

const aPagina = ({ Page }) => ({
  data: Page.media.map(aResumen),
  pagination: { page: Page.pageInfo.currentPage, has_next_page: Page.pageInfo.hasNextPage },
});

const pedirPagina = (clave, ttl, variables) =>
  conCache(`anilist:${clave}:${JSON.stringify(variables)}`, ttl, async () => aPagina(await consultar(PAGINA, variables)));

const enLotes = (lista, tamano) =>
  Array.from({ length: Math.ceil(lista.length / tamano) }, (_, i) => lista.slice(i * tamano, (i + 1) * tamano));

const temporadaDe = (fecha) => ({
  season: ['WINTER', 'SPRING', 'SUMMER', 'FALL'][Math.floor(fecha.getUTCMonth() / 3)],
  seasonYear: fecha.getUTCFullYear(),
});

const buscar = ({ query, page = 1, limit = 25, tipo, estado, anio, puntuacion_min, genero }) =>
  pedirPagina('buscar', TTL.BUSQUEDA, {
    page,
    perPage: limit,
    search: query || undefined,
    format: tipo,
    status: estado,
    // Fechas como AAAAMMDD: todo lo que cae dentro del año.
    desde: anio && anio * 10000,
    hasta: anio && (anio + 1) * 10000,
    // AniList puntúa sobre 100 y el filtro es «mayor que».
    notaMayorQue: puntuacion_min && puntuacion_min * 10 - 1,
    genre: genero,
    sort: query ? ['SEARCH_MATCH'] : ['SCORE_DESC'],
  });

const getTop = ({ page = 1, limit = 25 } = {}) => pedirPagina('top', TTL.TOP, { page, perPage: limit, sort: ['SCORE_DESC'] });

const getTemporada = ({ page = 1, limit = 25 } = {}, fecha = new Date()) =>
  pedirPagina('temporada', TTL.TEMPORADA, { page, perPage: limit, ...temporadaDe(fecha), sort: ['POPULARITY_DESC'] });

const getAnime = (id) =>
  conCache(`anilist:anime:${id}`, TTL.DETALLE, async () => aDetalle((await consultar(DETALLE, { id: Number(id) })).Media));

const getPersonajes = (id) =>
  conCache(`anilist:personajes:${id}`, TTL.PERSONAJES, async () => {
    const { Media } = await consultar(PERSONAJES, { id: Number(id) });
    return Media.characters.nodes
      .filter(({ image }) => image?.large && !image.large.endsWith('/default.jpg'))
      .map(({ id: personajeId, name, image }) => ({ id: personajeId, nombre: name.full, imagen: image.large }));
  });

// De los animes indicados, los que están en emisión y cuándo sale su próximo episodio.
async function getEmisiones(ids) {
  const emisiones = [];
  for (const lote of enLotes([...new Set(ids)].sort((a, b) => a - b), 50)) {
    emisiones.push(...(await conCache(`anilist:emision:${lote.join(',')}`, TTL.EMISION, async () => {
      const { Page } = await consultar(EMISION, { ids: lote });
      return Page.media.map((media) => ({
        ...aResumen(media),
        proximo_episodio: media.nextAiringEpisode?.episode ?? null,
        proxima_emision: media.nextAiringEpisode ? new Date(media.nextAiringEpisode.airingAt * 1000).toISOString() : null,
      }));
    })));
  }
  return emisiones;
}

// Correspondencia MyAnimeList -> AniList. Sin caché: solo la usa la migración.
async function buscarPorMal(malIds) {
  const encontrados = [];
  // Lotes de 25: un ID de MAL puede tener varias fichas y la página admite 50.
  for (const lote of enLotes(malIds, 25)) {
    const { Page } = await consultar(POR_MAL, { ids: lote });
    encontrados.push(...Page.media.map(({ id, idMal, title }) => ({ anilist_id: id, mal_id: idMal, titulo: title.romaji })));
  }
  return encontrados;
}

const paraBD = (anime) => ({
  titulo: anime.titulo.slice(0, 255),
  descripcion: anime.sinopsis,
  fecha_estreno: anime.fecha_estreno,
  num_episodios: anime.episodios || 0,
  edad_recomendada: anime.adulto ? 'Contenido adulto' : null,
  imagen_portada: anime.imagen_grande,
  mal_id: anime.mal_id,
  anilist_id: anime.anilist_id,
});

module.exports = { buscar, getTop, getTemporada, getAnime, getPersonajes, getEmisiones, buscarPorMal, paraBD, AnilistError };
