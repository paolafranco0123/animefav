// Las peticiones mal formadas son un error del cliente (4xx), no del servidor.
const request = require('supertest');
const app = require('../src/app');
const db = require('../src/config/database');

describe('Peticiones mal formadas', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => db.end());

  const enviar = (cuerpo) =>
    request(app).post('/api/users/login').set('Content-Type', 'application/json').send(cuerpo);

  it('un JSON mal formado devuelve 400', async () => {
    const res = await enviar('{mal');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('La petición no es válida');
    expect(console.error).not.toHaveBeenCalled();
  });

  it('un cuerpo demasiado grande devuelve 413', async () => {
    const res = await enviar(JSON.stringify({ email: 'a'.repeat(200 * 1024) }));
    expect(res.status).toBe(413);
    expect(res.body.error).toBe('La petición es demasiado grande');
  });

  it('una URL mal codificada devuelve 400', async () => {
    expect((await request(app).get('/api/animes/%E0%A4%A')).status).toBe(400);
  });
});
