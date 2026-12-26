const Lista = require('../models/Lista');
const Anime = require('../models/Anime');

// Obtener todas las listas del usuario autenticado
const getUserLists = async (req, res) => {
  try {
    const userId = req.user.id;
    const listas = await Lista.getByUserId(userId);
    res.json(listas);
  } catch (error) {
    console.error('Error en getUserLists:', error);
    res.status(500).json({ error: 'Error al obtener listas' });
  }
};

// Crear una lista personalizada
const createList = async (req, res) => {
  try {
    const userId = req.user.id;
    const { nombre, color } = req.body;

    const listaId = await Lista.create(userId, nombre, color);
    
    res.status(201).json({
      message: 'Lista creada exitosamente',
      listaId
    });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Ya tienes una lista con ese nombre' });
    }
    console.error('Error en createList:', error);
    res.status(500).json({ error: 'Error al crear lista' });
  }
};

// Obtener una lista específica
const getListById = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    
    const lista = await Lista.findById(id, userId);
    
    if (!lista) {
      return res.status(404).json({ error: 'Lista no encontrada' });
    }
    
    res.json(lista);
  } catch (error) {
    console.error('Error en getListById:', error);
    res.status(500).json({ error: 'Error al obtener lista' });
  }
};

// Actualizar el nombre y, si se envía, el color de una lista personalizada
const updateList = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { nombre, color } = req.body;
    
    const affectedRows = await Lista.update(id, userId, nombre, color);
    
    if (affectedRows === 0) {
      return res.status(404).json({ error: 'Lista no encontrada o no es personalizada' });
    }
    
    res.json({ message: 'Lista actualizada exitosamente' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ error: 'Ya tienes una lista con ese nombre' });
    }
    console.error('Error en updateList:', error);
    res.status(500).json({ error: 'Error al actualizar lista' });
  }
};

// Hacer pública o privada una lista
const updatePrivacidad = async (req, res) => {
  try {
    const { publica } = req.body;
    if (!(await Lista.setPrivacidad(req.params.id, req.user.id, publica))) {
      return res.status(404).json({ error: 'Lista no encontrada' });
    }
    res.json({ publica });
  } catch (error) {
    console.error('Error en updatePrivacidad:', error);
    res.status(500).json({ error: 'Error al cambiar la privacidad de la lista' });
  }
};

// Eliminar lista personalizada
const deleteList = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    
    const affectedRows = await Lista.delete(id, userId);
    
    if (affectedRows === 0) {
      return res.status(404).json({ error: 'Lista no encontrada o no es personalizada' });
    }
    
    res.json({ message: 'Lista eliminada exitosamente' });
  } catch (error) {
    console.error('Error en deleteList:', error);
    res.status(500).json({ error: 'Error al eliminar lista' });
  }
};

// Agregar anime a una lista
const addAnimeToList = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    const { animeId, episodios } = req.body;
    
    // Verificar que la lista pertenece al usuario
    const lista = await Lista.findById(id, userId);
    if (!lista) {
      return res.status(404).json({ error: 'Lista no encontrada' });
    }
    
    const added = await Lista.addAnime(id, animeId);
    
    if (!added) {
      return res.status(400).json({ error: 'El anime ya está en la lista' });
    }

    // Si la lista es "Completed", marcar todos los episodios como vistos
    if (lista.nombre === 'Completed') {
      const total = episodios || (await Anime.findById(animeId))?.num_episodios;
      if (total > 0) await Lista.updateProgress(id, animeId, total);
    }
    
    res.status(201).json({ 
      message: 'Anime agregado a la lista',
      animeId
    });
  } catch (error) {
    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      return res.status(404).json({ error: 'Anime no encontrado' });
    }
    console.error('Error en addAnimeToList:', error);
    res.status(500).json({ error: 'Error al agregar anime' });
  }
};

// Eliminar anime de una lista
const removeAnimeFromList = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id, animeId } = req.params;
    
    // Verificar que la lista pertenece al usuario
    const lista = await Lista.findById(id, userId);
    if (!lista) {
      return res.status(404).json({ error: 'Lista no encontrada' });
    }
    
    const affectedRows = await Lista.removeAnime(id, animeId);
    
    if (affectedRows === 0) {
      return res.status(404).json({ error: 'El anime no está en esta lista' });
    }
    
    res.json({ message: 'Anime eliminado de la lista' });
  } catch (error) {
    console.error('Error en removeAnimeFromList:', error);
    res.status(500).json({ error: 'Error al eliminar anime' });
  }
};

// Mover un anime a otra lista del mismo usuario
const moveAnime = async (req, res) => {
  try {
    const { id, animeId } = req.params;
    const { destino, episodios } = req.body;

    const [lista, listaDestino] = await Promise.all([Lista.findById(id, req.user.id), Lista.findById(destino, req.user.id)]);
    if (!lista || !listaDestino) {
      return res.status(404).json({ error: 'Lista no encontrada' });
    }
    if (lista.id_lista === listaDestino.id_lista) {
      return res.status(400).json({ error: 'El anime ya está en esa lista' });
    }

    // En "Completed" quedan vistos todos los episodios, igual que al añadirlo
    const total = listaDestino.nombre === 'Completed'
      ? episodios || (await Anime.findById(animeId))?.num_episodios || null
      : null;
    const movidos = await Lista.moverAnime(id, animeId, destino, total);
    if (movidos === null) {
      return res.status(400).json({ error: 'El anime ya está en esa lista' });
    }
    if (movidos === 0) {
      return res.status(404).json({ error: 'El anime no está en esta lista' });
    }
    res.json({ message: 'Anime movido', destino });
  } catch (error) {
    console.error('Error en moveAnime:', error);
    res.status(500).json({ error: 'Error al mover el anime' });
  }
};

// Obtener todos los animes de una lista
const getListAnimes = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id } = req.params;
    
    // Verificar que la lista pertenece al usuario
    const lista = await Lista.findById(id, userId);
    if (!lista) {
      return res.status(404).json({ error: 'Lista no encontrada' });
    }
    
    const animes = await Lista.getAnimes(id);
    
    res.json(animes);
  } catch (error) {
    console.error('Error en getListAnimes:', error);
    res.status(500).json({ error: 'Error al obtener animes de la lista' });
  }
};

// Actualizar episodios vistos de un anime en una lista
const updateProgress = async (req, res) => {
  try {
    const userId = req.user.id;
    const { id, animeId } = req.params;
    const { episodios_vistos } = req.body;

    // Verificar que la lista pertenece al usuario
    const lista = await Lista.findById(id, userId);
    if (!lista) {
      return res.status(404).json({ error: 'Lista no encontrada' });
    }

    // Verificar que el anime está en la lista y obtener total de episodios
    const progreso = await Lista.getProgress(id, animeId);
    if (!progreso) {
      return res.status(404).json({ error: 'El anime no está en esta lista' });
    }

    // No permitir modificar progreso si la lista es "Completed"
    if (lista.nombre === 'Completed') {
      return res.status(403).json({ error: 'No puedes modificar el progreso de un anime completado' });
    }

    // No permitir poner más episodios de los que tiene el anime
    if (progreso.num_episodios > 0 && episodios_vistos > progreso.num_episodios) {
      return res.status(400).json({ 
        error: `Este anime solo tiene ${progreso.num_episodios} episodios` 
      });
    }

    await Lista.updateProgress(id, animeId, episodios_vistos);

    res.json({
      message: 'Progreso actualizado',
      episodios_vistos,
      num_episodios: progreso.num_episodios
    });

  } catch (error) {
    console.error('Error en updateProgress:', error);
    res.status(500).json({ error: 'Error al actualizar progreso' });
  }
};

module.exports = {
  getUserLists,
  createList,
  getListById,
  updateList,
  updatePrivacidad,
  deleteList,
  addAnimeToList,
  removeAnimeFromList,
  moveAnime,
  getListAnimes,
  updateProgress
};