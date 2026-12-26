// Crea la cuenta demo o la devuelve a su estado inicial. Lo ejecuta cada día .github/workflows/demo.yml.
// En local: docker compose exec backend node src/scripts/reiniciarDemo.js
const bcrypt = require('bcrypt');
const db = require('../config/database');
const Anime = require('../models/Anime');
const Lista = require('../models/Lista');

// Es pública a propósito (sale en el README). Lo que protege la web son los límites del rol demo.
// El dominio .example está reservado: nadie puede recibir correo en esa dirección.
const DEMO = { nombre: 'Demo', username: 'demo_animefav', email: 'demo@animefav.example', password: 'DemoAnimeFav2026' };

const PORTADAS = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/large';
const ANIMES = {
  bebop: [1, 'Cowboy Bebop', 'bx1-GCsPm7waJ4kS.png'],
  onePiece: [21, 'ONE PIECE', 'bx21-ELSYx3yMPcKM.jpg'],
  bleach: [269, 'BLEACH', 'bx269-d2GmRkJbMopq.png'],
  deathNote: [1535, 'DEATH NOTE', 'bx1535-kUgkcrfOrkUM.jpg'],
  fullmetal: [5114, 'Hagane no Renkinjutsushi: FULLMETAL ALCHEMIST', 'bx5114-nSWCgQlmOMtj.jpg'],
  hunter: [11061, 'HUNTER×HUNTER (2011)', 'bx11061-y5gsT1hoHuHw.png'],
  sao: [11757, 'Sword Art Online', 'bx11757-SxYDUzdr9rh2.jpg'],
  haikyuu: [20464, 'Haikyuu!!', 'bx20464-ooZUyBe4ptp9.png'],
  mob: [21507, 'Mob Psycho 100', 'bx21507-6YUSbh2m0N1p.jpg'],
  vinland: [101348, 'VINLAND SAGA', 'bx101348-2fhDFPCuMNiz.jpg'],
  spy: [140960, 'SPY×FAMILY', 'bx140960-Kb6R5nYQfjmP.jpg'],
  frieren: [154587, 'Sousou no Frieren', 'bx154587-qQTzQnEJJ3oB.jpg'],
};
const EN_FAMILIA = 'Para ver en familia';
// Episodios vistos de cada anime
const LISTAS = {
  Watching: { frieren: 14, onePiece: 312, hunter: 58 },
  Completed: { fullmetal: 64, deathNote: 37, bebop: 26 },
  'On-Hold': { bleach: 109 },
  Dropped: { sao: 10 },
  'Plan to Watch': { vinland: 0, mob: 0 },
  [EN_FAMILIA]: { spy: 5, haikyuu: 0 },
};
const PUNTUACIONES = { fullmetal: 10, frieren: 10, hunter: 9, deathNote: 9, bebop: 8, onePiece: 8, bleach: 7, sao: 5 };
const FAVORITOS = [
  ['anime', ANIMES.frieren[0], ANIMES.frieren[1], `${PORTADAS}/${ANIMES.frieren[2]}`],
  ['personaje', 176754, 'Frieren', 'https://s4.anilist.co/file/anilistcdn/character/large/b176754-PCnpqIOkjhFk.png'],
];

const SIN_USAR = ['Lista_Anime', 'Puntuacion', 'Resenia', 'Foro_Hilo', 'Recomendacion']
  .map((tabla) => `NOT EXISTS (SELECT 1 FROM ${tabla} t WHERE t.id_anime = Anime.id_anime)`)
  .join(' AND ');

async function guardarCuenta(conexion) {
  const { nombre, username, email } = DEMO;
  const password = await bcrypt.hash(DEMO.password, 10);
  // Conserva el ID si ya existe: las sesiones abiertas siguen funcionando.
  await conexion.execute(
    `INSERT INTO Usuario (nombre, username, email, password, email_verificado, rol) VALUES (?, ?, ?, ?, TRUE, 'demo')
     ON DUPLICATE KEY UPDATE id_usuario = id_usuario`,
    [nombre, username, email, password]
  );
  const [[cuenta]] = await conexion.execute('SELECT id_usuario FROM Usuario WHERE email = ? FOR UPDATE', [email]);
  if (!cuenta) throw new Error(`El nombre de usuario ${username} ya lo tiene otra cuenta`);
  await conexion.execute(
    `UPDATE Usuario SET nombre = ?, username = ?, password = ?, email_verificado = TRUE, token_verificacion = NULL,
     avatar = NULL, fecha_nacimiento = NULL, rol = 'demo' WHERE id_usuario = ?`,
    [nombre, username, password, cuenta.id_usuario]
  );
  return cuenta.id_usuario;
}

async function reiniciarDemo() {
  const ids = {};
  for (const [clave, [anilistId, titulo, portada]] of Object.entries(ANIMES)) {
    ids[clave] = (await Anime.guardarDeAnilist({ anilistId, titulo, imagen: `${PORTADAS}/${portada}` })).id;
  }

  // Todo o nada: quien esté usando la demo nunca la ve a medias.
  const conexion = await db.getConnection();
  try {
    await conexion.beginTransaction();
    const id = await guardarCuenta(conexion);
    for (const tabla of ['Lista', 'Puntuacion', 'Favorito']) {
      await conexion.execute(`DELETE FROM ${tabla} WHERE id_usuario = ?`, [id]);
    }
    for (const [nombre, animes] of Object.entries(LISTAS)) {
      const propia = !Lista.LISTAS_PREDETERMINADAS.includes(nombre);
      const [{ insertId }] = await conexion.execute(
        'INSERT INTO Lista (nombre, tipo, id_usuario, color) VALUES (?, ?, ?, ?)',
        [nombre, propia ? 'personalizada' : 'predeterminada', id, propia ? 'cyan' : 'gray']
      );
      for (const [clave, vistos] of Object.entries(animes)) {
        await conexion.execute('INSERT INTO Lista_Anime (id_lista, id_anime, episodios_vistos) VALUES (?, ?, ?)', [insertId, ids[clave], vistos]);
      }
    }
    for (const [clave, valor] of Object.entries(PUNTUACIONES)) {
      await conexion.execute('INSERT INTO Puntuacion (id_usuario, id_anime, valor) VALUES (?, ?, ?)', [id, ids[clave], valor]);
    }
    for (const favorito of FAVORITOS) {
      await conexion.execute('INSERT INTO Favorito (id_usuario, tipo, anilist_id, nombre, imagen) VALUES (?, ?, ?, ?, ?)', [id, ...favorito]);
    }
    await conexion.commit();
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }

  // Los animes que guardó la demo y ya no usa nadie
  await db.execute(`DELETE FROM Anime WHERE provisional = TRUE AND ${SIN_USAR}`);
}

if (require.main === module) {
  const faltan = ['DB_HOST', 'DB_USER', 'DB_PASS', 'DB_NAME'].filter((variable) => !process.env[variable]);
  (faltan.length ? Promise.reject(new Error(`Faltan variables: ${faltan.join(', ')}`)) : reiniciarDemo())
    .then(() => console.log('✅ Cuenta demo en su estado inicial'))
    .catch((error) => {
      // El registro de GitHub Actions es público: el código basta, sin direcciones ni usuarios.
      console.error('❌ No se pudo reiniciar la cuenta demo:', error.code || error.message);
      process.exitCode = 1;
    })
    .finally(() => db.end());
}

module.exports = { reiniciarDemo, DEMO };
