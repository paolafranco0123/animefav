// Anime y personaje favoritos: solo los cambia su dueño y se ven en su perfil público.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const marca = Date.now().toString(36);
const ana = { username: `fa_${marca}` };
const eva = { username: `fe_${marca}` };
const FARO = { anilistId: 2100000001, nombre: 'Guardianes del Faro', imagen: 'https://s4.anilist.co/faro.jpg' };
const LUZ = { anilistId: 2100000001, nombre: 'Luz', imagen: null };
const guardado = ({ anilistId, nombre, imagen }) => ({ anilist_id: anilistId, nombre, imagen });
const VACIO = { anime: null, personaje: null };

const api = (metodo, ruta, quien) => {
  const peticion = request(app)[metodo](`/api${ruta}`);
  return quien ? peticion.set('Authorization', `Bearer ${jwt.sign({ id: quien.id, rol: 'user' }, process.env.JWT_SECRET)}`) : peticion;
};
const elegir = (tipo, datos, quien = ana) => api('put', `/users/favoritos/${tipo}`, quien).send(datos);
const publicos = async (quien, visitante) => (await api('get', `/perfiles/${quien.username}`, visitante)).body.favoritos;

beforeAll(async () => {
  for (const usuario of [ana, eva]) {
    const [{ insertId }] = await db.execute(
      'INSERT INTO Usuario (nombre, username, email, password, email_verificado) VALUES (?, ?, ?, ?, 1)',
      ['Prueba', usuario.username, `${usuario.username}@animefav.test`, 'x']
    );
    usuario.id = insertId;
  }
});
afterEach(() => db.execute('DELETE FROM Favorito WHERE id_usuario IN (?, ?)', [ana.id, eva.id]));
afterAll(async () => {
  await db.execute('DELETE FROM Usuario WHERE id_usuario IN (?, ?)', [ana.id, eva.id]);
  await db.end();
});

describe('Elegir favoritos', () => {
  it('empiezan vacíos, se eligen por separado y se ven en el perfil público, con y sin sesión', async () => {
    expect((await api('get', '/users/favoritos', ana)).body).toEqual(VACIO);
    expect((await elegir('anime', FARO)).body).toEqual({ anime: guardado(FARO), personaje: null });
    const ambos = { anime: guardado(FARO), personaje: guardado(LUZ) };
    expect((await elegir('personaje', LUZ)).body).toEqual(ambos);
    for (const visitante of [eva, undefined]) expect(await publicos(ana, visitante)).toEqual(ambos);
  });

  it('elegir otro sustituye al anterior', async () => {
    await elegir('anime', FARO);
    const otro = { ...FARO, anilistId: 2100000002, nombre: 'Cocina Galáctica' };
    expect((await elegir('anime', otro)).body.anime).toEqual(guardado(otro));
    const [filas] = await db.execute('SELECT 1 FROM Favorito WHERE id_usuario = ?', [ana.id]);
    expect(filas).toHaveLength(1);
  });

  it('se puede quitar uno sin tocar el otro, y quitarlo dos veces no es un error', async () => {
    await elegir('anime', FARO);
    await elegir('personaje', LUZ);
    for (let i = 0; i < 2; i++) {
      const res = await api('delete', '/users/favoritos/anime', ana);
      expect([res.status, res.body]).toEqual([200, { anime: null, personaje: guardado(LUZ) }]);
    }
  });
});

describe('Permisos', () => {
  it('sin sesión no se puede ver, elegir ni quitar', async () => {
    await elegir('anime', FARO);
    expect((await api('get', '/users/favoritos')).status).toBe(401);
    expect((await api('put', '/users/favoritos/anime').send(FARO)).status).toBe(401);
    expect((await api('delete', '/users/favoritos/anime')).status).toBe(401);
    expect(await publicos(ana)).toEqual({ anime: guardado(FARO), personaje: null });
  });

  it('nadie puede cambiar los favoritos de otra persona, ni indicando quién es', async () => {
    await elegir('anime', FARO);
    const intruso = { ...FARO, nombre: 'Intruso', id_usuario: ana.id, userId: ana.id, username: ana.username };
    await elegir('anime', intruso, eva);
    await api('put', `/users/favoritos/anime?id_usuario=${ana.id}`, eva).send(intruso);
    expect((await api('put', `/perfiles/${ana.username}/favoritos/anime`, eva).send(intruso)).status).toBe(404);
    expect((await api('delete', `/perfiles/${ana.username}/favoritos/anime`, eva)).status).toBe(404);
    await api('delete', '/users/favoritos/anime', eva).send({ id_usuario: ana.id });

    expect(await publicos(ana)).toEqual({ anime: guardado(FARO), personaje: null });
    expect(await publicos(eva)).toEqual(VACIO);
  });

  it('con la cuenta borrada responde 404', async () => {
    expect((await elegir('anime', FARO, { id: 2147483647 })).status).toBe(404);
  });
});

describe('Validación', () => {
  it.each([
    ['tipo desconocido', 'manga', {}],
    ['ID que no es un número', 'anime', { anilistId: '21' }],
    ['ID con decimales', 'anime', { anilistId: 1.5 }],
    ['ID cero', 'personaje', { anilistId: 0 }],
    ['ID demasiado grande', 'personaje', { anilistId: 2147483648 }],
    ['sin nombre', 'anime', { nombre: ' ' }],
    ['nombre demasiado largo', 'anime', { nombre: 'a'.repeat(256) }],
    ['imagen de otro dominio', 'anime', { imagen: 'https://malo.test/a.jpg' }],
    ['imagen de un dominio que imita a AniList', 'personaje', { imagen: 'https://s4.anilist.co.malo.test/a.jpg' }],
    ['imagen con AniList como usuario', 'personaje', { imagen: 'https://s4.anilist.co@malo.test/a.jpg' }],
    ['imagen sin cifrar', 'personaje', { imagen: 'http://s4.anilist.co/a.jpg' }],
    ['imagen con javascript:', 'anime', { imagen: 'javascript:alert(1)' }],
  ])('rechaza con 400: %s', async (_caso, tipo, cambios) => {
    const res = await elegir(tipo, { ...FARO, ...cambios });
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
    expect(await publicos(ana)).toEqual(VACIO);
  });
});
