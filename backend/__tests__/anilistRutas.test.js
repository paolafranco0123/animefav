// Rutas de AniList e importación de animes, con el servicio simulado y la BD de test.
const request = require('supertest');
const jwt = require('jsonwebtoken');

const mockGetAnime = jest.fn();
const mockGetEmisiones = jest.fn();
const mockBuscar = jest.fn();
jest.mock('../src/services/anilistService', () => ({
  ...jest.requireActual('../src/services/anilistService'),
  getAnime: (...args) => mockGetAnime(...args),
  getEmisiones: (...args) => mockGetEmisiones(...args),
  buscar: (...args) => mockBuscar(...args),
}));

const app = require('../src/app');
const db = require('../src/config/database');
const { AnilistError } = require('../src/services/anilistService');

const marca = `anilist_${Date.now()}`;
const email = `${marca}@animefav.test`;
const ID = 2000000001;
const MAL = 2000000002;
const ficha = (cambios) => ({
  anilist_id: ID, mal_id: MAL, titulo: marca, sinopsis: 'Texto', fecha_estreno: null, episodios: 12,
  adulto: false, imagen_grande: 'https://s4.anilist.co/l.jpg', generos: [`${marca}_genero`], ...cambios,
});
let userId;
let listaId;

const conSesion = (peticion) =>
  peticion.set('Authorization', `Bearer ${jwt.sign({ id: userId, rol: 'user' }, process.env.JWT_SECRET)}`);
const importar = (id) => conSesion(request(app).post(`/api/anilist/import/${id}`));
const borrarAnimes = () => db.execute('DELETE FROM Anime WHERE titulo = ?', [marca]);

describe('Rutas de AniList', () => {
  beforeAll(async () => {
    const insertar = async (sql, valores) => (await db.execute(sql, valores))[0].insertId;
    userId = await insertar('INSERT INTO Usuario (nombre, email, password) VALUES (?, ?, ?)', ['Prueba', email, 'x']);
    listaId = await insertar('INSERT INTO Lista (nombre, id_usuario) VALUES (?, ?)', ['Watching', userId]);
  });
  beforeEach(async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await borrarAnimes();
    mockGetAnime.mockReset().mockResolvedValue(ficha());
    mockGetEmisiones.mockReset();
    mockBuscar.mockReset().mockResolvedValue({ data: [], pagination: {} });
  });
  afterAll(async () => {
    await borrarAnimes();
    await db.execute('DELETE FROM Genero WHERE nombre = ?', [`${marca}_genero`]);
    await db.execute('DELETE FROM Usuario WHERE email = ?', [email]);
    await db.end();
  });

  it('importa una sola vez y después no necesita AniList', async () => {
    const primera = await importar(ID);
    mockGetAnime.mockRejectedValue(new AnilistError('caído', 503));
    const segunda = await importar(ID);
    expect([primera.status, segunda.status]).toEqual([200, 200]);
    expect(segunda.body.animeId).toBe(primera.body.animeId);
  });

  it('enlaza un anime antiguo por su ID de MyAnimeList en vez de duplicarlo', async () => {
    const [{ insertId }] = await db.execute('INSERT INTO Anime (titulo, mal_id) VALUES (?, ?)', [marca, MAL]);
    expect((await importar(ID)).body.animeId).toBe(insertId);
  });

  it('dos fichas con el mismo ID de MyAnimeList son dos animes', async () => {
    const primera = await importar(ID);
    mockGetAnime.mockResolvedValue(ficha({ anilist_id: ID + 5 }));
    expect((await importar(ID + 5)).body.animeId).not.toBe(primera.body.animeId);
  });

  it('dos importaciones a la vez no fallan ni duplican', async () => {
    const respuestas = await Promise.all([importar(ID), importar(ID)]);
    expect(respuestas.map((r) => r.status)).toEqual([200, 200]);
    expect(respuestas[0].body.animeId).toBe(respuestas[1].body.animeId);
  });

  it('añade a una lista por ID de AniList y lo muestra en el calendario', async () => {
    const { animeId } = (await importar(ID)).body;
    const res = await conSesion(request(app).post(`/api/listas/${listaId}/animes`)).send({ animeId });
    expect(res.status).toBe(201);
    mockGetEmisiones.mockResolvedValue([{ anilist_id: ID, titulo: marca, imagen: 'x', episodios: null, score: 8, proximo_episodio: 3, proxima_emision: '2027-01-03T14:16:00.000Z' }]);
    const calendario = await conSesion(request(app).get('/api/anilist/calendario'));
    expect(mockGetEmisiones).toHaveBeenCalledWith([ID]);
    expect(calendario.body.data).toEqual([expect.objectContaining({ anilist_id: ID, episodios_totales: 12, episodios_vistos: 0, proximo_episodio: 3 })]);
  });

  it.each([[404, 404], [429, 429], [503, 503]])('traduce el error %i de AniList', async (status, esperado) => {
    mockGetAnime.mockRejectedValue(new AnilistError('x', status));
    expect((await request(app).get(`/api/anilist/anime/${ID}`)).status).toBe(esperado);
  });

  it.each(['page=0', 'page=abc', 'limit=51', `query=${'a'.repeat(101)}`])('rechaza con 400 la búsqueda %s', async (params) => {
    expect((await request(app).get(`/api/anilist/search?${params}`)).status).toBe(400);
  });

  it('rechaza un identificador no válido', async () => {
    expect((await request(app).get('/api/anilist/anime/abc')).status).toBe(400);
  });

  it('pasa los filtros al servicio y rechaza los no válidos', async () => {
    await request(app).get('/api/anilist/search?tipo=MOVIE&anio=2020&puntuacion_min=7&genero=Drama');
    expect(mockBuscar).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'MOVIE', anio: 2020, puntuacion_min: 7, genero: 'Drama' }));
    expect((await request(app).get('/api/anilist/search?tipo=nada')).status).toBe(400);
  });

  it('mis puntuaciones incluyen el ID de AniList para enlazar al detalle', async () => {
    const { animeId } = (await importar(ID)).body;
    await db.execute('INSERT INTO Puntuacion (id_usuario, id_anime, valor) VALUES (?, ?, ?)', [userId, animeId, 9]);
    const res = await conSesion(request(app).get('/api/puntuaciones/my-ratings'));
    expect(res.body).toEqual([expect.objectContaining({ id_anime: animeId, anilist_id: ID })]);
  });
});
