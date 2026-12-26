// Cuenta demo: su contraseña es pública, así que no puede hacer nada que vean o afecte a los demás.
jest.mock('../src/middleware/rateLimit', () =>
  new Proxy({}, { get: () => (req, res, next) => next() }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');
const { reiniciarDemo, DEMO } = require('../src/scripts/reiniciarDemo');

const marca = Date.now().toString(36);
const NUEVO = 2000000101; // un anime que solo guarda la demo
const IMAGEN = 'https://s4.anilist.co/x.jpg';
const eva = { username: `de_${marca}` };
const demo = {};
let animesAntes;
let animeId;
let resenia;
let hilo;

const api = (metodo, ruta, quien, rol = 'user') => {
  const peticion = request(app)[metodo](`/api${ruta}`);
  return quien ? peticion.set('Authorization', `Bearer ${jwt.sign({ id: quien.id, rol }, process.env.JWT_SECRET)}`) : peticion;
};
const comoDemo = (metodo, ruta, datos) => api(metodo, ruta, demo, 'demo').send(datos);
const listas = async () => (await comoDemo('get', '/listas')).body;
const cuenta = async () => (await db.execute('SELECT * FROM Usuario WHERE id_usuario = ?', [demo.id]))[0][0];
const animes = async () => (await db.execute('SELECT id_anime, anilist_id FROM Anime'))[0];

beforeAll(async () => {
  animesAntes = new Set((await animes()).map((a) => a.id_anime));
  await db.execute('DELETE FROM Usuario WHERE email = ?', [DEMO.email]);
  await reiniciarDemo();
  demo.id = (await db.execute('SELECT id_usuario FROM Usuario WHERE email = ?', [DEMO.email]))[0][0].id_usuario;
  eva.id = (await db.execute(
    `INSERT INTO Usuario (nombre, username, email, password, email_verificado, fecha_registro) VALUES ('Eva', ?, ?, 'x', 1, NOW() - INTERVAL 1 DAY)`,
    [eva.username, `${eva.username}@animefav.test`]
  ))[0].insertId;
  animeId = (await db.execute('INSERT INTO Anime (titulo) VALUES (?)', [`Demo ${marca}`]))[0].insertId;
  resenia = (await db.execute('INSERT INTO Resenia (id_usuario, id_anime, texto) VALUES (?, ?, ?)', [eva.id, animeId, 'Reseña de Eva']))[0].insertId;
  hilo = (await api('post', `/foro/animes/${animeId}/hilos`, eva).send({ titulo: 'Hilo de Eva', texto: 'Hola a todos' })).body.id_hilo;
});
beforeEach(reiniciarDemo);
afterAll(async () => {
  await db.execute('DELETE FROM Usuario WHERE id_usuario IN (?, ?)', [demo.id, eva.id]);
  const deEjemplo = [1, 21, 269, 1535, 5114, 11061, 11757, 20464, 21507, 101348, 140960, 154587, NUEVO];
  for (const { id_anime, anilist_id } of await animes()) {
    const esDeAqui = !animesAntes.has(id_anime) && (deEjemplo.includes(anilist_id) || id_anime === animeId);
    if (esDeAqui) await db.execute('DELETE FROM Anime WHERE id_anime = ?', [id_anime]);
  }
  await db.end();
});

describe('Lo que la cuenta demo no puede hacer', () => {
  const PROHIBIDO = [
    ['cambiar el nombre o el nombre de usuario', 'put', () => '/users/profile', { nombre: 'Otro', username: 'otro_nombre' }],
    ['cambiar el email', 'put', () => '/users/profile', { nombre: 'Demo', email: 'otro@animefav.test' }],
    ['cambiar la contraseña', 'put', () => '/users/password', { password: 'OtraClave123' }],
    ['borrar la cuenta', 'delete', () => '/users/profile'],
    ['elegir un avatar', 'put', () => '/users/avatar', { avatar: IMAGEN }],
    ['subir un avatar', 'post', () => '/users/avatar/upload'],
    ['publicar una reseña', 'post', () => `/resenias/anime/${animeId}`, { texto: 'Reseña de la cuenta demo' }],
    ['editar una reseña', 'put', () => `/resenias/${resenia}`, { texto: 'Reseña de la cuenta demo' }],
    ['dar «me gusta» a una reseña', 'post', () => `/resenias/${resenia}/like`],
    ['seguir a alguien', 'post', () => `/perfiles/${eva.username}/seguir`],
    ['abrir un hilo', 'post', () => `/foro/animes/${animeId}/hilos`, { titulo: 'Hilo de la demo', texto: 'Hola a todos' }],
    ['responder en el foro', 'post', () => `/foro/hilos/${hilo}/mensajes`, { texto: 'Hola a todos' }],
    ['hacer pública una lista', 'patch', (lista) => `/listas/${lista}/privacidad`, { publica: true }],
    ['cambiar un anime del catálogo', 'put', () => `/animes/${animeId}`, { titulo: 'Otro título' }],
    ['cambiar su propio rol', 'put', () => `/admin/usuarios/${demo.id}/rol`, { rol: 'admin' }],
    ['usar una ruta de escritura que aún no existe', 'post', () => '/users/algo-nuevo', {}],
  ];

  it.each(PROHIBIDO.map(([accion, metodo, ruta, datos]) => [accion, metodo, ruta, datos]))('%s: 403 y no cambia nada', async (_, metodo, ruta, datos) => {
    const antes = await cuenta();
    const [{ id_lista }] = await listas();
    const res = await comoDemo(metodo, ruta(id_lista), datos);
    expect([res.status, res.body]).toEqual([403, { error: expect.stringContaining('modo demo'), code: 'MODO_DEMO' }]);
    expect(await cuenta()).toEqual(antes);
    const [[otros]] = await db.execute(
      `SELECT (SELECT COUNT(*) FROM Resenia WHERE id_usuario = ?) + (SELECT COUNT(*) FROM Resenia_Like WHERE id_usuario = ?)
        + (SELECT COUNT(*) FROM Seguidor WHERE id_seguidor = ?) + (SELECT COUNT(*) FROM Foro_Mensaje WHERE id_usuario = ?)
        + (SELECT COUNT(*) FROM Lista WHERE id_usuario = ? AND publica = TRUE) AS total`,
      Array(5).fill(demo.id)
    );
    expect(otros.total).toBe(0);
  });

  it('vale el rol de la base de datos, aunque el token diga otro', async () => {
    for (const rol of ['user', 'admin']) {
      expect((await api('put', '/users/profile', demo, rol).send({ nombre: 'Otro' })).body.code).toBe('MODO_DEMO');
    }
  });

  it('tampoco entra en el panel de administración', async () => {
    for (const ruta of ['usuarios', 'dashboard', 'resenias', 'foro/reportes']) {
      expect((await comoDemo('get', `/admin/${ruta}`)).status).toBe(403);
    }
  });

  it('las mismas acciones siguen disponibles para una cuenta normal', async () => {
    expect((await api('put', '/users/profile', eva).send({ nombre: 'Eva' })).status).toBe(200);
    expect((await api('put', '/users/password', eva).send({})).status).toBe(404);
  });
});

describe('Lo que hace la demo no lo ven los demás', () => {
  it('no tiene perfil público, ni aparece al buscar, ni se la puede seguir', async () => {
    await comoDemo('put', '/users/favoritos/anime', { anilistId: 1, nombre: 'Texto malicioso', imagen: null });
    for (const quien of [undefined, eva]) expect((await api('get', `/perfiles/${DEMO.username}`, quien)).status).toBe(404);
    expect((await api('get', '/perfiles?query=demo_anime', eva)).body).toEqual([]);
    expect((await api('post', `/perfiles/${DEMO.username}/seguir`, eva)).status).toBe(404);
  });

  it('el título que envía al guardar un anime lo sustituye la primera cuenta normal', async () => {
    const guardar = (quien, rol, titulo) => api('post', '/animes/anilist', quien, rol).send({ anilistId: NUEVO, titulo, imagen: IMAGEN });
    const consultar = async (quien, rol) => (await api('get', `/animes/anilist/${NUEVO}`, quien, rol)).body.animeId;
    const titulo = async (id) => (await api('get', `/animes/${id}`)).body.titulo;

    const { animeId: id } = (await guardar(demo, 'demo', `Falso ${marca}`)).body;
    expect([await consultar(demo, 'demo'), await consultar(eva), await consultar()]).toEqual([id, null, null]);
    expect((await api('get', `/animes/search?query=${marca}`)).body.map((a) => a.id_anime)).not.toContain(id);

    expect((await guardar(eva, 'user', 'Bueno')).body.animeId).toBe(id);
    await guardar(demo, 'demo', 'Falso otra vez');
    await guardar(eva, 'user', 'Otro');
    expect([await titulo(id), await consultar()]).toEqual(['Bueno', id]);
  });
});

describe('Lo que sí puede hacer', () => {
  it('entrar con la contraseña del README, también con otra sesión demo abierta', async () => {
    const res = await comoDemo('post', '/users/login', { email: DEMO.email, password: DEMO.password });
    expect([res.status, res.body.user]).toEqual([200, expect.objectContaining({ id_usuario: demo.id, rol: 'demo' })]);
  });

  it('crear, editar y borrar listas, llenarlas, puntuar y elegir favoritos', async () => {
    const { listaId } = (await comoDemo('post', '/listas', { nombre: 'Mi prueba' })).body;
    const otra = (await comoDemo('post', '/listas', { nombre: 'Otra prueba' })).body.listaId;
    const pasos = [
      ['put', `/listas/${listaId}`, { nombre: 'Otro nombre' }],
      ['post', `/listas/${listaId}/animes`, { animeId }],
      ['patch', `/listas/${listaId}/animes/${animeId}/progress`, { episodios_vistos: 3 }],
      ['patch', `/listas/${listaId}/animes/${animeId}/mover`, { destino: otra }],
      ['patch', `/listas/${otra}/animes/${animeId}/mover`, { destino: listaId }],
      ['delete', `/listas/${otra}`],
      ['post', `/puntuaciones/animes/${animeId}/rate`, { valor: 9 }],
      ['delete', `/puntuaciones/animes/${animeId}/rate`],
      ['put', '/users/favoritos/anime', { anilistId: 1, nombre: 'Cowboy Bebop', imagen: null }],
      ['delete', '/users/favoritos/anime'],
      ['delete', `/listas/${listaId}/animes/${animeId}`],
      ['delete', `/listas/${listaId}`],
    ];
    for (const [metodo, ruta, datos] of pasos) {
      const { status } = await comoDemo(metodo, ruta, datos);
      expect([metodo, ruta, status < 300]).toEqual([metodo, ruta, true]);
    }
  });
});

describe('Reiniciar la demo', () => {
  const estado = async () => ({
    listas: (await listas()).map(({ nombre, tipo, color, publica, total_animes }) => ({ nombre, tipo, color, publica, total_animes })),
    notas: (await comoDemo('get', '/puntuaciones/my-ratings')).body.map(({ titulo, valor }) => `${titulo}: ${valor}`).sort(),
    favoritos: (await comoDemo('get', '/users/favoritos')).body,
  });

  it('deja listas, puntuaciones y favoritos de ejemplo, y repetirlo da lo mismo', async () => {
    const inicial = await estado();
    expect(inicial.listas).toHaveLength(6);
    expect(inicial.listas.every((lista) => lista.total_animes > 0 && !lista.publica)).toBe(true);
    expect(inicial.notas).toHaveLength(8);
    expect([inicial.favoritos.anime.nombre, inicial.favoritos.personaje.nombre]).toEqual(['Sousou no Frieren', 'Frieren']);
    await reiniciarDemo();
    expect(await estado()).toEqual(inicial);
  });

  it('deshace los cambios de las visitas y de la cuenta, y conserva el ID', async () => {
    const inicial = await estado();
    const [primera] = await listas();
    await comoDemo('post', '/listas', { nombre: 'De una visita' });
    await comoDemo('delete', `/listas/${primera.id_lista}`);
    await comoDemo('post', `/puntuaciones/animes/${animeId}/rate`, { valor: 1 });
    await comoDemo('delete', '/users/favoritos/anime');
    await db.execute("UPDATE Usuario SET rol = 'admin', password = 'x', nombre = 'Otro', avatar = 'x' WHERE id_usuario = ?", [demo.id]);

    await reiniciarDemo();
    expect(await estado()).toEqual(inicial);
    expect(await cuenta()).toMatchObject({ rol: 'demo', nombre: DEMO.nombre, avatar: null, email_verificado: 1 });
    expect((await request(app).post('/api/users/login').send({ email: DEMO.email, password: DEMO.password })).status).toBe(200);
  });

  it('borra los animes que guardó la demo si no los usa nadie, y no toca los datos de los demás', async () => {
    const { animeId: id } = (await comoDemo('post', '/animes/anilist', { anilistId: NUEVO + 1, titulo: 'Solo demo', imagen: null })).body;
    await comoDemo('post', `/puntuaciones/animes/${id}/rate`, { valor: 5 });
    await api('post', `/puntuaciones/animes/${animeId}/rate`, eva).send({ valor: 4 });
    await reiniciarDemo();
    expect((await api('get', `/animes/${id}`)).status).toBe(404);
    expect((await api('get', `/puntuaciones/animes/${animeId}/my-rating`, eva)).body.valor).toBe(4);
    expect((await api('get', `/resenias/${resenia}`)).status).toBe(200);
  });
});
