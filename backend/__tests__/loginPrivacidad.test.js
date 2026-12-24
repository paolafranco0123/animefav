// El login no debe revelar si una cuenta existe o está sin verificar.
const bcrypt = require('bcrypt');
const request = require('supertest');
const app = require('../src/app');
const db = require('../src/config/database');

const email = `login_${Date.now()}@animefav.test`;
const entrar = (correo, password) => request(app).post('/api/users/login').send({ email: correo, password });

describe('Privacidad del login', () => {
  beforeAll(async () => {
    await db.execute('INSERT INTO Usuario (nombre, email, password) VALUES (?, ?, ?)', [
      'Prueba',
      email,
      await bcrypt.hash('Correcta123', 10),
    ]);
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    await db.execute('DELETE FROM Usuario WHERE email = ?', [email]);
    await db.end();
  });

  it('con la contraseña incorrecta responde igual exista o no la cuenta', async () => {
    const existente = await entrar(email, 'Incorrecta123');
    const inexistente = await entrar(`no_${email}`, 'Incorrecta123');
    expect(existente.status).toBe(401);
    expect([existente.status, existente.body]).toEqual([inexistente.status, inexistente.body]);
  });

  it('comprueba una contraseña aunque la cuenta no exista, para tardar lo mismo', async () => {
    const comparar = jest.spyOn(bcrypt, 'compare');
    await entrar(`no_${email}`, 'Incorrecta123');
    expect(comparar).toHaveBeenCalledTimes(1);
  });

  it('solo avisa de que falta verificar el email si la contraseña es correcta', async () => {
    expect((await entrar(email, 'Correcta123')).status).toBe(403);
  });
});
