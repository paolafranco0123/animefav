// Si no se puede enviar el correo de verificación, la cuenta no debe quedar bloqueada.
const mockEnviarResend = jest.fn();
jest.mock('resend', () => ({
  Resend: jest.fn(() => ({ emails: { send: mockEnviarResend } })),
}));
jest.mock('../src/services/emailService', () => ({ sendVerificationEmail: jest.fn() }));

const request = require('supertest');
const app = require('../src/app');
const db = require('../src/config/database');
const { sendVerificationEmail } = require('../src/services/emailService');

const email = `correo_${Date.now()}@animefav.test`;
const registrar = () =>
  request(app).post('/api/users/register').send({ nombre: 'Prueba', username: `cor_${Date.now()}`, email, password: 'PasswordSeguro123' });

describe('Registro cuando falla el correo', () => {
  let errores;
  beforeEach(() => { errores = jest.spyOn(console, 'error').mockImplementation(() => {}); });

  afterEach(async () => {
    errores.mockRestore();
    await db.execute('DELETE FROM Usuario WHERE email = ?', [email]);
  });

  afterAll(() => db.end());

  it('responde 503, no deja la cuenta creada y permite volver a registrarse', async () => {
    sendVerificationEmail.mockRejectedValueOnce(new Error('SMTP caído'));

    const res = await registrar();
    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/correo/i);

    const [filas] = await db.execute('SELECT id_usuario FROM Usuario WHERE email = ?', [email]);
    expect(filas).toHaveLength(0);

    sendVerificationEmail.mockResolvedValueOnce();
    expect((await registrar()).status).toBe(201);
  });

  it('en producción detecta los errores que devuelve Resend', async () => {
    const entorno = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    let servicio;
    jest.isolateModules(() => {
      servicio = jest.requireActual('../src/services/emailService');
    });
    process.env.NODE_ENV = entorno;

    mockEnviarResend.mockResolvedValueOnce({ data: null, error: { message: 'dominio no verificado' } });
    await expect(servicio.sendVerificationEmail(email, 'Prueba', 'abc')).rejects.toThrow('dominio no verificado');

    mockEnviarResend.mockResolvedValueOnce({ data: { id: '1' }, error: null });
    await expect(servicio.sendVerificationEmail(email, 'Prueba', 'abc')).resolves.toBeUndefined();
  });
});
