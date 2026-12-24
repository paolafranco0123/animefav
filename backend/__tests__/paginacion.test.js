// Límites de los listados públicos.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `paginacion_${Date.now()}@animefav.test`;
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

describe('Paginación', () => {
  beforeAll(async () => {
    await prepararDatos();
    await db.execute('INSERT INTO Puntuacion (id_usuario, id_anime, valor) VALUES (?, ?, 9)', [userId, animeId]);
  });
  afterAll(async () => {
    await borrarDatos();
    await db.end();
  });

  it('lista las puntuaciones de un anime', async () => {
    const res = await request(app).get(`/api/puntuaciones/animes/${animeId}/ratings?limit=5&offset=0`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ valor: 9, usuario_nombre: 'Prueba' });
  });

  it.each(['limit=101', 'limit=0', 'limit=-1', 'limit=abc', 'offset=-1', 'offset=1.5', 'limit=1&limit=2'])(
    'los listados rechazan con 400 ?%s',
    async (consulta) => {
      const rutas = ['/api/animes', `/api/puntuaciones/animes/${animeId}/ratings`, `/api/resenias/anime/${animeId}`];
      const estados = [];
      for (const ruta of rutas) estados.push((await request(app).get(`${ruta}?${consulta}`)).status);
      expect(estados).toEqual([400, 400, 400]);
    }
  );

  it('las reseñas devuelven el límite y el desplazamiento como números', async () => {
    const res = await request(app).get(`/api/resenias/anime/${animeId}?limit=3&offset=1`);
    expect(res.body).toMatchObject({ limit: 3, offset: 1 });
  });

  it('la búsqueda devuelve como mucho 50 animes', async () => {
    const titulo = `${email} `;
    for (let i = 0; i < 51; i++) await db.execute('INSERT INTO Anime (titulo) VALUES (?)', [titulo + i]);
    const res = await request(app).get('/api/animes/search').query({ query: titulo });
    await db.execute('DELETE FROM Anime WHERE titulo LIKE ?', [`${titulo}%`]);
    expect(res.body).toHaveLength(50);
  });

  it.each(['', 'query=', 'query=a&query=b', `query=${'a'.repeat(101)}`])('la búsqueda rechaza con 400 ?%s', async (consulta) => {
    expect((await request(app).get(`/api/animes/search?${consulta}`)).status).toBe(400);
  });
});
