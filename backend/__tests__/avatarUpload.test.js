// Límites de la subida de avatares. Cloudinary se sustituye por memoria: no se sube nada.
jest.mock('multer-storage-cloudinary', () => ({
  CloudinaryStorage: jest.fn(() => require('multer').memoryStorage()),
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');
const User = require('../src/models/User');

const token = jwt.sign({ id: 1, rol: 'user' }, process.env.JWT_SECRET);
const MB = 1024 * 1024;

const subir = (contenido, opciones, campo = 'avatar') =>
  request(app)
    .post('/api/users/avatar/upload')
    .set('Authorization', `Bearer ${token}`)
    .attach(campo, contenido, opciones);

describe('POST /api/users/avatar/upload', () => {
  beforeEach(() => {
    jest.spyOn(User, 'updateAvatar').mockResolvedValue(1);
    jest.spyOn(User, 'findById').mockResolvedValue({ id_usuario: 1 });
  });

  afterEach(() => jest.restoreAllMocks());
  afterAll(() => db.end());

  it('acepta una imagen de hasta 10 MB', async () => {
    const res = await subir(Buffer.alloc(10 * MB), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
  });

  it('rechaza con 413 una imagen de más de 10 MB', async () => {
    const res = await subir(Buffer.alloc(10 * MB + 1), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(413);
    expect(res.body.error).toMatch(/10 MB/);
    expect(User.updateAvatar).not.toHaveBeenCalled();
  });

  it.each(['image/svg+xml', 'application/pdf', 'text/html'])('rechaza con 415 el tipo %s', async (contentType) => {
    const res = await subir(Buffer.from('x'), { filename: 'a', contentType });
    expect(res.status).toBe(415);
    expect(User.updateAvatar).not.toHaveBeenCalled();
  });

  it('rechaza con 400 un campo de archivo inesperado', async () => {
    const res = await subir(Buffer.from('x'), { filename: 'a.png', contentType: 'image/png' }, 'otro');
    expect(res.status).toBe(400);
  });
});
