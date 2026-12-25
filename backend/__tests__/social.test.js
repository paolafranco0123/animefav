// Parte social: qué puede ver y hacer un usuario con las listas y el perfil de otro.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const marca = Date.now().toString(36);
const ana = { username: `ana_${marca}`, email: `ana_${marca}@animefav.test` };
const eva = { username: `eva_${marca}`, email: `eva_${marca}@animefav.test` };
const insertar = async (sql, valores) => (await db.execute(sql, valores))[0].insertId;

const api = (metodo, ruta, quien) => {
  const peticion = request(app)[metodo](`/api${ruta}`);
  return quien ? peticion.set('Authorization', `Bearer ${jwt.sign({ id: quien.id, rol: 'user' }, process.env.JWT_SECRET)}`) : peticion;
};

let animeId;
beforeAll(async () => {
  for (const usuario of [ana, eva]) {
    usuario.id = await insertar(
      'INSERT INTO Usuario (nombre, username, email, password, email_verificado, fecha_nacimiento) VALUES (?, ?, ?, ?, 1, ?)',
      [`Nombre ${usuario.username}`, usuario.username, usuario.email, 'x', '2000-01-31']
    );
  }
  animeId = await insertar('INSERT INTO Anime (titulo) VALUES (?)', [marca]);
  // Sin indicar nada, como las que ya existían: debe ser privada.
  ana.privada = await insertar('INSERT INTO Lista (nombre, id_usuario) VALUES (?, ?)', ['Secreta', ana.id]);
  ana.publica = await insertar('INSERT INTO Lista (nombre, id_usuario) VALUES (?, ?)', ['Abierta', ana.id]);
  for (const lista of [ana.privada, ana.publica]) {
    await db.execute('INSERT INTO Lista_Anime (id_lista, id_anime, episodios_vistos) VALUES (?, ?, 3)', [lista, animeId]);
  }
  await api('patch', `/listas/${ana.publica}/privacidad`, ana).send({ publica: true }).expect(200);
});
afterAll(async () => {
  await db.execute('DELETE FROM Usuario WHERE id_usuario IN (?, ?)', [ana.id, eva.id]);
  await db.execute('DELETE FROM Anime WHERE id_anime = ?', [animeId]);
  await db.end();
});

const esPublica = async (id) => Boolean((await db.execute('SELECT publica FROM Lista WHERE id_lista = ?', [id]))[0][0].publica);

describe('Privacidad de las listas', () => {
  it('una lista es privada mientras su dueño no diga lo contrario', async () => {
    const { listaId } = (await api('post', '/listas', eva).send({ nombre: 'Nueva', publica: true })).body;
    expect(await esPublica(listaId)).toBe(false);
    const { body } = await api('get', '/listas', ana);
    expect(body.map(({ nombre, publica }) => [nombre, Boolean(publica)]).sort()).toEqual([['Abierta', true], ['Secreta', false]]);
  });

  it('el dueño puede hacerla pública y volver a cerrarla', async () => {
    for (const publica of [true, false]) {
      expect((await api('patch', `/listas/${ana.privada}/privacidad`, ana).send({ publica })).body).toEqual({ publica });
      expect(await esPublica(ana.privada)).toBe(publica);
    }
  });

  it('nadie más puede cambiar su privacidad', async () => {
    expect((await api('patch', `/listas/${ana.privada}/privacidad`, eva).send({ publica: true })).status).toBe(404);
    expect((await api('patch', `/listas/${ana.privada}/privacidad`).send({ publica: true })).status).toBe(401);
    expect(await esPublica(ana.privada)).toBe(false);
  });

  it.each([undefined, null, 1, 'true'])('rechaza la privacidad %p', async (publica) => {
    expect((await api('patch', `/listas/${ana.privada}/privacidad`, ana).send({ publica })).status).toBe(400);
  });

  // Que una lista sea pública solo permite verla desde el perfil, nunca gestionarla.
  it.each([['privada'], ['publica']])('otro usuario no puede usar una lista %s por su ID', async (cual) => {
    const lista = `/listas/${ana[cual]}`;
    const respuestas = [
      await api('get', lista, eva),
      await api('get', `${lista}/animes`, eva),
      await api('put', lista, eva).send({ nombre: 'Robada' }),
      await api('post', `${lista}/animes`, eva).send({ animeId }),
      await api('patch', `${lista}/animes/${animeId}/progress`, eva).send({ episodios_vistos: 9 }),
      await api('delete', `${lista}/animes/${animeId}`, eva),
      await api('delete', lista, eva),
    ];
    expect(respuestas.map((r) => r.status)).toEqual(respuestas.map(() => 404));
    const [filas] = await db.execute('SELECT episodios_vistos FROM Lista_Anime WHERE id_lista = ?', [ana[cual]]);
    expect(filas).toEqual([{ episodios_vistos: 3 }]);
  });
});
