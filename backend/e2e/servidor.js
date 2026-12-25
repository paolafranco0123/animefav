// Backend para los tests de extremo a extremo: la aplicación real contra animefav_test,
// con los servicios externos simulados. Se arranca con scripts/test-e2e.sh.
const BD = 'animefav_test';
if (process.env.NODE_ENV !== 'test' || process.env.DB_NAME !== BD) {
  console.error(`❌ Los tests E2E solo pueden usar ${BD} con NODE_ENV=test (DB_NAME="${process.env.DB_NAME}").`);
  process.exit(1);
}

const express = require('express');
const { instalar, correos, subidas } = require('./simulaciones');

const DOMINIO = '@e2e.animefav.test';
const ID_MINIMO = 2100000000; // los animes inventados de frontend/e2e/anilist.js

async function main() {
  await instalar();
  const app = require('../src/app');
  const db = require('../src/config/database');
  const redis = require('../src/config/redis');
  const User = require('../src/models/User');

  const [[{ bd }]] = await db.query('SELECT DATABASE() AS bd');
  if (bd !== BD) throw new Error(`Conectado a "${bd}" en vez de a ${BD}`);

  const limpiar = async () => {
    await db.execute('DELETE FROM Usuario WHERE email LIKE ?', [`%${DOMINIO}`]);
    await db.execute('DELETE FROM Anime WHERE anilist_id > ?', [ID_MINIMO]);
  };
  await limpiar();

  // Lo que los tests necesitan ver o preparar por fuera de la web.
  const control = express();
  control.use(express.json());
  control.get('/salud', (req, res) => res.json({ bd, redis: redis.isReady }));
  control.get('/correos', (req, res) => res.json(correos.filter((correo) => correo.to === req.query.para)));
  control.get('/subidas', (req, res) => res.json(subidas));
  control.post('/usuarios', async (req, res) => {
    const { nombre, username, email, password, rol = 'user', minutosDesdeRegistro = 60 } = req.body;
    if (!email.endsWith(DOMINIO)) return res.status(400).json({ error: `El email debe terminar en ${DOMINIO}` });
    const { userId } = await User.create({ nombre, username, email, password });
    await db.execute(
      'UPDATE Usuario SET email_verificado = 1, token_verificacion = NULL, rol = ?, fecha_registro = NOW() - INTERVAL ? MINUTE WHERE id_usuario = ?',
      [rol, minutosDesdeRegistro, userId]
    );
    res.status(201).json({ id: userId });
  });
  control.delete('/datos', async (req, res) => {
    await limpiar();
    res.status(204).end();
  });

  app.listen(process.env.PORT, () => console.log(`✅ Backend E2E en el puerto ${process.env.PORT}, base de datos ${bd}`));
  control.listen(process.env.E2E_CONTROL_PORT, () => console.log(`✅ Control E2E en el puerto ${process.env.E2E_CONTROL_PORT}`));
}

main().catch((error) => {
  console.error('❌ No se pudo arrancar el backend E2E:', error);
  process.exit(1);
});
