// Validación de listas y del catálogo de animes.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `listas_${Date.now()}@animefav.test`;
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

describe('Validación de listas y animes', () => {
  beforeAll(prepararDatos);
  afterAll(async () => {
    await borrarDatos();
    await db.end();
  });

  const crearLista = (datos) => conSesion(request(app).post('/api/listas')).send(datos);
  const editarAnime = (datos) => conSesion(request(app).put(`/api/animes/${animeId}`)).send(datos);
  const leerAnime = async () => (await db.execute('SELECT * FROM Anime WHERE id_anime = ?', [animeId]))[0][0];

  it('crea una lista sin color usando el gris por defecto', async () => {
    const res = await crearLista({ nombre: '  Favoritos  ' });
    expect(res.status).toBe(201);
    const [filas] = await db.execute('SELECT nombre, color FROM Lista WHERE id_lista = ?', [res.body.listaId]);
    expect(filas).toEqual([{ nombre: 'Favoritos', color: 'gray' }]);
  });

  it.each([
    ['sin nombre', {}],
    ['nombre en blanco', { nombre: '   ' }],
    ['nombre de más de 100 caracteres', { nombre: 'a'.repeat(101) }],
    ['nombre que no es texto', { nombre: 5 }],
    ['color desconocido', { nombre: 'Otra', color: 'url(x)' }],
  ])('rechaza con 400 una lista: %s', async (_caso, datos) => {
    expect((await crearLista(datos)).status).toBe(400);
  });

  it('cambia el color de una lista, lo conserva si no se envía y rechaza uno desconocido', async () => {
    const { listaId: id } = (await crearLista({ nombre: 'Con color', color: 'blue' })).body;
    const editar = (datos) => conSesion(request(app).put(`/api/listas/${id}`)).send(datos);
    const leer = async () => (await db.execute('SELECT nombre, color FROM Lista WHERE id_lista = ?', [id]))[0][0];
    expect((await editar({ nombre: 'Con color', color: 'cyan' })).status).toBe(200);
    expect((await editar({ nombre: 'Otro nombre' })).status).toBe(200);
    expect((await editar({ nombre: 'Otro nombre', color: 'url(x)' })).status).toBe(400);
    expect(await leer()).toEqual({ nombre: 'Otro nombre', color: 'cyan' });
  });

  it('rechaza con 400 renombrar una lista en blanco', async () => {
    expect((await conSesion(request(app).put(`/api/listas/${listaId}`)).send({ nombre: ' ' })).status).toBe(400);
  });

  it.each([
    ['Completed', { episodios: 24 }, 24],
    ['Completed', {}, 12],
    ['Watching', { episodios: 24 }, 0],
  ])('al añadir a %s con %j quedan vistos %i episodios', async (nombre, datos, vistos) => {
    const [{ insertId }] = await db.execute('INSERT INTO Lista (nombre, id_usuario) VALUES (?, ?)', [nombre, userId]);
    const res = await conSesion(request(app).post(`/api/listas/${insertId}/animes`)).send({ animeId, ...datos });
    expect(res.status).toBe(201);
    const [filas] = await db.execute('SELECT episodios_vistos FROM Lista_Anime WHERE id_lista = ?', [insertId]);
    expect(filas).toEqual([{ episodios_vistos: vistos }]);
    await db.execute('DELETE FROM Lista WHERE id_lista = ?', [insertId]);
  });

  it('anota cuándo se sumó el último episodio, pero no al corregir a la baja', async () => {
    const [{ insertId }] = await db.execute('INSERT INTO Lista (nombre, id_usuario) VALUES (?, ?)', ['Viendo ahora', userId]);
    await db.execute('INSERT INTO Lista_Anime (id_lista, id_anime, episodios_vistos) VALUES (?, ?, 5)', [insertId, animeId]);
    const ruta = `/api/listas/${insertId}/animes`;
    const ultimo = async () => (await conSesion(request(app).get(ruta))).body[0].ultimo_visto;
    const guardar = (n) => conSesion(request(app).patch(`${ruta}/${animeId}/progress`)).send({ episodios_vistos: n });
    expect(await ultimo()).toBeNull();
    expect((await guardar(4)).status).toBe(200);
    expect(await ultimo()).toBeNull();
    expect((await guardar(6)).status).toBe(200);
    expect(await ultimo()).toEqual(expect.any(String));
    await db.execute('DELETE FROM Lista WHERE id_lista = ?', [insertId]);
  });

  describe('mover un anime a otra lista', () => {
    let origen;
    let ids;
    const nuevaLista = async (nombre, dueno = userId) =>
      (await db.execute('INSERT INTO Lista (nombre, id_usuario) VALUES (?, ?)', [nombre, dueno]))[0].insertId;
    const mover = (datos) => conSesion(request(app).patch(`/api/listas/${origen}/animes/${animeId}/mover`)).send(datos);
    const contenido = async () => (await db.query('SELECT id_lista, episodios_vistos FROM Lista_Anime WHERE id_lista IN (?) ORDER BY id_lista', [ids]))[0];

    beforeEach(async () => {
      origen = await nuevaLista('Origen');
      ids = [origen];
      await db.execute('INSERT INTO Lista_Anime (id_lista, id_anime, episodios_vistos) VALUES (?, ?, 5)', [origen, animeId]);
    });
    afterEach(() => db.query('DELETE FROM Lista WHERE id_lista IN (?)', [ids]));

    it.each([
      ['On-Hold', {}, 5],
      ['On-Hold', { episodios: 24 }, 5],
      ['Completed', { episodios: 24 }, 24],
      ['Completed', {}, 12],
    ])('a %s con %j: quedan %i episodios vistos y desaparece de la primera', async (nombre, datos, vistos) => {
      const destino = await nuevaLista(nombre);
      ids.push(destino);
      expect((await mover({ destino, ...datos })).status).toBe(200);
      expect(await contenido()).toEqual([{ id_lista: destino, episodios_vistos: vistos }]);
    });

    it('si ya está en la otra lista, responde 400 y no cambia nada', async () => {
      const destino = await nuevaLista('Destino');
      ids.push(destino);
      await db.execute('INSERT INTO Lista_Anime (id_lista, id_anime, episodios_vistos) VALUES (?, ?, 2)', [destino, animeId]);
      expect((await mover({ destino })).status).toBe(400);
      expect(await contenido()).toEqual([{ id_lista: origen, episodios_vistos: 5 }, { id_lista: destino, episodios_vistos: 2 }]);
    });

    it('no deja moverlo a la lista de otra persona, ni sin destino, ni a la misma lista', async () => {
      const otro = `otra_${email}`;
      const [{ insertId }] = await db.execute('INSERT INTO Usuario (nombre, email, password, rol) VALUES (?, ?, ?, ?)', ['Otra', otro, 'x', 'user']);
      const ajena = await nuevaLista('Ajena', insertId);
      expect((await mover({ destino: ajena })).status).toBe(404);
      expect((await mover({})).status).toBe(400);
      expect((await mover({ destino: origen })).status).toBe(400);
      expect(await contenido()).toEqual([{ id_lista: origen, episodios_vistos: 5 }]);
      await db.execute('DELETE FROM Usuario WHERE email = ?', [otro]);
    });

    it('responde 404 si el anime no está en la lista de origen', async () => {
      const destino = await nuevaLista('Destino');
      ids.push(destino);
      await db.execute('DELETE FROM Lista_Anime WHERE id_lista = ?', [origen]);
      expect((await mover({ destino })).status).toBe(404);
    });
  });

  it('edita solo los campos enviados de un anime', async () => {
    expect((await editarAnime({ num_episodios: 24 })).status).toBe(200);
    expect(await leerAnime()).toMatchObject({ titulo: email, descripcion: 'Original', num_episodios: 24 });
  });

  it('permite vaciar un campo opcional', async () => {
    expect((await editarAnime({ descripcion: null })).status).toBe(200);
    expect((await leerAnime()).descripcion).toBeNull();
  });

  it.each([
    ['sin ningún campo', {}],
    ['solo con campos desconocidos', { id_anime: 5 }],
    ['con el título en blanco', { titulo: ' ' }],
    ['con episodios negativos', { num_episodios: -1 }],
    ['con una fecha incorrecta', { fecha_estreno: 'ayer' }],
    ['con una portada que no es una URL web', { imagen_portada: 'javascript:alert(1)' }],
    ['con una portada que no es de AniList', { imagen_portada: 'https://malo.test/a.jpg' }],
  ])('rechaza con 400 editar un anime %s', async (_caso, datos) => {
    expect((await editarAnime(datos)).status).toBe(400);
  });

  it('crea un anime solo con el título', async () => {
    const res = await conSesion(request(app).post('/api/animes')).send({ titulo: email });
    expect(res.status).toBe(201);
  });
});
