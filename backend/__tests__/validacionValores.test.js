// Las puntuaciones y los episodios vistos deben ser números enteros.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `valores_${Date.now()}@animefav.test`;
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

describe('Validación de puntuaciones y progreso', () => {
  beforeAll(prepararDatos);
  afterAll(async () => {
    await borrarDatos();
    await db.end();
  });

  const puntuar = (valor) => conSesion(request(app).post(`/api/puntuaciones/animes/${animeId}/rate`)).send({ valor });
  const avanzar = (episodios_vistos) =>
    conSesion(request(app).patch(`/api/listas/${listaId}/animes/${animeId}/progress`)).send({ episodios_vistos });

  it.each(['abc', '7', 5.5, 0, 11, null, undefined])('rechaza con 400 la puntuación %p', async (valor) => {
    expect((await puntuar(valor)).status).toBe(400);
  });

  it.each([1, 10])('acepta la puntuación %p', async (valor) => {
    expect((await puntuar(valor)).status).toBe(201);
  });

  it.each(['abc', '3', 1.5, -1, null, undefined])('rechaza con 400 %p episodios vistos', async (valor) => {
    expect((await avanzar(valor)).status).toBe(400);
  });

  it.each([0, 12])('acepta %p episodios vistos', async (valor) => {
    expect((await avanzar(valor)).status).toBe(200);
  });
});
