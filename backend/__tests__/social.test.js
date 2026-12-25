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

// El email y la fecha de nacimiento no pueden salir en ninguna respuesta, ni con otro nombre.
const sinDatosPrivados = (res) => {
  for (const { email } of [ana, eva]) expect(res.text).not.toContain(email);
  expect(res.text).not.toMatch(/email|password|token|nacimiento|"rol"|id_usuario|2000-01/i);
};

describe('Perfil público', () => {
  const perfil = (quien, visitante) => api('get', `/perfiles/${quien.username}`, visitante);
  const listaDe = (quien, id, visitante) => api('get', `/perfiles/${quien.username}/listas/${id}`, visitante);

  it('muestra solo los datos y las listas públicos, con y sin sesión', async () => {
    for (const visitante of [eva, undefined]) {
      const res = await perfil(ana, visitante);
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        username: ana.username, nombre: `Nombre ${ana.username}`, avatar: null, es_mio: false, siguiendo: false, favoritos: { anime: null, personaje: null },
        listas: [{ id_lista: ana.publica, nombre: 'Abierta', tipo: 'personalizada', color: 'gray', total_animes: 1 }],
      });
      sinDatosPrivados(res);
    }
  });

  it('en la dirección no importan las mayúsculas', async () => {
    expect((await api('get', `/perfiles/${ana.username.toUpperCase()}`)).body.username).toBe(ana.username);
  });

  it('cualquiera puede abrir una lista pública, sin ver el progreso del dueño', async () => {
    for (const visitante of [eva, undefined]) {
      const res = await listaDe(ana, ana.publica, visitante);
      expect(res.body).toEqual({
        id_lista: ana.publica, nombre: 'Abierta', tipo: 'personalizada', color: 'gray',
        animes: [{ id_anime: animeId, anilist_id: null, titulo: marca, imagen_portada: null }],
      });
      sinDatosPrivados(res);
    }
  });

  it('una lista privada no se puede abrir aunque se conozca su ID, y responde como si no existiera', async () => {
    const inexistente = await listaDe(ana, 2147483647, eva);
    expect(inexistente.status).toBe(404);
    for (const visitante of [eva, undefined, ana]) {
      const res = await listaDe(ana, ana.privada, visitante);
      expect([res.status, res.body]).toEqual([404, inexistente.body]);
    }
  });

  it('una lista solo se abre desde el perfil de su dueño', async () => {
    expect((await listaDe(eva, ana.publica, eva)).status).toBe(404);
    expect((await listaDe(eva, ana.privada, eva)).status).toBe(404);
  });

  it('al volver a ser privada deja de verse al momento', async () => {
    const privacidad = (publica) => api('patch', `/listas/${ana.publica}/privacidad`, ana).send({ publica });
    await privacidad(false);
    expect((await perfil(ana, eva)).body.listas).toEqual([]);
    expect((await listaDe(ana, ana.publica, eva)).status).toBe(404);
    await privacidad(true);
  });

  it('una cuenta sin verificar no tiene perfil ni sale en la búsqueda', async () => {
    const verificar = (valor) => db.execute('UPDATE Usuario SET email_verificado = ? WHERE id_usuario = ?', [valor, ana.id]);
    await verificar(false);
    expect((await perfil(ana, eva)).status).toBe(404);
    expect((await listaDe(ana, ana.publica, eva)).status).toBe(404);
    expect((await api('get', `/perfiles?query=${ana.username}`, eva)).body).toEqual([]);
    await verificar(true);
  });

  it.each(['no_existe_nadie', 'a%25', '%27%20OR%201=1', 'x'.repeat(300)])('el perfil %s no existe', async (username) => {
    expect((await api('get', `/perfiles/${username}`)).status).toBe(404);
  });
});

describe('Buscar usuarios', () => {
  const buscar = (query, quien = eva) => api('get', `/perfiles?query=${encodeURIComponent(query)}`, quien);

  it('encuentra por una parte del nombre de usuario y solo devuelve datos públicos', async () => {
    const res = await buscar(ana.username.slice(1).toUpperCase());
    expect(res.body).toEqual([{ username: ana.username, nombre: `Nombre ${ana.username}`, avatar: null }]);
    sinDatosPrivados(res);
  });

  it('no busca por email ni por nombre', async () => {
    expect((await buscar('@animefav')).body).toEqual([]);
    expect((await buscar('Nombre ')).body).toEqual([]);
  });

  it('los comodines de SQL se buscan como texto', async () => {
    expect((await buscar('%%')).body).toEqual([]);
    expect((await buscar(`ana%${marca}`)).body).toEqual([]);
    expect((await buscar(`na_${marca}`)).body).toHaveLength(1);
    expect((await buscar(`n__${marca.slice(1)}`)).body).toEqual([]);
  });

  it('exige sesión y un texto razonable', async () => {
    expect((await api('get', '/perfiles?query=ana')).status).toBe(401);
    for (const texto of ['', ' a ', 'x'.repeat(21)]) expect((await buscar(texto)).status).toBe(400);
  });
});

describe('Seguir usuarios', () => {
  const seguir = (quien, aQuien) => api('post', `/perfiles/${aQuien.username}/seguir`, quien);
  const dejar = (quien, aQuien) => api('delete', `/perfiles/${aQuien.username}/seguir`, quien);
  const mios = async (cual, quien) => (await api('get', `/users/${cual}`, quien)).body.map((u) => u.username);
  afterEach(() => db.execute('DELETE FROM Seguidor WHERE id_seguidor IN (?, ?)', [ana.id, eva.id]));

  it('seguir y dejar de seguir se refleja en los dos usuarios', async () => {
    expect((await seguir(eva, ana)).status).toBe(201);
    expect((await api('get', `/perfiles/${ana.username}`, eva)).body.siguiendo).toBe(true);
    expect((await api('get', `/perfiles/${eva.username}`, ana)).body.siguiendo).toBe(false);
    expect([await mios('siguiendo', eva), await mios('seguidores', eva)]).toEqual([[ana.username], []]);
    expect([await mios('siguiendo', ana), await mios('seguidores', ana)]).toEqual([[], [eva.username]]);

    expect((await dejar(eva, ana)).status).toBe(200);
    expect(await mios('seguidores', ana)).toEqual([]);
    expect((await dejar(eva, ana)).status).toBe(404);
  });

  it('las listas de seguidores no revelan datos privados', async () => {
    await seguir(eva, ana);
    for (const res of [await api('get', '/users/siguiendo', eva), await api('get', '/users/seguidores', ana)]) {
      expect(res.body).toHaveLength(1);
      expect(Object.keys(res.body[0]).sort()).toEqual(['avatar', 'nombre', 'username']);
      sinDatosPrivados(res);
    }
  });

  it('seguir a alguien no da acceso a sus listas privadas', async () => {
    await seguir(eva, ana);
    expect((await api('get', `/perfiles/${ana.username}`, eva)).body.listas.map((l) => l.nombre)).toEqual(['Abierta']);
    expect((await api('get', `/perfiles/${ana.username}/listas/${ana.privada}`, eva)).status).toBe(404);
  });

  it('no puede seguirse a sí mismo', async () => {
    expect((await seguir(ana, ana)).status).toBe(400);
    expect(await mios('siguiendo', ana)).toEqual([]);
  });

  it('no puede seguir dos veces a la misma persona, ni con dos peticiones a la vez', async () => {
    const respuestas = await Promise.all([seguir(eva, ana), seguir(eva, ana)]);
    expect(respuestas.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await mios('siguiendo', eva)).toEqual([ana.username]);
  });

  it('exige sesión y que el usuario exista', async () => {
    expect((await seguir(undefined, ana)).status).toBe(401);
    expect((await dejar(undefined, ana)).status).toBe(401);
    expect((await api('get', '/users/seguidores')).status).toBe(401);
    expect((await api('get', '/users/siguiendo')).status).toBe(401);
    expect((await seguir(eva, { username: 'no_existe_nadie' })).status).toBe(404);
  });
});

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
