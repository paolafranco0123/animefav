const axios = require('axios');
const redis = require('../config/redis');

const JIKAN_BASE_URL = 'https://api.jikan.moe/v4';

// Si Jikan no responde en 8 s, cortamos y tiramos de caché en vez de dejar al usuario esperando.
const jikan = axios.create({ baseURL: JIKAN_BASE_URL, timeout: 8000 });

const CACHE_TTL = {
  SEARCH: 60 * 15,
  TOP_ANIME: 60 * 60,
  CURRENT_SEASON: 60 * 30,
  GENRES: 60 * 60 * 24,
  ANIME_DETAIL: 60 * 60 * 6,
  CHARACTERS: 60 * 60 * 24,
};

// Copia de respaldo: se guarda más tiempo y solo se usa si Jikan está caído.
const STALE_TTL = 60 * 60 * 24 * 7;

async function getFromCache(key) {
  try {
    const data = await redis.get(key);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

async function saveToCache(key, data, ttl) {
  try {
    await redis.setEx(key, ttl, JSON.stringify(data));
  } catch {
    // Si Redis falla, no pasa nada
  }
}

// Error propio para que el controlador sepa qué responder al cliente.
class JikanUnavailableError extends Error {
  constructor(cause) {
    const rateLimited = cause?.response?.status === 429;
    super(rateLimited ? 'Jikan: demasiadas peticiones' : 'Jikan no disponible');
    this.name = 'JikanUnavailableError';
    this.status = rateLimited ? 429 : 503;
    this.cause = cause;
  }
}

/**
 * Patrón cache-aside con respaldo:
 * 1. Si hay dato fresco en Redis, se devuelve sin llamar a Jikan.
 * 2. Si no, se llama a Jikan y se guarda en caché (fresco + respaldo).
 * 3. Si Jikan falla, se devuelve la copia de respaldo aunque esté caducada.
 * 4. Si tampoco hay respaldo, se lanza JikanUnavailableError (503 / 429).
 */
async function cachedFetch(key, ttl, fetcher) {
  const fresh = await getFromCache(key);
  if (fresh) return fresh;

  try {
    const data = await fetcher();
    await saveToCache(key, data, ttl);
    await saveToCache(`stale:${key}`, data, STALE_TTL);
    return data;
  } catch (error) {
    const stale = await getFromCache(`stale:${key}`);
    if (stale) {
      console.warn(`⚠️ Jikan no responde (${error.code || error.message}). Sirviendo caché de respaldo: ${key}`);
      return stale;
    }
    console.error(`❌ Jikan no responde y no hay caché para ${key}:`, error.code || error.message);
    throw new JikanUnavailableError(error);
  }
}

class JikanService {
  static async searchAnime(query, page = 1, limit = 25, filters = {}) {
    const params = { page, limit, sfw: true };
    if (query) params.q = query;
    if (filters.type) params.type = filters.type;
    if (filters.status) params.status = filters.status;
    if (filters.min_score) params.min_score = filters.min_score;
    if (filters.genres) params.genres = filters.genres;
    if (filters.order_by) params.order_by = filters.order_by;

    // La clave incluye todos los parámetros para no mezclar búsquedas distintas.
    const cacheKey = `jikan:search:${JSON.stringify(params)}`;
    return cachedFetch(cacheKey, CACHE_TTL.SEARCH, async () => {
      const response = await jikan.get('/anime', { params });
      return response.data;
    });
  }

  static async getAnimeById(malId) {
    return cachedFetch(`jikan:anime:${malId}`, CACHE_TTL.ANIME_DETAIL, async () => {
      const response = await jikan.get(`/anime/${malId}/full`);
      return response.data.data;
    });
  }

  static async getCharacters(malId) {
    return cachedFetch(`jikan:characters:${malId}`, CACHE_TTL.CHARACTERS, async () => {
      const response = await jikan.get(`/anime/${malId}/characters`);
      return response.data.data;
    });
  }

  static async getTopAnime(page = 1, limit = 25) {
    return cachedFetch(`jikan:top:${page}:${limit}`, CACHE_TTL.TOP_ANIME, async () => {
      const response = await jikan.get('/top/anime', { params: { page, limit } });
      return response.data;
    });
  }

  static async getCurrentSeason(page = 1) {
    return cachedFetch(`jikan:season:now:${page}`, CACHE_TTL.CURRENT_SEASON, async () => {
      const response = await jikan.get('/seasons/now', { params: { page } });
      return response.data;
    });
  }

  static async getGenres() {
    return cachedFetch('jikan:genres', CACHE_TTL.GENRES, async () => {
      const response = await jikan.get('/genres/anime');
      return response.data.data;
    });
  }

  static async getAnimeByGenre(genreId, page = 1) {
    return cachedFetch(`jikan:genre:${genreId}:${page}`, CACHE_TTL.SEARCH, async () => {
      const response = await jikan.get('/anime', { params: { genres: genreId, page } });
      return response.data;
    });
  }

  static formatAnimeForDB(jikanAnime) {
    return {
      titulo: jikanAnime.title || jikanAnime.title_english || 'Sin título',
      descripcion: jikanAnime.synopsis || '',
      fecha_estreno: jikanAnime.aired?.from ? jikanAnime.aired.from.split('T')[0] : null,
      num_episodios: jikanAnime.episodes || 0,
      edad_recomendada: jikanAnime.rating || 'Unknown',
      imagen_portada: jikanAnime.images?.jpg?.large_image_url || jikanAnime.images?.jpg?.image_url || '',
      mal_id: jikanAnime.mal_id
    };
  }
}

module.exports = JikanService;
module.exports.JikanUnavailableError = JikanUnavailableError;
