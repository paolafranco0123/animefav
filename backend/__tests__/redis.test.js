// Comprueba que el cliente de Redis usa la contraseña configurada (createClient simulado).
const mockCreateClient = jest.fn(() => ({
  on: jest.fn(),
  connect: jest.fn().mockResolvedValue(),
}));
jest.mock('redis', () => ({ createClient: mockCreateClient }));

describe('config/redis', () => {
  const original = process.env.REDIS_PASSWORD;

  beforeEach(() => {
    jest.resetModules();
    mockCreateClient.mockClear();
  });

  afterEach(() => {
    if (original === undefined) delete process.env.REDIS_PASSWORD;
    else process.env.REDIS_PASSWORD = original;
  });

  it('se conecta con la contraseña de REDIS_PASSWORD', () => {
    process.env.REDIS_PASSWORD = 'clave-de-prueba';
    require('../src/config/redis');
    expect(mockCreateClient.mock.calls[0][0].password).toBe('clave-de-prueba');
  });

  it('se conecta sin contraseña si REDIS_PASSWORD no está definida', () => {
    delete process.env.REDIS_PASSWORD;
    require('../src/config/redis');
    expect(mockCreateClient.mock.calls[0][0].password).toBeUndefined();
  });
});
