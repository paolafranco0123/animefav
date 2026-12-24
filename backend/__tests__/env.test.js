// Tests unitarios de la validación de variables de entorno al arrancar.
const { validateEnv } = require('../src/config/env');

const ENTORNO_VALIDO = {
  NODE_ENV: 'test',
  PORT: '3000',
  DATABASE_URL: 'mysql://u:p@localhost:3306/db',
  DB_HOST: 'localhost',
  DB_USER: 'u',
  DB_PASS: 'p',
  DB_NAME: 'db',
  JWT_SECRET: 'x'.repeat(32),
  REDIS_HOST: 'localhost',
  REDIS_PORT: '6379',
  FRONTEND_URL: 'http://localhost:3000',
  CLOUDINARY_CLOUD_NAME: 'dummy',
  CLOUDINARY_API_KEY: 'dummy',
  CLOUDINARY_API_SECRET: 'dummy',
  MAIL_HOST: 'localhost',
  MAIL_PORT: '2525',
  MAIL_USER: 'dummy',
  MAIL_PASS: 'dummy',
};

describe('validateEnv: JWT_SECRET', () => {
  const entornoOriginal = process.env;

  beforeEach(() => {
    process.env = { ...ENTORNO_VALIDO };
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(process, 'exit').mockImplementation((code) => {
      throw new Error(`exit ${code}`);
    });
  });

  afterEach(() => {
    process.env = entornoOriginal;
    jest.restoreAllMocks();
  });

  it('no arranca si JWT_SECRET tiene menos de 32 caracteres', () => {
    process.env.JWT_SECRET = 'x'.repeat(31);
    expect(() => validateEnv()).toThrow('exit 1');
  });

  it('arranca si JWT_SECRET tiene 32 caracteres', () => {
    expect(() => validateEnv()).not.toThrow();
  });
});
