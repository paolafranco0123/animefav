// Validación de los datos de registro, inicio de sesión y perfil.
jest.mock('../src/services/emailService', () => ({ sendVerificationEmail: jest.fn().mockResolvedValue() }));
jest.mock('../src/middleware/rateLimit', () => {
  const pasar = (req, res, next) => next();
  return { apiLimiter: pasar, loginLimiter: pasar, registerLimiter: pasar, guardarAnimeLimiter: pasar, buscarUsuariosLimiter: pasar, seguirLimiter: pasar, crearHiloLimiter: pasar, mensajeForoLimiter: pasar, reportarLimiter: pasar };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `validacion_${Date.now()}@animefav.test`;
const username = `val_${Date.now()}`;
const valido = { nombre: 'Begoña', username, email, password: 'Segura123' };
const registrar = (cambios) => request(app).post('/api/users/register').send({ ...valido, ...cambios });
const manana = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

describe('Validación de usuarios', () => {
  afterEach(() => db.execute('DELETE FROM Usuario WHERE email = ?', [email]));
  afterAll(() => db.end());

  it.each([
    ['nombre de un carácter', { nombre: ' a ' }],
    ['nombre de más de 50 caracteres', { nombre: 'a'.repeat(51) }],
    ['nombre que no es texto', { nombre: { a: 1 } }],
    ['sin nombre de usuario', { username: undefined }],
    ['nombre de usuario de dos caracteres', { username: 'ab' }],
    ['nombre de usuario de más de 20 caracteres', { username: 'a'.repeat(21) }],
    ['nombre de usuario con espacios', { username: 'ana lopez' }],
    ['nombre de usuario con tildes', { username: 'begoña' }],
    ['nombre de usuario con barras', { username: '../admin' }],
    ['nombre de usuario que no es texto', { username: 12345 }],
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

  it('el nombre de usuario se guarda en minúsculas y no se puede repetir', async () => {
    expect((await registrar({ username: ` ${username.toUpperCase()} ` })).status).toBe(201);
    const [[fila]] = await db.execute('SELECT username FROM Usuario WHERE email = ?', [email]);
    expect(fila.username).toBe(username);
    const res = await registrar({ email: `otro_${email}` });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/nombre de usuario/);
  });

  it('en el perfil se cambian el nombre y el nombre de usuario por separado, sin tocar lo demás', async () => {
    const crear = async (correo, usuario) =>
      (await db.execute('INSERT INTO Usuario (nombre, username, email, password, fecha_nacimiento) VALUES (?, ?, ?, ?, ?)', ['Ana', usuario, correo, 'x', '2000-01-31']))[0].insertId;
    const id = await crear(email, username);
    const ocupado = `ocu_${Date.now()}`;
    const otro = await crear(`otro_${email}`, ocupado);
    const token = jwt.sign({ id, rol: 'user' }, process.env.JWT_SECRET);
    const editar = (datos) => request(app).put('/api/users/profile').set('Authorization', `Bearer ${token}`).send(datos);

    expect((await editar({ username: `${username}_2` })).body.user).toMatchObject({ nombre: 'Ana', username: `${username}_2` });
    expect((await editar({ nombre: 'Eva' })).body.user).toMatchObject({ nombre: 'Eva', username: `${username}_2` });
    expect((await editar({ username: ocupado })).status).toBe(400);
    expect((await editar({})).status).toBe(400);
    const [[fila]] = await db.execute("SELECT email, DATE_FORMAT(fecha_nacimiento, '%Y-%m-%d') AS fecha FROM Usuario WHERE id_usuario = ?", [id]);
    expect(fila).toEqual({ email, fecha: '2000-01-31' });
    await db.execute('DELETE FROM Usuario WHERE id_usuario = ?', [otro]);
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
