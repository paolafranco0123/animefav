// Todas las llamadas a AniList. Las hace el navegador de cada visitante: AniList bloquea
// los servidores de Render, y así el límite por minuto es de cada uno y no de toda la web.
const DIRECCION = 'https://graphql.anilist.co';

const MINUTO = 60 * 1000;
const HORA = 60 * MINUTO;
const DURACION = { BUSQUEDA: 15 * MINUTO, TOP: HORA, TEMPORADA: 30 * MINUTO, DETALLE: 6 * HORA, PERSONAJES: 24 * HORA };
// Una copia caducada se guarda para usarla solo si AniList no responde.
const RESPALDO = 7 * 24 * HORA;
const PREFIJO = 'anilist:';

const MENSAJES = {
  'no-disponible': 'AniList no responde ahora mismo. Inténtalo en unos minutos.',
  limite: 'Has hecho muchas consultas seguidas a AniList. Espera un minuto y vuelve a intentarlo.',
  'no-encontrado': 'Este anime no existe en AniList.',
};

export class AnilistError extends Error {
  constructor(tipo) {
    super(MENSAJES[tipo]);
    this.name = 'AnilistError';
    this.tipo = tipo;
    // Repetir enseguida solo ayuda si ha sido un fallo pasajero.
    this.reintentar = tipo === 'no-disponible';
  }
}

// Tras un 429 no se vuelve a llamar hasta que lo permita AniList.
let pausaHasta = 0;
const pausar = (respuesta) => {
  const permitido = Number(respuesta.headers.get('X-RateLimit-Reset')) * 1000;
  const maximo = Date.now() + MINUTO;
  pausaHasta = permitido > Date.now() ? Math.min(permitido, maximo) : maximo;
};

async function consultar(query, variables) {
  if (Date.now() < pausaHasta) throw new AnilistError('limite');
  let respuesta;
  let cuerpo;
  try {
    respuesta = await fetch(DIRECCION, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      // JSON descarta las variables undefined, así AniList ignora esos filtros.
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(8000),
    });
    if (respuesta.ok) cuerpo = await respuesta.json();
  } catch {
    // Sin conexión, sin respuesta a tiempo o con una respuesta que no es JSON.
    throw new AnilistError('no-disponible');
  }
  if (respuesta.status === 404) throw new AnilistError('no-encontrado');
  if (respuesta.status === 429) {
    pausar(respuesta);
    throw new AnilistError('limite');
  }
  if (!cuerpo?.data) throw new AnilistError('no-disponible');
  return cuerpo.data;
}

function leer(clave) {
  try {
    return JSON.parse(localStorage.getItem(PREFIJO + clave));
  } catch {
    return null;
  }
}

function guardar(clave, datos) {
  const valor = JSON.stringify({ fecha: Date.now(), datos });
  try {
    localStorage.setItem(PREFIJO + clave, valor);
  } catch {
    // Sin espacio: se vacía nuestra caché, sin tocar la sesión, y se prueba otra vez.
    try {
      Object.keys(localStorage).filter((k) => k.startsWith(PREFIJO)).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem(PREFIJO + clave, valor);
    } catch {
      // Sin almacenamiento la web funciona igual, solo que sin caché.
    }
  }
}

const vigente = (copia, duracion) => Boolean(copia) && Date.now() - copia.fecha < duracion;

// Copia reciente -> AniList -> copia caducada -> error.
async function conCache(clave, duracion, obtener) {
  const copia = leer(clave);
  if (vigente(copia, duracion)) return copia.datos;
  try {
    const datos = await obtener();
    guardar(clave, datos);
    return datos;
  } catch (error) {
    if (error.tipo !== 'no-encontrado' && vigente(copia, RESPALDO)) return copia.datos;
    throw error;
  }
}

const CAMPOS_RESUMEN = `
  id title { romaji english } coverImage { large extraLarge }
  averageScore episodes startDate { year month day }`;

const PAGINA = `
  query ($page: Int, $perPage: Int, $search: String, $season: MediaSeason, $seasonYear: Int, $sort: [MediaSort],
         $format: MediaFormat, $status: MediaStatus, $desde: FuzzyDateInt, $hasta: FuzzyDateInt, $notaMayorQue: Int, $genre: String) {
    Page(page: $page, perPage: $perPage) {
      media(type: ANIME, isAdult: false, search: $search, season: $season, seasonYear: $seasonYear, sort: $sort,
            format: $format, status: $status, startDate_greater: $desde, startDate_lesser: $hasta, averageScore_greater: $notaMayorQue, genre: $genre) { ${CAMPOS_RESUMEN} }
    }
  }`;

const PERSONAJES = `
  query ($id: Int) {
    Media(id: $id, type: ANIME) {
      characters(sort: [ROLE, RELEVANCE], perPage: 25) { nodes { id name { full } image { large } } }
    }
  }`;

// Solo si se conoce el día exacto.
const aFecha = ({ year, month, day } = {}) =>
  year && month && day ? `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` : null;

const aResumen = (media) => ({
  anilist_id: media.id,
  titulo: media.title.romaji || media.title.english || 'Sin título',
  titulo_ingles: media.title.english,
  imagen: media.coverImage?.large || '',
  imagen_grande: media.coverImage?.extraLarge || media.coverImage?.large || '',
  score: media.averageScore ? media.averageScore / 10 : null,
  episodios: media.episodes,
  fecha_estreno: aFecha(media.startDate ?? {}),
});

const pedirPagina = (nombre, duracion, variables) =>
  conCache(`${nombre}:${JSON.stringify(variables)}`, duracion, async () =>
    (await consultar(PAGINA, { page: 1, perPage: 25, ...variables })).Page.media.map(aResumen));

export const buscar = (texto, { tipo, estado, anio, puntuacionMin, genero } = {}) => {
  const search = texto.trim() || undefined;
  const primerDia = Number(anio) * 10000; // Fechas como AAAAMMDD
  return pedirPagina('buscar', DURACION.BUSQUEDA, {
    search,
    format: tipo || undefined,
    status: estado || undefined,
    desde: anio ? primerDia : undefined,
    hasta: anio ? primerDia + 10000 : undefined,
    // AniList puntúa sobre 100 y el filtro es «mayor que».
    notaMayorQue: puntuacionMin ? Number(puntuacionMin) * 10 - 1 : undefined,
    genre: genero || undefined,
    sort: search ? ['SEARCH_MATCH'] : ['SCORE_DESC'],
  });
};

export const getTop = () => pedirPagina('top', DURACION.TOP, { sort: ['SCORE_DESC'] });

export const getTemporada = (fecha = new Date()) =>
  pedirPagina('temporada', DURACION.TEMPORADA, {
    season: ['WINTER', 'SPRING', 'SUMMER', 'FALL'][Math.floor(fecha.getUTCMonth() / 3)],
    seasonYear: fecha.getUTCFullYear(),
    sort: ['POPULARITY_DESC'],
  });

export const getPersonajes = (id) =>
  conCache(`personajes:${id}`, DURACION.PERSONAJES, async () =>
    (await consultar(PERSONAJES, { id })).Media.characters.nodes
      .filter(({ image }) => image?.large && !image.large.endsWith('/default.jpg'))
      .map(({ id: personajeId, name, image }) => ({ id: personajeId, nombre: name.full, imagen: image.large })));
