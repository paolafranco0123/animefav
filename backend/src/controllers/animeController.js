const Anime = require('../models/Anime');

// Obtener todos los animes de nuestra BD
const getAllAnimes = async (req, res) => {
  try {
    const { limit, offset } = req.query;
    const animes = await Anime.getAll(limit, offset);
    res.json(animes);
  } catch (error) {
    console.error('Error en getAllAnimes:', error);
    res.status(500).json({ error: 'Error al obtener animes' });
  }
};

// Obtener un anime por ID
const getAnimeById = async (req, res) => {
  try {
    const { id } = req.params;
    const anime = await Anime.findById(id);
    
    if (!anime) {
      return res.status(404).json({ error: 'Anime no encontrado' });
    }
    
    res.json(anime);
  } catch (error) {
    console.error('Error en getAnimeById:', error);
    res.status(500).json({ error: 'Error al obtener anime' });
  }
};

// Buscar animes por título en nuestra BD
const searchAnime = async (req, res) => {
  try {
    const { query } = req.query;
    
    const animes = await Anime.searchByTitle(query);
    res.json(animes);
  } catch (error) {
    console.error('Error en searchAnime:', error);
    res.status(500).json({ error: 'Error al buscar animes' });
  }
};

// Crear un anime manualmente (admin)
const createAnime = async (req, res) => {
  try {
    const animeData = req.body;
    
    const animeId = await Anime.create(animeData);
    
    res.status(201).json({
      message: 'Anime creado exitosamente',
      animeId
    });
  } catch (error) {
    console.error('Error en createAnime:', error);
    res.status(500).json({ error: 'Error al crear anime' });
  }
};

// Actualizar un anime
const updateAnime = async (req, res) => {
  try {
    const { id } = req.params;
    const animeData = req.body;
    
    const affectedRows = await Anime.update(id, animeData);
    
    if (affectedRows === 0) {
      return res.status(404).json({ error: 'Anime no encontrado' });
    }
    
    res.json({ message: 'Anime actualizado exitosamente' });
  } catch (error) {
    console.error('Error en updateAnime:', error);
    res.status(500).json({ error: 'Error al actualizar anime' });
  }
};

// Eliminar un anime
const deleteAnime = async (req, res) => {
  try {
    const { id } = req.params;
    
    const affectedRows = await Anime.delete(id);
    
    if (affectedRows === 0) {
      return res.status(404).json({ error: 'Anime no encontrado' });
    }
    
    res.json({ message: 'Anime eliminado exitosamente' });
  } catch (error) {
    console.error('Error en deleteAnime:', error);
    res.status(500).json({ error: 'Error al eliminar anime' });
  }
};

// Obtener géneros de un anime
const getAnimeGenres = async (req, res) => {
  try {
    const { id } = req.params;
    const genres = await Anime.getGenres(id);
    res.json(genres);
  } catch (error) {
    console.error('Error en getAnimeGenres:', error);
    res.status(500).json({ error: 'Error al obtener géneros' });
  }
};

const getAnimeByMalId = async (req, res) => {
  try {
    const { malId } = req.params;
    const anime = await Anime.findByMalId(malId);
    if (!anime) {
      return res.status(404).json({ error: 'Anime no encontrado' });
    }
    res.json(anime);
  } catch (error) {
    console.error('Error en getAnimeByMalId:', error);
    res.status(500).json({ error: 'Error al obtener anime' });
  }
};

// Guardar un anime que el navegador ha pedido a AniList
const guardarDeAnilist = async (req, res) => {
  try {
    const { id, nuevo } = await Anime.guardarDeAnilist(req.body, req.esDemo);
    res.status(nuevo ? 201 : 200).json({ animeId: id });
  } catch (error) {
    console.error('Error en guardarDeAnilist:', error);
    res.status(500).json({ error: 'Error al guardar el anime' });
  }
};

// Saber si un anime de AniList ya está guardado. Uno provisional solo cuenta para la demo:
// los demás lo vuelven a guardar al usarlo, y así se corrigen sus datos.
const getGuardado = async (req, res) => {
  try {
    const anime = await Anime.findByAnilistId(req.params.anilistId);
    const visible = anime && (!anime.provisional || req.user?.rol === 'demo');
    res.json({ animeId: visible ? anime.id_anime : null });
  } catch (error) {
    console.error('Error en getGuardado:', error);
    res.status(500).json({ error: 'Error al obtener anime' });
  }
};

module.exports = {
  guardarDeAnilist,
  getGuardado,
  getAllAnimes,
  getAnimeById,
  getAnimeByMalId,
  searchAnime,
  createAnime,
  updateAnime,
  deleteAnime,
  getAnimeGenres
};