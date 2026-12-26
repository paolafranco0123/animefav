// Reportes y moderación del foro: quién puede hacer cada cosa y qué efecto tiene.
jest.mock('../src/middleware/rateLimit', () =>
  new Proxy({}, { get: () => (req, res, next) => next() }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const marca = Date.now().toString(36);
const u = {};
let animeId;
let hilo;
let inicial;
let respuesta;

const api = (metodo, ruta, quien) => {
  const peticion = request(app)[metodo](`/api${ruta}`);
  return quien ? peticion.set('Authorization', `Bearer ${jwt.sign({ id: quien.id, rol: 'user' }, process.env.JWT_SECRET)}`) : peticion;
};
const reportar = (quien, id = respuesta, motivo = 'Es un insulto') => api('post', `/foro/mensajes/${id}/reportes`, quien).send({ motivo });
// Otros tests podrían dejar reportes: aquí solo interesan los de este hilo.
const pendientes = async () => (await api('get', '/admin/foro/reportes', u.jefa)).body.mensajes.filter((m) => m.hilo.id_hilo === hilo);
const ocultar = (oculto, id = respuesta, quien = u.jefa) => api('patch', `/admin/foro/mensajes/${id}`, quien).send({ oculto });
const cerrar = (cerrado, quien = u.jefa) => api('patch', `/admin/foro/hilos/${hilo}`, quien).send({ cerrado });
const bloquear = (bloqueado, aQuien, quien = u.jefa) => api('patch', `/admin/usuarios/${aQuien.id}/foro`, quien).send({ bloqueado });
const responder = (quien) => api('post', `/foro/hilos/${hilo}/mensajes`, quien).send({ texto: 'Otra respuesta' });
const leer = () => api('get', `/foro/hilos/${hilo}`);

beforeAll(async () => {
  for (const [nombre, rol] of [['ana', 'user'], ['eva', 'user'], ['sol', 'user'], ['demo', 'demo'], ['jefa', 'admin'], ['jefe', 'admin']]) {
    const [{ insertId }] = await db.execute(
      `INSERT INTO Usuario (nombre, username, email, password, email_verificado, rol, fecha_registro) VALUES (?, ?, ?, ?, 1, ?, NOW() - INTERVAL 1 DAY)`,
      [nombre, `m${nombre}_${marca}`, `m${nombre}_${marca}@animefav.test`, 'x', rol]
    );
    u[nombre] = { id: insertId, username: `m${nombre}_${marca}` };
  }
  animeId = (await db.execute('INSERT INTO Anime (titulo) VALUES (?)', [`Moderación ${marca}`]))[0].insertId;
});
beforeEach(async () => {
  hilo = (await api('post', `/foro/animes/${animeId}/hilos`, u.ana).send({ titulo: 'Título del hilo', texto: 'Texto inicial' })).body.id_hilo;
  respuesta = (await api('post', `/foro/hilos/${hilo}/mensajes`, u.eva).send({ texto: 'Texto ofensivo' })).body.id_mensaje;
  inicial = (await leer()).body.mensajes[0].id_mensaje;
});
afterEach(async () => {
  await db.execute('DELETE FROM Foro_Hilo WHERE id_anime = ?', [animeId]);
  await db.execute('UPDATE Usuario SET bloqueado_foro = FALSE WHERE id_usuario IN (?, ?, ?)', [u.ana.id, u.eva.id, u.sol.id]);
});
afterAll(async () => {
  await db.execute('DELETE FROM Anime WHERE id_anime = ?', [animeId]);
  await db.execute('DELETE FROM Usuario WHERE email LIKE ?', [`%\\_${marca}@animefav.test`]);
  await db.end();
});

describe('Reportar', () => {
  it('cada persona reporta un mensaje una sola vez, ni con dos peticiones a la vez', async () => {
    const intentos = await Promise.all([reportar(u.ana), reportar(u.ana)]);
    expect(intentos.map((r) => r.status).sort()).toEqual([201, 409]);
    expect((await reportar(u.sol, respuesta, 'Yo también lo creo')).status).toBe(201);
    expect(await pendientes()).toEqual([
      expect.objectContaining({
        id_mensaje: respuesta,
        texto: 'Texto ofensivo',
        autor: expect.objectContaining({ id_usuario: u.eva.id, username: u.eva.username, bloqueado: false }),
        reportes: [expect.objectContaining({ motivo: 'Es un insulto', username: u.ana.username }), expect.objectContaining({ motivo: 'Yo también lo creo', username: u.sol.username })],
      }),
    ]);
  });

  it('no se puede reportar sin sesión, bloqueado, en la cuenta demo ni un mensaje propio', async () => {
    await bloquear(true, u.sol).expect(200);
    const respuestas = [await reportar(), await reportar(u.sol), await reportar(u.demo), await reportar(u.eva)];
    expect(respuestas.map((r) => r.status)).toEqual([401, 403, 403, 400]);
    expect(await pendientes()).toEqual([]);
  });

  it('exige un motivo y que el mensaje exista y se vea', async () => {
    for (const motivo of [undefined, '       ', 'no', 'a'.repeat(301), 5]) {
      expect((await api('post', `/foro/mensajes/${respuesta}/reportes`, u.ana).send({ motivo })).status).toBe(400);
    }
    expect((await reportar(u.ana, 2147483647)).status).toBe(404);
    await api('delete', `/foro/mensajes/${respuesta}`, u.eva).expect(200);
    expect((await reportar(u.ana)).status).toBe(404);
  });

  it('quien lee el foro no sabe que un mensaje está reportado ni por quién', async () => {
    const antes = (await leer()).body;
    await reportar(u.ana);
    expect((await leer()).body).toEqual(antes);
  });
});

describe('Solo los administradores moderan', () => {
  it('sin sesión 401 y con una cuenta normal 403, sin ningún efecto', async () => {
    await reportar(u.ana);
    for (const [quien, estado] of [[null, 401], [u.ana, 403], [u.eva, 403]]) {
      const respuestas = [
        await api('get', '/admin/foro/reportes', quien),
        await ocultar(true, respuesta, quien),
        await api('post', `/admin/foro/mensajes/${respuesta}/descartar`, quien),
        await cerrar(true, quien),
        await bloquear(true, u.sol, quien),
      ];
      expect(respuestas.map((r) => r.status)).toEqual(Array(5).fill(estado));
    }
    const { body } = await leer();
    expect([body.cerrado, body.mensajes[1].estado, (await pendientes()).length]).toEqual([false, 'visible', 1]);
    expect((await responder(u.sol)).status).toBe(201);
  });
});

describe('Moderar', () => {
  it('ocultar un mensaje lo quita de la vista y atiende sus reportes, y se puede deshacer', async () => {
    await reportar(u.ana);
    expect((await ocultar(true)).body).toEqual({ estado: 'oculto' });
    const res = await leer();
    expect(res.text).not.toContain('ofensivo');
    expect(res.body.mensajes[1]).toMatchObject({ estado: 'oculto', texto: null, autor: null });
    expect(await pendientes()).toEqual([]);
    // Su autor ya no puede cambiarlo ni eliminarlo.
    expect((await api('put', `/foro/mensajes/${respuesta}`, u.eva).send({ texto: 'Yo no fui' })).status).toBe(409);
    expect((await api('delete', `/foro/mensajes/${respuesta}`, u.eva)).status).toBe(409);
    expect((await ocultar(false)).body).toEqual({ estado: 'visible' });
    expect((await leer()).body.mensajes[1].texto).toBe('Texto ofensivo');
  });

  it('al ocultar el mensaje que abre el hilo tampoco se ve el título', async () => {
    await ocultar(true, inicial).expect(200);
    for (const ruta of [`/foro/hilos/${hilo}`, `/foro/animes/${animeId}/hilos`]) expect((await api('get', ruta)).text).not.toMatch(/Título del hilo|Texto inicial/);
  });

  it('el administrador ve lo que el autor eliminó tras el reporte, y ocultarlo y deshacerlo no lo vuelve a publicar', async () => {
    await reportar(u.ana);
    await api('delete', `/foro/mensajes/${respuesta}`, u.eva).expect(200);
    expect((await pendientes())[0]).toMatchObject({ texto: 'Texto ofensivo', estado: 'eliminado' });
    expect((await ocultar(true)).body).toEqual({ estado: 'eliminado' });
    expect(await pendientes()).toEqual([]);
    expect((await ocultar(false)).body).toEqual({ estado: 'eliminado' });
  });

  it('un mensaje oculto no vuelve a publicarse si se borra la cuenta de su autor', async () => {
    const [{ insertId: id }] = await db.execute(
      `INSERT INTO Usuario (nombre, username, email, password, email_verificado, fecha_registro) VALUES ('ida', ?, ?, 'x', 1, NOW() - INTERVAL 1 DAY)`,
      [`mida_${marca}`, `mida_${marca}@animefav.test`]
    );
    const { body } = await api('post', `/foro/hilos/${hilo}/mensajes`, { id }).send({ texto: 'Texto de quien se fue' });
    await ocultar(true, body.id_mensaje).expect(200);
    await api('delete', `/admin/usuarios/${id}`, u.jefa).expect(200);
    expect((await ocultar(false, body.id_mensaje)).body).toEqual({ estado: 'eliminado' });
    expect((await leer()).text).not.toContain('quien se fue');
  });

  it('descartar deja el mensaje como estaba, y la misma persona no puede volver a reportarlo', async () => {
    await reportar(u.ana);
    const descartar = () => api('post', `/admin/foro/mensajes/${respuesta}/descartar`, u.jefa);
    expect([(await descartar()).status, (await descartar()).status]).toEqual([200, 404]);
    expect(await pendientes()).toEqual([]);
    expect((await leer()).body.mensajes[1].texto).toBe('Texto ofensivo');
    expect((await reportar(u.ana)).status).toBe(409);
  });

  it('cerrar un hilo impide responder, y se puede reabrir', async () => {
    expect((await cerrar(true)).body).toEqual({ cerrado: true });
    expect((await leer()).body.cerrado).toBe(true);
    expect((await responder(u.sol)).status).toBe(409);
    await cerrar(false);
    expect((await responder(u.sol)).status).toBe(201);
  });

  it('un usuario bloqueado no participa en el foro, y se puede desbloquear', async () => {
    await bloquear(true, u.eva).expect(200);
    expect((await responder(u.eva)).status).toBe(403);
    expect((await api('get', '/users/profile', u.eva)).body.bloqueado_foro).toBe(1);
    await bloquear(false, u.eva).expect(200);
    expect((await responder(u.eva)).status).toBe(201);
  });

  it('no se puede bloquear a un administrador', async () => {
    expect((await bloquear(true, u.jefe)).status).toBe(400);
    expect((await responder(u.jefe)).status).toBe(201);
  });

  it('rechaza valores que no son verdadero o falso, y lo que no existe', async () => {
    for (const valor of [undefined, 1, 'true', null]) {
      expect([(await ocultar(valor)).status, (await cerrar(valor)).status, (await bloquear(valor, u.eva)).status]).toEqual([400, 400, 400]);
    }
    expect((await ocultar(true, 2147483647)).status).toBe(404);
    expect((await bloquear(true, { id: 2147483647 })).status).toBe(404);
    expect((await api('patch', '/admin/foro/hilos/2147483647', u.jefa).send({ cerrado: true })).status).toBe(404);
  });
});
