// El avatar solo puede apuntar a los servicios de imágenes que usa la web.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `avatar_${Date.now()}@animefav.test`;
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

describe('PUT /api/users/avatar', () => {
  beforeAll(prepararDatos);
  afterAll(async () => {
    await borrarDatos();
    await db.end();
  });

  const cambiar = (avatar) => conSesion(request(app).put('/api/users/avatar')).send({ avatar });
  const nube = process.env.CLOUDINARY_CLOUD_NAME;

  it.each([
    'https://cdn.myanimelist.net/images/characters/9/131317.jpg',
    'https://s4.anilist.co/file/anilistcdn/character/large/b17-phjcWCkRuIhu.png',
    `https://res.cloudinary.com/${nube}/image/upload/v1/animefav/avatars/x.png`,
  ])('acepta %s', async (avatar) => {
    expect((await cambiar(avatar)).status).toBe(200);
  });

  it.each([
    'https://rastreo.test/pixel.gif',
    'http://cdn.myanimelist.net/a.jpg',
    'https://cdn.myanimelist.net.malo.test/a.jpg',
    'https://cdn.myanimelist.net@malo.test/a.jpg',
    'https://s4.anilist.co.malo.test/a.jpg',
    'https://res.cloudinary.com/otra-cuenta/image/upload/a.png',
    'javascript:alert(1)',
    'texto',
    `https://cdn.myanimelist.net/${'a'.repeat(500)}`,
    123,
    undefined,
  ])('rechaza con 400 %p', async (avatar) => {
    expect((await cambiar(avatar)).status).toBe(400);
  });
});
