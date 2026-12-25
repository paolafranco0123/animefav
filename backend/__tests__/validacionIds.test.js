// Identificadores de las rutas, reseñas y elementos que no existen.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `ids_${Date.now()}@animefav.test`;
let userId;
let animeId;
let listaId;

const conSesion = (peticion) =>
  peticion.set('Authorization', `Bearer ${jwt.sign({ id: userId, rol: 'admin' }, process.env.JWT_SECRET)}`);

const prepararDatos = async () => {
  const insertar = async (sql, valores) => (await db.execute(sql, valores))[0].insertId;
  userId = await insertar('INSERT INTO Usuario (nombre, email, password, rol) VALUES (?, ?, ?, ?)', ['Prueba', email, 'x', 'admin']);
  animeId = await insertar('INSERT INTO Anime (titulo, descripcion, num_episodios) VALUES (?, ?, ?)', [email, 'Original', 12]);
  listaId = await insertar('INSERT INTO Lista (nombre, id_usuario) VALUES (?, ?)', ['Prueba', userId]);
  await insertar('INSERT INTO Lista_Anime (id_lista, id_anime) VALUES (?, ?)', [listaId, animeId]);
};

const borrarDatos = async () => {
  await db.execute('DELETE FROM Usuario WHERE email = ?', [email]);
  await db.execute('DELETE FROM Anime WHERE titulo = ?', [email]);
};

const INEXISTENTE = 2147483647;

describe('Identificadores y reseñas', () => {
  beforeAll(prepararDatos);
  afterAll(async () => {
    await borrarDatos();
    await db.end();
  });

  it.each(['abc', '1abc', '0', '-1', '1.5', '99999999999', '..%2Ftop'])('rechaza con 400 el identificador %s', async (id) => {
    const rutas = [
      ['get', `/api/animes/${id}`],
      ['get', `/api/animes/mal/${id}`],
      ['get', `/api/listas/${id}`],
      ['delete', `/api/listas/${listaId}/animes/${id}`],
      ['get', `/api/puntuaciones/animes/${id}/average`],
      ['get', `/api/resenias/${id}`],
      ['get', `/api/resenias/anime/${id}`],
      ['get', `/api/animes/anilist/${id}`],
      ['delete', `/api/admin/resenias/${id}`],
    ];
    const estados = [];
    for (const [metodo, ruta] of rutas) estados.push((await conSesion(request(app)[metodo](ruta))).status);
    expect(estados).toEqual(rutas.map(() => 400));
  });

  const resenar = (texto) => conSesion(request(app).post(`/api/resenias/anime/${animeId}`)).send({ texto });

  it.each([
    ['corta', 'corta'],
    ['de más de 5000 caracteres', 'a'.repeat(5001)],
    ['que no es texto', 1234567890123],
  ])('rechaza con 400 una reseña %s', async (_caso, texto) => {
    expect((await resenar(texto)).status).toBe(400);
  });

  it('acepta una reseña correcta', async () => {
    expect((await resenar('Me ha gustado mucho')).status).toBe(201);
  });

  it('dar like a una reseña inexistente devuelve 404', async () => {
    expect((await conSesion(request(app).post(`/api/resenias/${INEXISTENTE}/like`))).status).toBe(404);
  });

  const anadir = (datos) => conSesion(request(app).post(`/api/listas/${listaId}/animes`)).send(datos);

  it('añadir a una lista un anime inexistente devuelve 404', async () => {
    expect((await anadir({ animeId: INEXISTENTE })).status).toBe(404);
  });

  it.each([[{}], [{ animeId: 'abc' }], [{ anilistId: 5 }], [{ animeId: 1, episodios: -1 }]])('rechaza con 400 añadir %j', async (datos) => {
    expect((await anadir(datos)).status).toBe(400);
  });
});
