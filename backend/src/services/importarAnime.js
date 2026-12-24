const Anime = require('../models/Anime');
const Genero = require('../models/Genero');
const anilist = require('./anilistService');

async function guardarGeneros(idAnime, nombres) {
  const ids = [];
  for (const nombre of nombres) {
    const genero = await Genero.findByName(nombre);
    ids.push(genero ? genero.id_genero : await crearGenero(nombre));
  }
  await Anime.assignGenres(idAnime, ids);
}

// Otra petición puede haber creado el género o el anime un instante antes.
const siDuplicado = (alternativa) => (error) => {
  if (error.code !== 'ER_DUP_ENTRY') throw error;
  return alternativa();
};
const crearGenero = (nombre) => Genero.create(nombre).catch(siDuplicado(async () => (await Genero.findByName(nombre)).id_genero));

// Devuelve el id interno del anime y lo guarda si aún no lo teníamos.
async function importarAnime(anilistId) {
  const existente = await Anime.findByAnilistId(anilistId);
  if (existente && (await Anime.getGenres(existente.id_anime)).length > 0) return { id: existente.id_anime, nuevo: false };

  let ficha;
  try {
    ficha = await anilist.getAnime(anilistId);
  } catch (error) {
    // Ya lo tenemos: que falten los géneros no impide puntuar ni reseñar.
    if (existente) return { id: existente.id_anime, nuevo: false };
    throw error;
  }

  let id = existente?.id_anime ?? (await Anime.vincularPorMal(ficha.mal_id, ficha.anilist_id));
  const nuevo = !id;
  if (!id) {
    id = await Anime.create(anilist.paraBD(ficha))
      .catch(siDuplicado(async () => (await Anime.findByAnilistId(anilistId)).id_anime));
  }
  await guardarGeneros(id, ficha.generos);
  return { id, nuevo };
}

module.exports = importarAnime;
