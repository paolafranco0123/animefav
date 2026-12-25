// Validación de los datos de registro, inicio de sesión y perfil.
jest.mock('../src/services/emailService', () => ({ sendVerificationEmail: jest.fn().mockResolvedValue() }));
jest.mock('../src/middleware/rateLimit', () => {
  const pasar = (req, res, next) => next();
  return { apiLimiter: pasar, loginLimiter: pasar, registerLimiter: pasar, anilistLimiter: pasar, guardarAnimeLimiter: pasar };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `validacion_${Date.now()}@animefav.test`;
const valido = { nombre: 'Begoña', email, password: 'Segura123' };
const registrar = (cambios) => request(app).post('/api/users/register').send({ ...valido, ...cambios });
const manana = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

describe('Validación de usuarios', () => {
  afterEach(() => db.execute('DELETE FROM Usuario WHERE email = ?', [email]));
  afterAll(() => db.end());

  it.each([
    ['nombre de un carácter', { nombre: ' a ' }],
    ['nombre de más de 50 caracteres', { nombre: 'a'.repeat(51) }],
    ['nombre que no es texto', { nombre: { a: 1 } }],
    ['email sin formato', { email: 'no-es-un-email' }],
    ['email que no es texto', { email: ['a@b.com'] }],
    ['contraseña de 7 caracteres', { password: '1234567' }],
    ['contraseña numérica', { password: 12345678 }],
    ['contraseña de más de 72 bytes', { password: 'ñ'.repeat(37) }],
    ['fecha de nacimiento mal escrita', { fecha_nacimiento: 'null' }],
    ['fecha de nacimiento inexistente', { fecha_nacimiento: '2000-02-31' }],
    ['fecha de nacimiento futura', { fecha_nacimiento: manana }],
  ])('el registro rechaza con 400: %s', async (_caso, cambios) => {
    const res = await registrar(cambios);
    expect(res.status).toBe(400);
    expect(typeof res.body.error).toBe('string');
  });

  it.each([
    ['sin fecha', {}],
    ['con la fecha vacía', { fecha_nacimiento: '' }],
    ['con una fecha válida', { fecha_nacimiento: '2000-02-29' }],
  ])('el registro acepta datos correctos %s', async (_caso, cambios) => {
    expect((await registrar(cambios)).status).toBe(201);
  });

  it('guarda el nombre y el email sin espacios alrededor', async () => {
    await registrar({ nombre: '  Begoña  ', email: ` ${email} ` });
    const [filas] = await db.execute('SELECT nombre FROM Usuario WHERE email = ?', [email]);
    expect(filas).toEqual([{ nombre: 'Begoña' }]);
  });

  it('el login rechaza con 400 una contraseña que no es texto', async () => {
    const res = await request(app).post('/api/users/login').send({ email, password: 123 });
    expect(res.status).toBe(400);
  });

  it('el perfil rechaza con 400 un nombre que no es texto', async () => {
    const token = jwt.sign({ id: 1, rol: 'user' }, process.env.JWT_SECRET);
    const res = await request(app).put('/api/users/profile').set('Authorization', `Bearer ${token}`).send({ nombre: 12345 });
    expect(res.status).toBe(400);
  });
});
