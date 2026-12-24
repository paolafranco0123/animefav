// Subida de avatares con el SDK real de Cloudinary contra un servidor local simulado.
const http = require('http');

// El SDK solo habla HTTPS: en el test se redirige al servidor local por HTTP.
jest.mock('https', () => ({
  ...jest.requireActual('https'),
  request: (opciones, cb) => jest.requireActual('http').request({ ...opciones, agent: undefined }, cb),
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');
const User = require('../src/models/User');
const { cloudinary } = require('../src/config/cloudinary');

const token = jwt.sign({ id: 1, rol: 'user' }, process.env.JWT_SECRET);
const MB = 1024 * 1024;

const subir = (contenido, opciones, campo = 'avatar') =>
  request(app)
    .post('/api/users/avatar/upload')
    .set('Authorization', `Bearer ${token}`)
    .attach(campo, contenido, opciones);

const URL_AVATAR = 'https://res.cloudinary.test/avatar.png';
let peticiones;
let falloCloudinary;

const servidor = http.createServer((req, res) => {
  const partes = [];
  req.on('data', (parte) => partes.push(parte));
  req.on('end', () => {
    const cuerpo = Buffer.concat(partes);
    peticiones.push({ ruta: req.url, texto: cuerpo.subarray(0, 3000).toString('latin1') });
    res.setHeader('Content-Type', 'application/json');
    if (falloCloudinary) {
      res.statusCode = 400;
      return res.end(JSON.stringify({ error: { message: 'Invalid image file' } }));
    }
    res.end(JSON.stringify({ secure_url: URL_AVATAR, public_id: 'animefav/avatars/x', bytes: 1, result: 'ok' }));
  });
});

describe('POST /api/users/avatar/upload', () => {
  beforeAll(async () => {
    await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
    cloudinary.config({ upload_prefix: `http://127.0.0.1:${servidor.address().port}` });
  });

  beforeEach(() => {
    peticiones = [];
    falloCloudinary = false;
    jest.spyOn(User, 'updateAvatar').mockResolvedValue(1);
    jest.spyOn(User, 'findById').mockResolvedValue({ id_usuario: 1 });
  });

  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => {
    servidor.close();
    await db.end();
  });

  it('sube la imagen a Cloudinary con las opciones del avatar y guarda su URL', async () => {
    const res = await subir(Buffer.from('contenido'), { filename: 'a.png', contentType: 'image/png' });

    expect(res.status).toBe(200);
    expect(res.body.avatar).toBe(URL_AVATAR);
    expect(User.updateAvatar).toHaveBeenCalledWith(1, URL_AVATAR);
    expect(peticiones).toHaveLength(1);
    expect(peticiones[0].ruta).toMatch(/\/image\/upload$/);
    for (const opcion of ['animefav/avatars', 'jpg,jpeg,png,webp', 'c_fill,h_200,w_200', 'contenido']) {
      expect(peticiones[0].texto).toContain(opcion);
    }
  });

  it('si Cloudinary rechaza la imagen responde con error y no cambia el avatar', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    falloCloudinary = true;
    const res = await subir(Buffer.from('x'), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(500);
    expect(User.updateAvatar).not.toHaveBeenCalled();
  });

  it('acepta una imagen de hasta 10 MB', async () => {
    const res = await subir(Buffer.alloc(10 * MB), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
  });

  it('rechaza con 413 una imagen de más de 10 MB', async () => {
    const res = await subir(Buffer.alloc(10 * MB + 1), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(413);
    expect(res.body.error).toMatch(/10 MB/);
    expect(User.updateAvatar).not.toHaveBeenCalled();
    // Si llegó a subirse algo, se borra de Cloudinary.
    const contar = (accion) => peticiones.filter((p) => p.ruta.endsWith(accion)).length;
    expect(contar('/destroy')).toBe(contar('/upload'));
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
