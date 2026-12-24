// El rol de administrador se comprueba en la base de datos, no en el token.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `admin_auth_${Date.now()}@animefav.test`;

describe('Acceso a /api/admin', () => {
  let id;

  const pedir = (rolDelToken) =>
    request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${jwt.sign({ id, rol: rolDelToken }, process.env.JWT_SECRET)}`);

  const crearUsuario = async (rol) => {
    const [res] = await db.execute(
      'INSERT INTO Usuario (nombre, email, password, rol) VALUES (?, ?, ?, ?)',
      ['Prueba', email, 'x', rol]
    );
    id = res.insertId;
  };

  afterEach(async () => {
    jest.restoreAllMocks();
    await db.execute('DELETE FROM Usuario WHERE email = ?', [email]);
  });

  afterAll(async () => {
    await db.end();
  });

  it('permite entrar a un administrador', async () => {
    await crearUsuario('admin');
    expect((await pedir('admin')).status).toBe(200);
  });

  it('rechaza con 403 a un administrador degradado aunque su token diga admin', async () => {
    await crearUsuario('user');
    expect((await pedir('admin')).status).toBe(403);
  });

  it('rechaza con 401 a un administrador cuya cuenta se ha borrado', async () => {
    await crearUsuario('admin');
    await db.execute('DELETE FROM Usuario WHERE id_usuario = ?', [id]);
    expect((await pedir('admin')).status).toBe(401);
  });

  it('permite entrar a un usuario recién ascendido sin volver a iniciar sesión', async () => {
    await crearUsuario('admin');
    expect((await pedir('user')).status).toBe(200);
  });

  it('no deja pasar si falla la base de datos', async () => {
    await crearUsuario('admin');
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(db, 'execute').mockRejectedValueOnce(new Error('BD caída'));
    const res = await pedir('admin');
    expect(res.status).toBe(500);
    expect(res.body.error).toBe('Error al comprobar permisos');
  });
});
