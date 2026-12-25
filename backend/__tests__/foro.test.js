// Foro: quién puede leer, publicar, editar y eliminar, y qué datos salen en las respuestas.
jest.mock('../src/middleware/rateLimit', () =>
  new Proxy({}, { get: () => (req, res, next) => next() }));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const marca = Date.now().toString(36);
const u = {};
let animeId;

const api = (metodo, ruta, quien) => {
  const peticion = request(app)[metodo](`/api${ruta}`);
  return quien ? peticion.set('Authorization', `Bearer ${jwt.sign({ id: quien.id, rol: 'user' }, process.env.JWT_SECRET)}`) : peticion;
};
const crearHilo = (quien, datos) => api('post', `/foro/animes/${animeId}/hilos`, quien).send({ titulo: 'Un hilo de prueba', texto: 'Primer mensaje', ...datos });
const nuevoHilo = async (quien = u.ana, datos) => (await crearHilo(quien, datos).expect(201)).body.id_hilo;
const responder = (quien, hilo, texto = 'Una respuesta') => api('post', `/foro/hilos/${hilo}/mensajes`, quien).send({ texto });
const nuevaRespuesta = async (quien, hilo, texto) => (await responder(quien, hilo, texto).expect(201)).body.id_mensaje;
const leer = async (hilo, quien, pagina = 1) => (await api('get', `/foro/hilos/${hilo}?pagina=${pagina}`, quien)).body;
const listar = async (pagina = 1) => (await api('get', `/foro/animes/${animeId}/hilos?pagina=${pagina}`)).body;
const editar = (quien, id, datos) => api('put', `/foro/mensajes/${id}`, quien).send({ texto: 'Texto cambiado', ...datos });
const eliminar = (quien, id) => api('delete', `/foro/mensajes/${id}`, quien);
const enBd = async (id) => (await db.execute('SELECT texto, estado FROM Foro_Mensaje WHERE id_mensaje = ?', [id]))[0][0];

beforeAll(async () => {
  const crear = async (nombre, rol, bloqueado, minutos) => {
    const [{ insertId }] = await db.execute(
      `INSERT INTO Usuario (nombre, username, email, password, email_verificado, rol, bloqueado_foro, fecha_registro)
       VALUES (?, ?, ?, ?, 1, ?, ?, NOW() - INTERVAL ? MINUTE)`,
      [`Nombre ${nombre}`, `${nombre}_${marca}`, `${nombre}_${marca}@animefav.test`, 'x', rol, bloqueado, minutos]
    );
    u[nombre] = { id: insertId, username: `${nombre}_${marca}`, nombre: `Nombre ${nombre}` };
  };
  await crear('ana', 'user', false, 11);
  await crear('eva', 'user', false, 11);
  await crear('jefa', 'admin', false, 11);
  await crear('demo', 'demo', false, 11);
  await crear('mala', 'user', true, 11);
  await crear('nueva', 'user', false, 9);
  animeId = (await db.execute('INSERT INTO Anime (titulo) VALUES (?)', [`Foro ${marca}`]))[0].insertId;
});
afterEach(() => db.execute('DELETE FROM Foro_Hilo WHERE id_anime = ?', [animeId]));
afterAll(async () => {
  await db.execute('DELETE FROM Anime WHERE id_anime = ?', [animeId]);
  await db.execute('DELETE FROM Usuario WHERE email LIKE ?', [`%\\_${marca}@animefav.test`]);
  await db.end();
});

describe('Leer el foro', () => {
  it('cualquiera lee un hilo, y del autor solo salen nombre, nombre de usuario y avatar', async () => {
    const hilo = await nuevoHilo();
    await nuevaRespuesta(u.eva, hilo);
    const autor = (quien) => ({ nombre: quien.nombre, username: quien.username, avatar: null });
    for (const quien of [undefined, u.jefa]) {
      const res = await api('get', `/foro/hilos/${hilo}`, quien);
      expect(res.body).toMatchObject({ titulo: 'Un hilo de prueba', cerrado: false, total: 2, paginas: 1, anime: { titulo: `Foro ${marca}` } });
      expect(res.body.mensajes.map((m) => [m.texto, m.autor, m.es_mio, m.editado, m.es_respuesta])).toEqual([
        ['Primer mensaje', autor(u.ana), false, false, false],
        ['Una respuesta', autor(u.eva), false, false, true],
      ]);
      const lista = await api('get', `/foro/animes/${animeId}/hilos`, quien);
      expect(lista.body.hilos).toEqual([expect.objectContaining({ id_hilo: hilo, autor: autor(u.ana), respuestas: 1 })]);
      for (const { text } of [res, lista]) expect(text).not.toMatch(/email|password|token|nacimiento|"rol"|id_usuario|bloqueado|@animefav/i);
    }
    expect((await leer(hilo, u.eva)).mensajes.map((m) => m.es_mio)).toEqual([false, true]);
  });

  it('los hilos van por última actividad: responder sube el hilo', async () => {
    const primero = await nuevoHilo();
    const segundo = await nuevoHilo();
    expect((await listar()).hilos.map((h) => h.id_hilo)).toEqual([segundo, primero]);
    await nuevaRespuesta(u.eva, primero);
    expect((await listar()).hilos.map((h) => h.id_hilo)).toEqual([primero, segundo]);
  });

  it('pagina las respuestas de 20 en 20, en orden, y dice en qué página queda la nueva', async () => {
    const hilo = await nuevoHilo();
    for (let i = 1; i <= 19; i++) await db.execute('INSERT INTO Foro_Mensaje (id_hilo, id_usuario, texto) VALUES (?, ?, ?)', [hilo, u.eva.id, `R${i}`]);
    expect((await responder(u.eva, hilo, 'La última')).body.pagina).toBe(2);
    const primera = await leer(hilo);
    expect(primera).toMatchObject({ total: 21, paginas: 2, pagina: 1 });
    expect(primera.mensajes.map((m) => m.texto)).toEqual(['Primer mensaje', ...Array.from({ length: 19 }, (_, i) => `R${i + 1}`)]);
    expect((await leer(hilo, undefined, 2)).mensajes.map((m) => m.texto)).toEqual(['La última']);
    expect((await leer(hilo, undefined, 3)).mensajes).toEqual([]);
  });

  it('pagina los hilos de 20 en 20, sin repetir ni perder ninguno', async () => {
    const ids = [];
    for (let i = 0; i < 21; i++) ids.push(await nuevoHilo());
    const paginas = [await listar(1), await listar(2)];
    expect(paginas.map((p) => [p.hilos.length, p.total, p.paginas])).toEqual([[20, 21, 2], [1, 21, 2]]);
    expect(paginas.flatMap((p) => p.hilos.map((h) => h.id_hilo))).toEqual(ids.reverse());
  });

  it('el número de consultas no depende del número de hilos ni de mensajes', async () => {
    const contar = async (accion) => {
      const espia = jest.spyOn(db, 'execute');
      await accion();
      const total = espia.mock.calls.length;
      espia.mockRestore();
      return total;
    };
    const hilo = await nuevoHilo();
    const con1 = [await contar(() => listar()), await contar(() => leer(hilo))];
    for (let i = 0; i < 5; i++) { await nuevoHilo(u.eva); await nuevaRespuesta(u.eva, hilo); }
    expect([await contar(() => listar()), await contar(() => leer(hilo))]).toEqual(con1);
  });

  it('rechaza páginas e IDs que no son válidos', async () => {
    for (const pagina of ['0', '-1', 'x', '1.5', '1;DROP', '999999999']) {
      expect((await api('get', `/foro/animes/${animeId}/hilos?pagina=${encodeURIComponent(pagina)}`)).status).toBe(400);
    }
    expect((await api('get', '/foro/hilos/abc')).status).toBe(400);
    expect((await api('get', '/foro/hilos/2147483647')).status).toBe(404);
  });
});

describe('Quién puede publicar', () => {
  it('sin sesión: 401', async () => {
    const hilo = await nuevoHilo();
    const { id_mensaje: id } = (await leer(hilo)).mensajes[0];
    const respuestas = [await crearHilo(), await responder(undefined, hilo), await editar(undefined, id), await eliminar(undefined, id)];
    expect(respuestas.map((r) => r.status)).toEqual([401, 401, 401, 401]);
    expect(await enBd(id)).toEqual({ texto: 'Primer mensaje', estado: 'visible' });
  });

  it.each([['demo', /demostración/], ['mala', /bloqueado/], ['nueva', /reciente/]])('%s: 403 al crear, responder y editar', async (nombre, motivo) => {
    const hilo = await nuevoHilo();
    const [{ insertId: suyo }] = await db.execute('INSERT INTO Foro_Mensaje (id_hilo, id_usuario, texto) VALUES (?, ?, ?)', [hilo, u[nombre].id, 'De antes']);
    for (const res of [await crearHilo(u[nombre]), await responder(u[nombre], hilo), await editar(u[nombre], suyo)]) {
      expect([res.status, res.body.error]).toEqual([403, expect.stringMatching(motivo)]);
    }
    expect((await leer(hilo)).total).toBe(2);
    // Lo que ya había escrito sí lo puede retirar.
    expect((await eliminar(u[nombre], suyo)).status).toBe(200);
  });

  it('un bloqueo tiene efecto aunque la sesión siga abierta, y no afecta al resto de la web', async () => {
    const hilo = await nuevoHilo();
    expect((await responder(u.eva, hilo)).status).toBe(201);
    await db.execute('UPDATE Usuario SET bloqueado_foro = TRUE WHERE id_usuario = ?', [u.eva.id]);
    expect((await responder(u.eva, hilo)).status).toBe(403);
    expect((await api('get', '/listas', u.eva)).status).toBe(200);
    expect((await api('put', '/users/profile', u.eva).send({ nombre: u.eva.nombre })).status).toBe(200);
    await db.execute('UPDATE Usuario SET bloqueado_foro = FALSE WHERE id_usuario = ?', [u.eva.id]);
  });

  it('con la cuenta borrada: 401', async () => {
    expect((await crearHilo({ id: 2147483647 })).status).toBe(401);
  });

  it('en un hilo cerrado no se responde ni se edita, pero se puede eliminar lo propio', async () => {
    const hilo = await nuevoHilo();
    const mio = await nuevaRespuesta(u.eva, hilo);
    await db.execute('UPDATE Foro_Hilo SET cerrado = TRUE WHERE id_hilo = ?', [hilo]);
    expect((await responder(u.eva, hilo)).status).toBe(409);
    expect((await editar(u.eva, mio)).status).toBe(409);
    expect((await eliminar(u.eva, mio)).status).toBe(200);
  });

  it('un anime o un hilo que no existen: 404', async () => {
    expect((await api('post', '/foro/animes/2147483647/hilos', u.ana).send({ titulo: 'Hola a todos', texto: 'Hola' })).status).toBe(404);
    expect((await responder(u.ana, 2147483647)).status).toBe(404);
  });
});

describe('Editar y eliminar', () => {
  it('nadie edita ni elimina un mensaje ajeno, tampoco un administrador: 403', async () => {
    const hilo = await nuevoHilo();
    const { id_mensaje: inicial } = (await leer(hilo)).mensajes[0];
    const respuesta = await nuevaRespuesta(u.ana, hilo, 'De Ana');
    for (const quien of [u.eva, u.jefa]) {
      for (const id of [inicial, respuesta]) {
        expect((await editar(quien, id, { titulo: 'Título robado', id_usuario: u.ana.id })).status).toBe(403);
        expect((await eliminar(quien, id)).status).toBe(403);
      }
    }
    const { titulo, mensajes } = await leer(hilo);
    expect([titulo, ...mensajes.map((m) => m.texto)]).toEqual(['Un hilo de prueba', 'Primer mensaje', 'De Ana']);
  });

  it('el autor edita su mensaje y queda marcado como editado', async () => {
    const hilo = await nuevoHilo();
    const id = await nuevaRespuesta(u.eva, hilo);
    // El título de un hilo no se cambia desde una respuesta.
    expect((await editar(u.eva, id, { titulo: 'Título robado' })).status).toBe(200);
    const { titulo, mensajes } = await leer(hilo);
    expect(titulo).toBe('Un hilo de prueba');
    expect(mensajes.map((m) => [m.texto, m.editado])).toEqual([['Primer mensaje', false], ['Texto cambiado', true]]);

    await editar(u.ana, mensajes[0].id_mensaje, { titulo: 'Título corregido' }).expect(200);
    expect((await leer(hilo)).titulo).toBe('Título corregido');
  });

  it('un mensaje eliminado conserva su sitio, sin texto ni autor, y ya no se puede tocar', async () => {
    const hilo = await nuevoHilo();
    const id = await nuevaRespuesta(u.eva, hilo, 'Me arrepiento');
    await nuevaRespuesta(u.ana, hilo, 'Otra');
    await eliminar(u.eva, id).expect(200);
    const res = await api('get', `/foro/hilos/${hilo}`, u.eva);
    expect(res.text).not.toContain('Me arrepiento');
    expect(res.body.mensajes[1]).toMatchObject({ estado: 'eliminado', texto: null, autor: null, es_mio: false });
    expect(res.body.mensajes[2].texto).toBe('Otra');
    expect(await enBd(id)).toEqual({ texto: 'Me arrepiento', estado: 'eliminado' });
    expect([(await editar(u.eva, id)).status, (await eliminar(u.eva, id)).status]).toEqual([409, 409]);
  });

  it('al eliminar el mensaje que abre el hilo también desaparece el título', async () => {
    const hilo = await nuevoHilo(u.ana, { titulo: 'Título delicado' });
    await nuevaRespuesta(u.eva, hilo);
    await eliminar(u.ana, (await leer(hilo)).mensajes[0].id_mensaje).expect(200);
    for (const ruta of [`/foro/hilos/${hilo}`, `/foro/animes/${animeId}/hilos`]) {
      expect((await api('get', ruta)).text).not.toMatch(/Título delicado|Nombre ana/);
    }
    expect((await leer(hilo)).mensajes[1].texto).toBe('Una respuesta');
  });

  it('al borrar una cuenta se eliminan sus mensajes y se conservan los de los demás', async () => {
    const [{ insertId: id }] = await db.execute(
      'INSERT INTO Usuario (nombre, email, password, fecha_registro) VALUES (?, ?, ?, NOW() - INTERVAL 1 DAY)', ['Se va', `seva_${marca}@animefav.test`, 'x']);
    const hilo = await nuevoHilo({ id });
    await nuevaRespuesta(u.eva, hilo, 'Me quedo');
    await api('delete', `/admin/usuarios/${id}`, u.jefa).expect(200);
    const { titulo, mensajes } = await leer(hilo);
    expect(titulo).toBeNull();
    expect(mensajes.map((m) => [m.estado, m.texto, m.autor?.username ?? null])).toEqual([['eliminado', null, null], ['visible', 'Me quedo', u.eva.username]]);
  });
});

describe('Contenido', () => {
  it('el HTML se guarda y se devuelve tal cual, como texto en JSON', async () => {
    const malo = '<script>alert(1)</script><img src=x onerror=alert(1)>';
    const res = await api('get', `/foro/hilos/${await nuevoHilo(u.ana, { titulo: malo, texto: malo })}`);
    expect(res.headers['content-type']).toMatch(/^application\/json/);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect([res.body.titulo, res.body.mensajes[0].texto]).toEqual([malo, malo]);
  });

  it('quita los espacios de los extremos y respeta los saltos de línea y los emojis', async () => {
    const hilo = await nuevoHilo(u.ana, { titulo: '  Dos   espacios\n aquí ', texto: '\n Hola\n\nadiós 👩‍👩‍👧 ' });
    const { titulo, mensajes } = await leer(hilo);
    expect([titulo, mensajes[0].texto]).toEqual(['Dos espacios aquí', 'Hola\n\nadiós 👩‍👩‍👧']);
  });

  it.each([
    ['sin título', { titulo: undefined }],
    ['título de solo espacios', { titulo: '          ' }],
    ['título corto', { titulo: 'Hola' }],
    ['título largo', { titulo: 'a'.repeat(121) }],
    ['título que no es texto', { titulo: { a: 1 } }],
    ['sin mensaje', { texto: undefined }],
    ['mensaje de solo espacios', { texto: ' \n\t ' }],
    ['mensaje de caracteres invisibles', { texto: '\u200b\u200b\u2060\u3164\u2800' }],
    ['mensaje largo', { texto: 'a'.repeat(3001) }],
    ['mensaje que no es texto', { texto: ['a', 'b'] }],
  ])('rechaza con 400: %s', async (_caso, datos) => {
    const res = await crearHilo(u.ana, datos);
    expect([res.status, typeof res.body.error]).toEqual([400, 'string']);
    expect((await listar()).total).toBe(0);
  });

  it('las respuestas y las ediciones siguen las mismas reglas', async () => {
    const hilo = await nuevoHilo();
    const id = await nuevaRespuesta(u.ana, hilo);
    for (const texto of ['', '   ', '\u200b\u200b', 'a'.repeat(3001), 5]) {
      expect([(await responder(u.ana, hilo, texto)).status, (await editar(u.ana, id, { texto })).status]).toEqual([400, 400]);
    }
  });
});
