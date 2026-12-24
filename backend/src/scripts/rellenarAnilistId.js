// Rellena Anime.anilist_id a partir de mal_id. Se puede repetir: solo mira los que faltan.
//   node src/scripts/rellenarAnilistId.js            -> solo muestra lo que haría
//   node src/scripts/rellenarAnilistId.js --aplicar  -> guarda los cambios
const db = require('../config/database');
const { buscarPorMal } = require('../services/anilistService');

// Animes con varias fichas en AniList. 61469: Steel Ball Run -> «1st STAGE».
const ELEGIDOS = { 61469: 190327 };

function emparejar(animes, fichas) {
  const pares = [];
  const problemas = [];
  for (const { id_anime, mal_id, titulo } of animes) {
    const candidatas = fichas.filter((ficha) => ficha.mal_id === mal_id).map((ficha) => ficha.anilist_id);
    const elegida = candidatas.length === 1 ? candidatas[0] : candidatas.find((id) => id === ELEGIDOS[mal_id]);
    if (elegida) pares.push({ id_anime, anilist_id: elegida });
    else problemas.push(`${titulo} (MAL ${mal_id}): ${candidatas.length ? `varias fichas: ${candidatas.join(', ')}` : 'sin ficha'}`);
  }
  return { pares, problemas };
}

async function main() {
  const [animes] = await db.query('SELECT id_anime, mal_id, titulo FROM Anime WHERE anilist_id IS NULL AND mal_id IS NOT NULL ORDER BY id_anime');
  const fichas = await buscarPorMal(animes.map((anime) => anime.mal_id));
  const { pares, problemas } = emparejar(animes, fichas);

  for (const { id_anime, anilist_id } of pares) {
    const local = animes.find((anime) => anime.id_anime === id_anime);
    console.log(`${id_anime} | ${local.titulo} -> ${anilist_id} | ${fichas.find((ficha) => ficha.anilist_id === anilist_id).titulo}`);
  }
  problemas.forEach((problema) => console.warn(`⚠️ ${problema}`));
  console.log(`${pares.length} de ${animes.length} con correspondencia`);

  if (!process.argv.includes('--aplicar')) return problemas.length;
  const conexion = await db.getConnection();
  try {
    await conexion.beginTransaction();
    for (const { id_anime, anilist_id } of pares) {
      await conexion.execute('UPDATE Anime SET anilist_id = ? WHERE id_anime = ? AND anilist_id IS NULL', [anilist_id, id_anime]);
    }
    await conexion.commit();
    console.log('Cambios guardados');
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
  return problemas.length;
}

if (require.main === module) {
  main()
    .then((pendientes) => process.exit(pendientes ? 1 : 0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = { emparejar };
