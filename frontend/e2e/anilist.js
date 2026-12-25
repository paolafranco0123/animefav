// AniList simulado: responde en el navegador, en el formato de su API, con animes inventados.
// Los ID están fuera del rango real para no confundirse con animes de verdad.
const anime = (id, titulo, cambios = {}) => ({
  id,
  title: { romaji: titulo, english: null },
  coverImage: { large: `https://s4.anilist.co/e2e/${id}.jpg`, extraLarge: `https://s4.anilist.co/e2e/${id}-xl.jpg` },
  averageScore: 84,
  episodes: 12,
  startDate: { year: 2024, month: 4, day: 7 },
  description: `Sinopsis de ${titulo}.`,
  genres: ['Action', 'Drama'],
  format: 'TV',
  status: 'FINISHED',
  season: 'SPRING',
  seasonYear: 2024,
  duration: 24,
  source: 'MANGA',
  isAdult: false,
  studios: { nodes: [{ name: 'Estudio E2E' }] },
  trailer: null,
  relations: { edges: [] },
  nextAiringEpisode: null,
  characters: { nodes: [{ id: 1, name: { full: `Protagonista de ${titulo}` }, image: { large: `https://s4.anilist.co/e2e/p${id}.jpg` } }] },
  ...cambios,
});

const ANIMES = [
  anime(2100000001, 'E2E Guardianes del Faro'),
  anime(2100000002, 'E2E Cocina Galáctica', { genres: ['Comedy'], averageScore: 71 }),
  anime(2100000003, 'E2E Tren de Medianoche', { format: 'MOVIE', episodes: 1 }),
  anime(2100000004, 'E2E Radio Nocturna', {
    genres: ['Drama'], status: 'RELEASING', episodes: null,
    nextAiringEpisode: { airingAt: Date.UTC(2027, 0, 3, 14, 16) / 1000, episode: 3 }, // domingo, 15:16 en España
  }),
];

export const ANILIST = 'https://graphql.anilist.co/';
const CABECERAS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Expose-Headers': 'X-RateLimit-Reset' };

const responder = ({ query, variables = {} }) => {
  if (query.includes('Media(id: $id')) {
    const Media = ANIMES.find(({ id }) => id === variables.id) ?? null;
    return Media ? { json: { data: { Media } } } : { status: 404, json: { errors: [{ message: 'Not Found.' }], data: { Media } } };
  }
  if (query.includes('characters(search')) {
    const characters = ANIMES
      .map((a) => ({ ...a.characters.nodes[0], id: a.id, media: { nodes: [{ title: a.title }] } }))
      .filter(({ name }) => name.full.toLowerCase().includes(variables.search.toLowerCase()));
    return { json: { data: { Page: { characters } } } };
  }
  if (query.includes('Page(')) {
    const texto = variables.search?.toLowerCase();
    const media = ANIMES.filter((a) =>
      (!texto || a.title.romaji.toLowerCase().includes(texto)) &&
      (!variables.format || a.format === variables.format) &&
      (!variables.ids || variables.ids.includes(a.id)) &&
      (!query.includes('status: RELEASING') || a.status === 'RELEASING'));
    return { json: { data: { Page: { media } } } };
  }
  return { status: 400, json: { errors: [{ message: 'Consulta sin simular' }] } };
};

export const simularAnilist = (contexto) =>
  contexto.route(ANILIST, (ruta) => ruta.fulfill({ headers: CABECERAS, ...responder(ruta.request().postDataJSON()) }));

// Hace que falle solo en esa página. Devuelve las peticiones recibidas.
export const averiarAnilist = async (page, { status = 403, headers = {} } = {}) => {
  const peticiones = [];
  await page.route(ANILIST, (ruta) => {
    peticiones.push(ruta.request().postDataJSON());
    return ruta.fulfill({ status, headers: { ...CABECERAS, ...headers }, contentType: 'text/html', body: '<h1>Sorry, you have been blocked</h1>' });
  });
  return peticiones;
};
export const repararAnilist = (page) => page.unroute(ANILIST);
