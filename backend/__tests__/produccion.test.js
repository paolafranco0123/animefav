// Configuración de producción. No se conecta a ningún servicio ni envía correos.
const mockQuery = jest.fn();
jest.mock('../src/config/database', () => ({ query: mockQuery }));

const { validateEnv } = require('../src/config/env');
const { pendientes, urlPrisma } = require('../src/scripts/migrar');

const entornoOriginal = process.env;
beforeEach(() => {
  process.env = {
    ...entornoOriginal,
    NODE_ENV: 'production', PORT: '10000', DATABASE_URL: 'mysql://u:p@h:4000/db',
    DB_HOST: 'h', DB_USER: 'u', DB_PASS: 'p', DB_NAME: 'db', JWT_SECRET: 'x'.repeat(32),
    REDIS_HOST: 'h', REDIS_PORT: '6379', FRONTEND_URL: 'https://web.test',
    CLOUDINARY_CLOUD_NAME: 'd', CLOUDINARY_API_KEY: 'd', CLOUDINARY_API_SECRET: 'd',
    BREVO_API_KEY: 'clave', EMAIL_FROM: 'yo@web.test',
  };
  delete process.env.RESEND_API_KEY;
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
  jest.spyOn(process, 'exit').mockImplementation((codigo) => { throw new Error(`exit ${codigo}`); });
});
afterEach(() => {
  process.env = entornoOriginal;
  jest.restoreAllMocks();
});

describe('variables de entorno en producción', () => {
  it('quita la barra final de FRONTEND_URL', () => {
    process.env.FRONTEND_URL = 'https://web.test/';
    validateEnv();
    expect(process.env.FRONTEND_URL).toBe('https://web.test');
  });

  it.each(['http://web.test', 'web.test', 'https://web.test/login'])('no arranca con FRONTEND_URL=%s', (url) => {
    process.env.FRONTEND_URL = url;
    expect(() => validateEnv()).toThrow('exit 1');
  });

  it('exige Brevo con su remitente, o Resend', () => {
    delete process.env.EMAIL_FROM;
    expect(() => validateEnv()).toThrow('exit 1');
    delete process.env.BREVO_API_KEY;
    expect(() => validateEnv()).toThrow('exit 1');
    process.env.RESEND_API_KEY = 'clave';
    expect(() => validateEnv()).not.toThrow();
  });
});

describe('correo con Brevo', () => {
  const cargar = () => {
    let servicio;
    jest.isolateModules(() => { servicio = require('../src/services/emailService'); });
    return servicio;
  };

  it('envía el enlace de verificación desde el remitente configurado', async () => {
    const peticion = jest.spyOn(global, 'fetch').mockResolvedValue({ ok: true });
    await cargar().sendVerificationEmail('ana@web.test', 'Ana', 'abc');

    const [url, { headers, body }] = peticion.mock.calls[0];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(headers['api-key']).toBe('clave');
    expect(JSON.parse(body)).toMatchObject({ sender: { email: 'yo@web.test' }, to: [{ email: 'ana@web.test' }] });
    expect(JSON.parse(body).htmlContent).toContain('https://web.test/verify?token=abc');
  });

  it('falla si Brevo rechaza el envío', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue({ ok: false, status: 401, text: async () => 'unauthorized' });
    await expect(cargar().sendVerificationEmail('ana@web.test', 'Ana', 'abc')).rejects.toThrow('Brevo: 401');
  });
});

describe('migraciones al arrancar', () => {
  it('en una base de datos nueva están todas pendientes', async () => {
    mockQuery.mockRejectedValueOnce(Object.assign(new Error(), { code: 'ER_NO_SUCH_TABLE' }));
    expect(await pendientes()).toEqual(expect.arrayContaining(['0_init', '1_anilist_id']));
  });

  it('solo devuelve las que faltan', async () => {
    mockQuery.mockResolvedValueOnce([[{ migration_name: '0_init' }]]);
    const lista = await pendientes();
    expect(lista).toContain('1_anilist_id');
    expect(lista).not.toContain('0_init');
  });

  it('no confunde un fallo de conexión con una base de datos nueva', async () => {
    mockQuery.mockRejectedValueOnce(Object.assign(new Error('sin conexión'), { code: 'ECONNREFUSED' }));
    await expect(pendientes()).rejects.toThrow('sin conexión');
  });

  it('monta la dirección de Prisma con cifrado y escapando la contraseña', () => {
    delete process.env.DATABASE_URL;
    Object.assign(process.env, { DB_USER: 'abc.root', DB_PASS: 'a/b@c', DB_PORT: '4000', DB_SSL: 'true' });
    expect(urlPrisma()).toBe('mysql://abc.root:a%2Fb%40c@h:4000/db?sslaccept=strict');
  });
});
