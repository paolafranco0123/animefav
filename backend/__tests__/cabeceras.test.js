// Solo nuestra web puede llamar a la API desde un navegador, y las respuestas llevan cabeceras de seguridad.
const request = require('supertest');
const app = require('../src/app');
const db = require('../src/config/database');

describe('CORS y cabeceras de seguridad', () => {
  afterAll(() => db.end());
  const desde = (origen) => request(app).get('/').set('Origin', origen);

  it('permite el origen de la web', async () => {
    const res = await desde(process.env.FRONTEND_URL);
    expect(res.headers['access-control-allow-origin']).toBe(process.env.FRONTEND_URL);
  });

  it('no permite otros orígenes', async () => {
    const res = await desde('https://malo.test');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('permite a la web enviar el token y usar PATCH', async () => {
    const res = await request(app)
      .options('/api/listas/1')
      .set('Origin', process.env.FRONTEND_URL)
      .set('Access-Control-Request-Method', 'PATCH')
      .set('Access-Control-Request-Headers', 'authorization,content-type');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-methods']).toContain('PATCH');
    expect(res.headers['access-control-allow-headers']).toContain('authorization');
  });

  it('añade cabeceras de seguridad y no anuncia Express', async () => {
    const { headers } = await request(app).get('/');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['content-security-policy']).toBeDefined();
    expect(headers['x-powered-by']).toBeUndefined();
  });
});
