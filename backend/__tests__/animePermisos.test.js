// Solo un administrador puede crear, editar o borrar animes del catálogo.
const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const db = require('../src/config/database');

const ids = {};
const email = (rol) => `permisos_${rol}@animefav.test`;
const cabecera = (rol) => `Bearer ${jwt.sign({ id: ids[rol], rol }, process.env.JWT_SECRET, { expiresIn: '5m' })}`;

const datos = {
  titulo: 'Anime de prueba (permisos)',
  descripcion: 'Texto',
  fecha_estreno: '2026-01-01',
  num_episodios: 12,
  edad_recomendada: 'PG-13',
  imagen_portada: '',
  mal_id: null,
};

describe('Permisos de escritura en /api/animes', () => {
  let id;

  const buscar = async (animeId) => {
    const [filas] = await db.execute('SELECT titulo FROM Anime WHERE id_anime = ?', [animeId]);
    return filas[0];
  };

  beforeAll(async () => {
    for (const rol of ['user', 'admin']) {
      const [res] = await db.execute(
        'INSERT INTO Usuario (nombre, email, password, rol) VALUES (?, ?, ?, ?)',
        ['Prueba', email(rol), 'x', rol]
      );
      ids[rol] = res.insertId;
    }
  });

  beforeEach(async () => {
    const [res] = await db.execute('INSERT INTO Anime (titulo) VALUES (?)', [datos.titulo]);
    id = res.insertId;
  });

  afterEach(async () => {
    await db.execute('DELETE FROM Anime WHERE titulo IN (?, ?)', [datos.titulo, 'Editado']);
  });

  afterAll(async () => {
    await db.execute('DELETE FROM Usuario WHERE email IN (?, ?)', [email('user'), email('admin')]);
    await db.end();
  });

  const peticiones = [
    ['POST', () => request(app).post('/api/animes').send(datos), 201],
    ['PUT', () => request(app).put(`/api/animes/${id}`).send({ ...datos, titulo: 'Editado' }), 200],
    ['DELETE', () => request(app).delete(`/api/animes/${id}`), 200],
  ];

  describe.each(peticiones)('%s', (_metodo, enviar, codigoAdmin) => {
    it('sin sesión devuelve 401', async () => {
      expect((await enviar()).status).toBe(401);
    });

    it('con un usuario normal devuelve 403 y no cambia nada', async () => {
      const res = await enviar().set('Authorization', cabecera('user'));
      expect(res.status).toBe(403);
      expect(await buscar(id)).toEqual({ titulo: datos.titulo });
    });

    it('con un administrador funciona', async () => {
      const res = await enviar().set('Authorization', cabecera('admin'));
      expect(res.status).toBe(codigoAdmin);
    });
  });

  it('cualquiera puede seguir consultando un anime', async () => {
    expect((await request(app).get(`/api/animes/${id}`)).status).toBe(200);
  });
});
