const db = require('../config/database');

class Lista {
  
  // Listas predeterminadas que se crean automáticamente
  static LISTAS_PREDETERMINADAS = [
    'Watching',
    'Completed',
    'On-Hold',
    'Dropped',
    'Plan to Watch'
  ];
  
  // Crear listas predeterminadas para un usuario nuevo
  static async createDefaultLists(userId) {
    const values = this.LISTAS_PREDETERMINADAS.map(nombre => [nombre, 'predeterminada', userId]);
    const placeholders = values.map(() => '(?, ?, ?)').join(', ');
    const flatValues = values.flat();
    
    const query = `INSERT INTO Lista (nombre, tipo, id_usuario) VALUES ${placeholders}`;
    await db.execute(query, flatValues);
  }
  
  // Crear una lista personalizada
  static async create(userId, nombre, color) {
    const query = `
      INSERT INTO Lista (nombre, tipo, id_usuario, color)
      VALUES (?, 'personalizada', ?, ?)
    `;
    
    const [result] = await db.execute(query, [nombre, userId, color]);
    return result.insertId;
  }
  
  // Obtener todas las listas de un usuario con contador de animes
  static async getByUserId(userId) {
    const query = `
      SELECT l.id_lista, l.nombre, l.tipo, l.fecha_creacion, l.color, l.publica,
             COUNT(la.id_anime) as total_animes
      FROM Lista l
      LEFT JOIN Lista_Anime la ON l.id_lista = la.id_lista
      WHERE l.id_usuario = ?
      GROUP BY l.id_lista, l.nombre, l.tipo, l.fecha_creacion, l.color, l.publica
      ORDER BY l.tipo DESC, l.nombre ASC
    `;
    const [rows] = await db.execute(query, [userId]);
    return rows;
  }
  
  // Obtener una lista específica
  static async findById(listaId, userId) {
    const query = `
      SELECT id_lista, nombre, tipo, fecha_creacion, publica
      FROM Lista 
      WHERE id_lista = ? AND id_usuario = ?
    `;
    const [rows] = await db.execute(query, [listaId, userId]);
    return rows[0];
  }
  
  // Actualizar nombre y color de lista (solo personalizadas). Sin color, se queda el que tenía.
  static async update(listaId, userId, nuevoNombre, color = null) {
    const query = `
      UPDATE Lista 
      SET nombre = ?, color = COALESCE(?, color)
      WHERE id_lista = ? AND id_usuario = ? AND tipo = 'personalizada'
    `;
    
    const [result] = await db.execute(query, [nuevoNombre, color, listaId, userId]);
    return result.affectedRows;
  }
  
  // Hacer pública o privada cualquier lista propia
  static async setPrivacidad(listaId, userId, publica) {
    const [result] = await db.execute('UPDATE Lista SET publica = ? WHERE id_lista = ? AND id_usuario = ?', [publica, listaId, userId]);
    return result.affectedRows;
  }

  // Eliminar lista (solo personalizadas)
  static async delete(listaId, userId) {
    const query = `
      DELETE FROM Lista 
      WHERE id_lista = ? AND id_usuario = ? AND tipo = 'personalizada'
    `;
    
    const [result] = await db.execute(query, [listaId, userId]);
    return result.affectedRows;
  }
  
  // Agregar anime a una lista
  static async addAnime(listaId, animeId) {
    const query = `
      INSERT INTO Lista_Anime (id_lista, id_anime)
      VALUES (?, ?)
    `;
    
    try {
      await db.execute(query, [listaId, animeId]);
      return true;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        return false; // Ya existe en la lista
      }
      throw error;
    }
  }
  
  // Eliminar anime de una lista
  static async removeAnime(listaId, animeId) {
    const query = `
      DELETE FROM Lista_Anime 
      WHERE id_lista = ? AND id_anime = ?
    `;
    
    const [result] = await db.execute(query, [listaId, animeId]);
    return result.affectedRows;
  }
  
  // Pasar un anime a otra lista en un solo paso, con su progreso (o con el que se indique).
  // Devuelve null si ya estaba en la lista de destino.
  static async moverAnime(listaId, animeId, destinoId, episodiosVistos = null) {
    try {
      const [result] = await db.execute(
        'UPDATE Lista_Anime SET id_lista = ?, episodios_vistos = COALESCE(?, episodios_vistos) WHERE id_lista = ? AND id_anime = ?',
        [destinoId, episodiosVistos, listaId, animeId]
      );
      return result.affectedRows;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') return null;
      throw error;
    }
  }

  // Obtener todos los animes de una lista
  static async getAnimes(listaId) {
    const query = `
      SELECT a.*, la.fecha_anadido, la.episodios_vistos, la.ultimo_visto
      FROM Anime a
      INNER JOIN Lista_Anime la ON a.id_anime = la.id_anime
      WHERE la.id_lista = ?
      ORDER BY la.fecha_anadido DESC
    `;
    
    const [rows] = await db.execute(query, [listaId]);
    return rows;
  }

  // Actualizar episodios vistos de un anime en una lista. Solo cuenta como «visto ahora» si suben.
  static async updateProgress(listaId, animeId, episodiosVistos) {
    const query = `
      UPDATE Lista_Anime
      SET ultimo_visto = IF(? > episodios_vistos, CURRENT_TIMESTAMP, ultimo_visto), episodios_vistos = ?
      WHERE id_lista = ? AND id_anime = ?
    `;
    const [result] = await db.execute(query, [episodiosVistos, episodiosVistos, listaId, animeId]);
    return result.affectedRows;
  }

  // Obtener progreso de un anime concreto en una lista
  static async getProgress(listaId, animeId) {
    const query = `
      SELECT la.episodios_vistos, a.num_episodios, a.titulo
      FROM Lista_Anime la
      INNER JOIN Anime a ON la.id_anime = a.id_anime
      WHERE la.id_lista = ? AND la.id_anime = ?
    `;
    const [rows] = await db.execute(query, [listaId, animeId]);
    return rows[0];
  }
}

module.exports = Lista;