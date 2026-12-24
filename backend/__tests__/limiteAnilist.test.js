// Límite de peticiones a AniList, con Redis real y claves propias de los tests.
const redis = require('../src/config/redis');
const { pedirTurno, pausar, LIMITE } = require('../src/services/limiteAnilist');

const limpiar = () => redis.del(['test:anilist:limite', 'test:anilist:pausa']);
const pedirVarios = async (n) =>
  (await Promise.all(Array.from({ length: n }, () => pedirTurno()))).filter(Boolean).length;

describe('Límite de peticiones a AniList', () => {
  beforeAll(async () => {
    while (!redis.isReady) await new Promise((r) => setTimeout(r, 20));
  });
  beforeEach(limpiar);
  afterAll(limpiar);

  it('no concede más de 25 turnos por minuto aunque lleguen a la vez', async () => {
    expect(LIMITE).toBe(25);
    expect(await pedirVarios(40)).toBe(25);
  });

  it('no concede turnos durante la pausa que pide AniList', async () => {
    await pausar('30');
    expect(await pedirTurno()).toBe(false);
  });

  it('si la pausa es corta, espera y concede el turno', async () => {
    await pausar('1');
    const inicio = Date.now();
    expect(await pedirTurno()).toBe(true);
    expect(Date.now() - inicio).toBeGreaterThanOrEqual(900);
  });

  it('sin Redis sigue limitando en memoria', async () => {
    const fallo = jest.spyOn(redis, 'eval').mockRejectedValue(new Error('Redis caído'));
    expect(await pedirVarios(40)).toBe(25);
    fallo.mockRestore();
  });
});
