// El navegador pide las fichas a AniList y el backend solo guarda lo mínimo: aquí se
// comprueba que no acepta datos falsos ni deja cambiar lo ya guardado.
jest.mock('../src/middleware/rateLimit', () => {
  const pasar = (req, res, next) => next();
  return { apiLimiter: pasar, loginLimiter: pasar, registerLimiter: pasar, guardarAnimeLimiter: pasar, buscarUsuariosLimiter: pasar, seguirLimiter: pasar, crearHiloLimiter: pasar, mensajeForoLimiter: pasar, reportarLimiter: pasar };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const marca = `guardar_${Date.now()}`;
const email = `${marca}@animefav.test`;
const ID = 2000000001;
const PORTADA = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/bx1.jpg';
const datos = { anilistId: ID, titulo: marca, imagen: PORTADA };
let userId;

const conSesion = (peticion) =>
  peticion.set('Authorization', `Bearer ${jwt.sign({ id: userId, rol: 'user' }, process.env.JWT_SECRET)}`);
const guardar = (cambios) => conSesion(request(app).post('/api/animes/anilist')).send({ ...datos, ...cambios });
const filas = async () => (await db.execute('SELECT * FROM Anime WHERE anilist_id = ?', [ID]))[0];
const borrar = () => db.execute('DELETE FROM Anime WHERE anilist_id = ?', [ID]);

describe('Guardar un anime de AniList', () => {
  beforeAll(async () => {
    const [res] = await db.execute('INSERT INTO Usuario (nombre, email, password) VALUES (?, ?, ?)', ['Prueba', email, 'x']);
    userId = res.insertId;
  });
  beforeEach(borrar);
  afterAll(async () => {
    await borrar();
    await db.execute('DELETE FROM Usuario WHERE email = ?', [email]);
    await db.end();
  });

  it('guarda solo el ID, el título y la portada', async () => {
    const res = await guardar({ descripcion: 'No se guarda', num_episodios: 99, mal_id: 5 });
    expect(res.status).toBe(201);
    expect(await filas()).toEqual([{
      id_anime: res.body.animeId, anilist_id: ID, titulo: marca, imagen_portada: PORTADA,
      descripcion: null, fecha_estreno: null, num_episodios: 0, edad_recomendada: null, mal_id: null, provisional: 0,
    }]);
  });

  it('no sobrescribe un anime ya guardado', async () => {
    const { animeId } = (await guardar()).body;
    const res = await guardar({ titulo: 'Título falso', imagen: 'https://s4.anilist.co/otra.jpg' });
    expect(res.status).toBe(200);
    expect(res.body.animeId).toBe(animeId);
    expect(await filas()).toEqual([expect.objectContaining({ titulo: marca, imagen_portada: PORTADA })]);
  });

  it('dos peticiones a la vez no fallan ni duplican', async () => {
    const respuestas = await Promise.all([guardar(), guardar()]);
    expect(respuestas.map((r) => r.status).sort()).toEqual([200, 201]);
    expect(respuestas[0].body.animeId).toBe(respuestas[1].body.animeId);
  });

  it('sin sesión no guarda nada', async () => {
    expect((await request(app).post('/api/animes/anilist').send(datos)).status).toBe(401);
    expect(await filas()).toEqual([]);
  });

  it.each([undefined, null, 'abc', '15', 1.5, 0, -1, 2147483648, [ID]])('rechaza el identificador %p', async (anilistId) => {
    expect((await guardar({ anilistId })).status).toBe(400);
  });

  it.each([undefined, 5, '   ', 'a'.repeat(256)])('rechaza el título %p', async (titulo) => {
    expect((await guardar({ titulo })).status).toBe(400);
  });

  it.each([
    'https://malo.test/a.jpg',
    'http://s4.anilist.co/a.jpg',
    'https://s4.anilist.co.malo.test/a.jpg',
    'https://malo-anilist.co/a.jpg',
    'https://usuario@s4.anilist.co/a.jpg',
    'https://s4.anilist.co:8443/a.jpg',
    'https://malo.test/https://s4.anilist.co/a.jpg',
    'javascript:alert(1)',
    `https://s4.anilist.co/${'a'.repeat(500)}`,
    '',
    7,
  ])('rechaza la portada %p', async (imagen) => {
    expect((await guardar({ imagen })).status).toBe(400);
    expect(await filas()).toEqual([]);
  });

  it('admite un anime sin portada', async () => {
    expect((await guardar({ imagen: null })).status).toBe(201);
  });

  it('mis puntuaciones y los animes vistos incluyen el ID de AniList', async () => {
    const { animeId } = (await guardar()).body;
    const [lista] = await db.execute('INSERT INTO Lista (nombre, id_usuario) VALUES (?, ?)', ['Watching', userId]);
    await conSesion(request(app).post(`/api/listas/${lista.insertId}/animes`)).send({ animeId });
    await conSesion(request(app).post(`/api/puntuaciones/animes/${animeId}/rate`)).send({ valor: 9 });
    const puntuaciones = await conSesion(request(app).get('/api/puntuaciones/my-ratings'));
    expect(puntuaciones.body).toEqual([expect.objectContaining({ id_anime: animeId, anilist_id: ID })]);

    const vistos = async () => (await conSesion(request(app).get('/api/stats'))).body.animes_vistos;
    expect(await vistos()).toEqual([]);
    await conSesion(request(app).patch(`/api/listas/${lista.insertId}/animes/${animeId}/progress`)).send({ episodios_vistos: 1 });
    expect(await vistos()).toEqual([ID]);
  });

  it('dice si un anime ya está guardado, sin guardarlo', async () => {
    const consultar = () => request(app).get(`/api/animes/anilist/${ID}`);
    expect((await consultar()).body).toEqual({ animeId: null });
    expect(await filas()).toEqual([]);
    const { animeId } = (await guardar()).body;
    expect((await consultar()).body).toEqual({ animeId });
    expect((await request(app).get('/api/animes/anilist/abc')).status).toBe(400);
  });
});
