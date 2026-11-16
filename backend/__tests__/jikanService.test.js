// Tests unitarios de la caché con respaldo de JikanService.
// Se simulan Redis y Jikan, así que no necesitan internet ni base de datos.

const mockStore = new Map();
jest.mock('../src/config/redis', () => ({
  get: jest.fn(async (key) => (mockStore.has(key) ? mockStore.get(key) : null)),
  setEx: jest.fn(async (key, _ttl, value) => { mockStore.set(key, value); }),
}));

const mockGet = jest.fn();
jest.mock('axios', () => ({ create: () => ({ get: (...args) => mockGet(...args) }) }));

const JikanService = require('../src/services/jikanService');
const { JikanUnavailableError } = require('../src/services/jikanService');

const timeout = () => Object.assign(new Error('timeout of 8000ms exceeded'), { code: 'ECONNABORTED' });

describe('JikanService: caché con respaldo', () => {
  beforeEach(() => {
    mockStore.clear();
    mockGet.mockReset();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('llama a Jikan y guarda el resultado en caché', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ mal_id: 1 }], pagination: {} } });

    const res = await JikanService.getTopAnime(1, 25);

    expect(res.data[0].mal_id).toBe(1);
    expect(mockGet).toHaveBeenCalledTimes(1);
    expect(mockStore.has('jikan:top:1:25')).toBe(true);
    expect(mockStore.has('stale:jikan:top:1:25')).toBe(true);
  });

  it('no vuelve a llamar a Jikan si el dato está en caché', async () => {
    mockGet.mockResolvedValue({ data: { data: [{ mal_id: 1 }] } });

    await JikanService.getTopAnime(1, 25);
    await JikanService.getTopAnime(1, 25);

    expect(mockGet).toHaveBeenCalledTimes(1);
  });

  it('si Jikan está caído, devuelve la copia de respaldo', async () => {
    mockStore.set('stale:jikan:characters:20', JSON.stringify([{ character: { name: 'Naruto' } }]));
    mockGet.mockRejectedValue(timeout());

    const personajes = await JikanService.getCharacters(20);

    expect(personajes[0].character.name).toBe('Naruto');
  });

  it('si Jikan está caído y no hay respaldo, lanza un error 503', async () => {
    mockGet.mockRejectedValue(timeout());

    await expect(JikanService.searchAnime('shingeki')).rejects.toMatchObject({
      name: 'JikanUnavailableError',
      status: 503,
    });
  });

  it('si Jikan devuelve 429, lanza un error 429', async () => {
    mockGet.mockRejectedValue(Object.assign(new Error('Too Many Requests'), { response: { status: 429 } }));

    await expect(JikanService.getGenres()).rejects.toBeInstanceOf(JikanUnavailableError);
    await expect(JikanService.getGenres()).rejects.toMatchObject({ status: 429 });
  });

  it('búsquedas con filtros distintos usan claves de caché distintas', async () => {
    mockGet.mockResolvedValue({ data: { data: [] } });

    await JikanService.searchAnime('naruto', 1, 25, { type: 'tv' });
    await JikanService.searchAnime('naruto', 1, 25, { type: 'movie' });

    expect(mockGet).toHaveBeenCalledTimes(2);
  });
});
