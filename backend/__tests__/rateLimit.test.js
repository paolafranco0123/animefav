// Límite de peticiones con contadores en Redis.
const express = require('express');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');
const redis = require('../src/config/redis');

const borrarContadores = async () => {
  const claves = await redis.keys('rl:*');
  if (claves.length > 0) await redis.del(claves);
};

const esperarRedis = async () => {
  while (!redis.isReady) await new Promise((r) => setTimeout(r, 20));
};

describe('Límite de peticiones', () => {
  beforeAll(esperarRedis);
  beforeEach(borrarContadores);

  afterAll(async () => {
    await borrarContadores();
    await db.end();
  });

  it('comparte el contador entre varias instancias del backend', async () => {
    const { createLimiter } = require('../src/middleware/rateLimit');
    const crearInstancia = () => {
      const instancia = express();
      instancia.use(createLimiter({ name: 'test', windowMs: 60000, limit: 2 }));
      instancia.get('/', (req, res) => res.json({ ok: true }));
      return instancia;
    };
    const a = crearInstancia();
    const b = crearInstancia();

    expect((await request(a).get('/')).status).toBe(200);
    expect((await request(b).get('/')).status).toBe(200);
    expect((await request(a).get('/')).status).toBe(429);
    expect((await request(b).get('/')).status).toBe(429);
  });

  it('bloquea el login tras 10 intentos fallidos', async () => {
    const intentar = () =>
      request(app).post('/api/users/login').send({ email: 'noexiste@animefav.test', password: 'mala' });

    for (let i = 0; i < 10; i++) expect((await intentar()).status).toBe(401);

    const res = await intentar();
    expect(res.status).toBe(429);
    expect(res.body.error).toMatch(/demasiados intentos/i);
    expect(res.headers['retry-after']).toBeDefined();
  });

  it('bloquea el registro tras 10 peticiones', async () => {
    const intentar = () => request(app).post('/api/users/register').send({});

    for (let i = 0; i < 10; i++) expect((await intentar()).status).toBe(400);
    expect((await intentar()).status).toBe(429);
  });

  it('limita cuántos animes se pueden guardar por minuto', async () => {
    const token = jwt.sign({ id: 1, rol: 'user' }, process.env.JWT_SECRET);
    const guardar = () => request(app).post('/api/animes/anilist').set('Authorization', `Bearer ${token}`).send({});

    for (let i = 0; i < 30; i++) expect((await guardar()).status).toBe(400);
    expect((await guardar()).status).toBe(429);
  });

  it('limita la búsqueda de usuarios por cuenta, no por IP', async () => {
    const buscar = (id) =>
      request(app).get('/api/perfiles?query=a').set('Authorization', `Bearer ${jwt.sign({ id, rol: 'user' }, process.env.JWT_SECRET)}`);

    for (let i = 0; i < 30; i++) expect((await buscar(1)).status).toBe(400);
    expect((await buscar(1)).status).toBe(429);
    expect((await buscar(2)).status).toBe(400);
  });

  it('limita cuántas veces se puede seguir y dejar de seguir, en un solo contador', async () => {
    const username = `lim_${Date.now()}`;
    const [{ insertId }] = await db.execute(
      'INSERT INTO Usuario (nombre, username, email, password, email_verificado) VALUES (?, ?, ?, ?, 1)', ['Límite', username, `${username}@animefav.test`, 'x']);
    const token = jwt.sign({ id: insertId, rol: 'user' }, process.env.JWT_SECRET);
    const pedir = (metodo) => request(app)[metodo](`/api/perfiles/${username}/seguir`).set('Authorization', `Bearer ${token}`);

    for (let i = 0; i < 15; i++) {
      expect((await pedir('post')).status).toBe(400);
      expect((await pedir('delete')).status).toBe(404);
    }
    expect([(await pedir('post')).status, (await pedir('delete')).status]).toEqual([429, 429]);
    await db.execute('DELETE FROM Usuario WHERE id_usuario = ?', [insertId]);
  });

  it('limita los hilos y los mensajes del foro por usuario; editar cuenta como escribir', async () => {
    const [{ insertId: id }] = await db.execute(
      'INSERT INTO Usuario (nombre, email, password, fecha_registro) VALUES (?, ?, ?, NOW() - INTERVAL 1 DAY)', ['Foro', `foro_${Date.now()}@animefav.test`, 'x']);
    const [{ insertId: anime }] = await db.execute('INSERT INTO Anime (titulo) VALUES (?)', ['Límite del foro']);
    const cabecera = `Bearer ${jwt.sign({ id, rol: 'user' }, process.env.JWT_SECRET)}`;
    const pedir = (metodo, ruta, datos) => request(app)[metodo](`/api/foro${ruta}`).set('Authorization', cabecera).send(datos);
    const crear = (titulo = 'Un título válido') => pedir('post', `/animes/${anime}/hilos`, { titulo, texto: 'Hola' });

    expect((await crear('no')).status).toBe(400); // con errores no gasta intentos
    const hilos = [await crear(), await crear(), await crear(), await crear()];
    expect(hilos.map((r) => r.status)).toEqual([201, 201, 201, 429]);
    expect(hilos[3].body.error).toMatch(/varios hilos/);

    const hilo = hilos[0].body.id_hilo;
    const responder = () => pedir('post', `/hilos/${hilo}/mensajes`, { texto: 'Hola' });
    const { id_mensaje: mensaje } = (await responder()).body;
    for (let i = 0; i < 9; i++) {
      expect((await (i % 2 ? responder() : pedir('put', `/mensajes/${mensaje}`, { texto: 'Otra cosa' }))).status).toBeLessThan(300);
    }
    expect([(await responder()).status, (await pedir('put', `/mensajes/${mensaje}`, { texto: 'Otra cosa' })).status]).toEqual([429, 429]);

    const reportes = [];
    for (let i = 0; i < 11; i++) reportes.push((await pedir('post', `/mensajes/${mensaje}/reportes`, { motivo: 'Motivo válido' })).status);
    expect(reportes).toEqual([...Array(10).fill(400), 429]); // es suyo: 400, pero cuenta

    await db.execute('DELETE FROM Anime WHERE id_anime = ?', [anime]);
    await db.execute('DELETE FROM Usuario WHERE id_usuario = ?', [id]);
  });

  it('cuenta desde la primera petición aunque Redis aún esté conectando', async () => {
    const errores = jest.spyOn(console, 'error').mockImplementation(() => {});
    let limitador;
    let cliente;
    jest.isolateModules(() => {
      cliente = require('../src/config/redis');
      const { createLimiter } = require('../src/middleware/rateLimit');
      limitador = createLimiter({ name: 'arranque', windowMs: 60000, limit: 1 });
    });
    expect(cliente.isReady).toBe(false);

    const instancia = express();
    instancia.use(limitador);
    instancia.get('/', (req, res) => res.json({ ok: true }));

    expect((await request(instancia).get('/')).status).toBe(200);
    expect((await request(instancia).get('/')).status).toBe(429);
    expect(errores).not.toHaveBeenCalled();

    cliente.destroy();
    errores.mockRestore();
  });

  it('si Redis está caído, la API sigue respondiendo', async () => {
    const puerto = process.env.REDIS_PORT;
    const avisos = ['warn', 'error'].map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    let limitador;
    let clienteCaido;
    process.env.REDIS_PORT = '1'; // puerto cerrado
    jest.isolateModules(() => {
      clienteCaido = require('../src/config/redis');
      const { createLimiter } = require('../src/middleware/rateLimit');
      limitador = createLimiter({ name: 'caido', windowMs: 60000, limit: 1 });
    });
    process.env.REDIS_PORT = puerto;

    const instancia = express();
    instancia.use(limitador);
    instancia.get('/', (req, res) => res.json({ ok: true }));

    const res = await request(instancia).get('/').timeout(3000);
    expect(res.status).toBe(200);
    await expect(clienteCaido.get('x')).rejects.toThrow();

    clienteCaido.destroy();
    avisos.forEach((a) => a.mockRestore());
  });
});
