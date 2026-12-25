// Servicio de AniList con Redis y la red simulados.
const mockRedis = new Map();
jest.mock('../src/config/redis', () => ({
  get: jest.fn(async (clave) => mockRedis.get(clave) ?? null),
  setEx: jest.fn(async (clave, _ttl, valor) => { mockRedis.set(clave, valor); }),
}));
const mockPost = jest.fn();
jest.mock('axios', () => ({ create: () => ({ post: (...args) => mockPost(...args) }) }));
const mockLimite = { pedirTurno: jest.fn(), pausar: jest.fn() };
jest.mock('../src/services/limiteAnilist', () => ({
  pedirTurno: () => mockLimite.pedirTurno(),
  pausar: (segundos) => mockLimite.pausar(segundos),
}));

const anilist = require('../src/services/anilistService');

const MEDIA = {
  id: 190327, idMal: 61469, title: { romaji: 'Steel Ball Run', english: null },
  coverImage: { large: 'https://s4.anilist.co/m.jpg', extraLarge: 'https://s4.anilist.co/l.jpg' },
  averageScore: 87, episodes: 1, startDate: { year: 2026, month: 3, day: 19 },
  description: 'Uno &amp; dos.<br><br>\n<b>Tres</b>', genres: ['Action'], format: 'ONA', status: 'FINISHED',
  season: 'WINTER', seasonYear: 2026, duration: 24, source: 'LIGHT_NOVEL', isAdult: false,
  studios: { nodes: [{ name: 'Estudio' }] }, trailer: { id: 'abc', site: 'youtube' },
  relations: { edges: [
    { relationType: 'SEQUEL', node: { id: 210482, type: 'ANIME', title: { romaji: 'Segunda' } } },
    { relationType: 'ADAPTATION', node: { id: 5, type: 'MANGA', title: { romaji: 'Manga' } } },
  ] },
};
const responder = (data) => mockPost.mockResolvedValue({ data: { data } });
const fallar = (status, headers = {}) => mockPost.mockRejectedValue(Object.assign(new Error('fallo'), { response: { status, headers } }));

describe('anilistService', () => {
  beforeEach(() => {
    mockRedis.clear();
    mockPost.mockReset();
    mockLimite.pedirTurno.mockReset().mockResolvedValue(true);
    mockLimite.pausar.mockReset();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('convierte la ficha al formato propio', async () => {
    responder({ Media: MEDIA });
    expect(await anilist.getAnime('190327')).toMatchObject({
      anilist_id: 190327, mal_id: 61469, titulo: 'Steel Ball Run', score: 8.7, episodios: 1,
      fecha_estreno: '2026-03-19', anio: 2026, sinopsis: 'Uno & dos.\n\nTres', estado: 'Finalizado', en_emision: false,
      temporada: 'Invierno 2026', fuente: 'Light novel', trailer: 'https://www.youtube.com/embed/abc',
      relacionados: [{ anilist_id: 210482, titulo: 'Segunda', relacion: 'Secuela' }],
    });
  });

  it('no inventa la fecha si AniList no sabe el día', async () => {
    responder({ Media: { ...MEDIA, startDate: { year: 2027, month: null, day: null } } });
    expect(await anilist.getAnime(1)).toMatchObject({ fecha_estreno: null, anio: 2027 });
  });

  it('la segunda vez usa la caché', async () => {
    responder({ Media: MEDIA });
    await anilist.getAnime(1);
    await anilist.getAnime(1);
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('si AniList falla, sirve la copia de respaldo; si no la hay, da 503', async () => {
    fallar(500);
    await expect(anilist.getAnime(1)).rejects.toMatchObject({ name: 'AnilistError', status: 503 });
    mockRedis.set('respaldo:anilist:anime:1', JSON.stringify({ titulo: 'Guardado' }));
    expect(await anilist.getAnime(1)).toEqual({ titulo: 'Guardado' });
  });

  it('el error explica qué ha respondido AniList, para verlo en los registros', async () => {
    const rechazar = (error) => mockPost.mockRejectedValue(Object.assign(new Error('fallo'), error));
    rechazar({ response: { status: 403, headers: {}, data: { errors: [{ message: 'You have been blocked' }] } } });
    await expect(anilist.getAnime(1)).rejects.toThrow('AniList no disponible (403: {"errors":[{"message":"You have been blocked"}]})');
    rechazar({ response: { status: 403, headers: {}, data: `<html><style>a{}</style>\n<h1>Access   denied</h1>${'x'.repeat(5000)}` } });
    const error = await anilist.getAnime(1).catch((e) => e);
    expect(error.message).toMatch(/^AniList no disponible \(403: Access denied x+\)$/);
    expect(error.message.length).toBeLessThan(400);
    rechazar({ code: 'ECONNABORTED' });
    await expect(anilist.getAnime(1)).rejects.toThrow('AniList no disponible (ECONNABORTED)');
  });

  it('un anime que no existe da 404, no una caída', async () => {
    fallar(404);
    await expect(anilist.getAnime(1)).rejects.toMatchObject({ status: 404 });
  });

  it('con un 429 respeta la pausa que pide AniList', async () => {
    fallar(429, { 'retry-after': '42' });
    await expect(anilist.getAnime(1)).rejects.toMatchObject({ status: 429 });
    expect(mockLimite.pausar).toHaveBeenCalledWith('42');
  });

  it('sin turno no llama a AniList', async () => {
    mockLimite.pedirTurno.mockResolvedValue(false);
    await expect(anilist.getAnime(1)).rejects.toMatchObject({ status: 429 });
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('calcula la temporada según el mes', async () => {
    responder({ Page: { pageInfo: { currentPage: 1, hasNextPage: false }, media: [] } });
    await anilist.getTemporada({}, new Date('2026-12-24T00:00:00Z'));
    expect(mockPost.mock.calls[0][1].variables).toMatchObject({ season: 'FALL', seasonYear: 2026 });
  });

  it('prepara los datos para la base de datos', async () => {
    responder({ Media: MEDIA });
    expect(anilist.paraBD(await anilist.getAnime(1))).toEqual({
      titulo: 'Steel Ball Run', descripcion: 'Uno & dos.\n\nTres', fecha_estreno: '2026-03-19', num_episodios: 1,
      edad_recomendada: null, imagen_portada: 'https://s4.anilist.co/l.jpg', mal_id: 61469, anilist_id: 190327,
    });
  });

  it('convierte los filtros de búsqueda en variables de AniList', async () => {
    responder({ Page: { pageInfo: { currentPage: 1, hasNextPage: false }, media: [] } });
    await anilist.buscar({ query: '', tipo: 'TV', estado: 'FINISHED', anio: 2019, puntuacion_min: 8, genero: 'Action' });
    expect(mockPost.mock.calls[0][1].variables).toMatchObject({
      format: 'TV', status: 'FINISHED', desde: 20190000, hasta: 20200000, notaMayorQue: 79, genre: 'Action', sort: ['SCORE_DESC'],
    });
  });
});
