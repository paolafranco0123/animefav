// Animes inventados con los que responde el AniList simulado, en el formato de su API.
// Los ID están fuera del rango real para no confundirse con animes de verdad.
const anime = (id, titulo, cambios = {}) => ({
  id,
  idMal: null,
  title: { romaji: titulo, english: null },
  coverImage: { large: `https://s4.anilist.co/e2e/${id}.jpg`, extraLarge: `https://s4.anilist.co/e2e/${id}-xl.jpg` },
  averageScore: 84,
  episodes: 12,
  startDate: { year: 2024, month: 4, day: 7 },
  description: `Sinopsis de ${titulo}.`,
  genres: ['Action', 'Drama'],
  format: 'TV',
  status: 'FINISHED',
  season: 'SPRING',
  seasonYear: 2024,
  duration: 24,
  source: 'MANGA',
  isAdult: false,
  studios: { nodes: [{ name: 'Estudio E2E' }] },
  trailer: null,
  relations: { edges: [] },
  nextAiringEpisode: null,
  characters: { nodes: [] },
  ...cambios,
});

const ID_MINIMO = 2100000000;

module.exports = {
  ID_MINIMO,
  ANIMES: [
    anime(ID_MINIMO + 1, 'E2E Guardianes del Faro'),
    anime(ID_MINIMO + 2, 'E2E Cocina Galáctica', { genres: ['Comedy'], averageScore: 71 }),
    anime(ID_MINIMO + 3, 'E2E Tren de Medianoche', { format: 'MOVIE', episodes: 1 }),
  ],
};
