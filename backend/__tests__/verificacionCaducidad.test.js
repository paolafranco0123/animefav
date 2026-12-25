// El enlace de verificación caduca a las 24 horas, como promete el correo.
jest.mock('../src/services/emailService', () => ({ sendVerificationEmail: jest.fn().mockResolvedValue() }));
jest.mock('../src/middleware/rateLimit', () => {
  const pasar = (req, res, next) => next();
  return { apiLimiter: pasar, loginLimiter: pasar, registerLimiter: pasar, guardarAnimeLimiter: pasar, buscarUsuariosLimiter: pasar, seguirLimiter: pasar, crearHiloLimiter: pasar, mensajeForoLimiter: pasar, reportarLimiter: pasar };
});

const request = require('supertest');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `caducidad_${Date.now()}@animefav.test`;
const username = `cad_${Date.now()}`;
const registrar = (cambios) =>
  request(app).post('/api/users/register').send({ nombre: 'Prueba', username, email, password: 'Segura123', ...cambios });
const leer = async () => (await db.execute('SELECT * FROM Usuario WHERE email = ?', [email]))[0];
const envejecer = (horas) =>
  db.execute('UPDATE Usuario SET fecha_registro = NOW() - INTERVAL ? HOUR WHERE email = ?', [horas, email]);
const verificar = (token) => request(app).get(`/api/users/verify/${token}`);

describe('Caducidad del enlace de verificación', () => {
  beforeEach(() => registrar());
  afterEach(() => db.execute('DELETE FROM Usuario WHERE email = ?', [email]));
  afterAll(() => db.end());

  it('funciona antes de 24 horas', async () => {
    await envejecer(23);
    expect((await verificar((await leer())[0].token_verificacion)).status).toBe(200);
  });

  it('no funciona después de 24 horas', async () => {
    await envejecer(25);
    expect((await verificar((await leer())[0].token_verificacion)).status).toBe(400);
    expect((await leer())[0].email_verificado).toBe(0);
  });

  it('con el enlace caducado permite registrarse de nuevo', async () => {
    await envejecer(25);
    const [anterior] = await leer();
    expect((await registrar()).status).toBe(201);
    const cuentas = await leer();
    expect(cuentas).toHaveLength(1);
    expect(cuentas[0].token_verificacion).not.toBe(anterior.token_verificacion);
  });

  it('un registro caducado también libera su nombre de usuario', async () => {
    const otro = `otro_${email}`;
    expect((await registrar({ email: otro })).status).toBe(400);
    await envejecer(25);
    expect((await registrar({ email: otro })).status).toBe(201);
    await db.execute('DELETE FROM Usuario WHERE email = ?', [otro]);
  });

  it('no sustituye una cuenta con el enlace todavía válido', async () => {
    expect((await registrar()).status).toBe(400);
  });

  it('no sustituye una cuenta antigua ya verificada', async () => {
    await verificar((await leer())[0].token_verificacion);
    await envejecer(1000);
    expect((await registrar()).status).toBe(400);
  });
});
