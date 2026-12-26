const db = require('../config/database');

class Anime {
  
  // Crear un anime
  static async create(animeData) {
    const { titulo, descripcion, fecha_estreno, num_episodios, edad_recomendada, imagen_portada, mal_id = null, anilist_id = null } = animeData;
    
    const query = `
      INSERT INTO Anime (titulo, descripcion, fecha_estreno, num_episodios, edad_recomendada, imagen_portada, mal_id, anilist_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    
    const [result] = await db.execute(query, [
      titulo, 
      descripcion, 
      fecha_estreno, 
      num_episodios, 
      edad_recomendada, 
      imagen_portada,
      mal_id,
      anilist_id
    ]);
    
    return result.insertId;
  }
  
// Obtener todos los animes
static async getAll(limit = 50, offset = 0) {
  const safeLimit = parseInt(limit) || 50;
  const safeOffset = parseInt(offset) || 0;

  const query = `
    SELECT * FROM Anime 
    WHERE provisional = FALSE
    ORDER BY fecha_estreno DESC 
    LIMIT ${safeLimit} OFFSET ${safeOffset}
  `;
  const [rows] = await db.query(query);
  return rows;
}
  
  // Buscar anime por ID
  static async findById(id) {
    const query = 'SELECT * FROM Anime WHERE id_anime = ?';
    const [rows] = await db.execute(query, [id]);
    return rows[0];
  }
  
  // Buscar anime por MAL ID
  static async findByMalId(malId) {
    const query = 'SELECT * FROM Anime WHERE mal_id = ?';
    const [rows] = await db.execute(query, [malId]);
    return rows[0];
  }
  
  static async findByAnilistId(anilistId) {
    const [rows] = await db.execute('SELECT * FROM Anime WHERE anilist_id = ?', [anilistId]);
    return rows[0];
  }

  // Guarda lo mínimo de un anime de AniList. Si ya existe no lo cambia: los datos llegan
  // del navegador y nadie debe poder alterar lo que ven los demás. La excepción son los
  // provisionales (guardados por la cuenta demo): los sustituye la primera cuenta normal.
  static async guardarDeAnilist({ anilistId, titulo, imagen }, provisional = false) {
    const existente = await Anime.findByAnilistId(anilistId);
    if (existente) {
      if (existente.provisional && !provisional) {
        await db.execute(
          'UPDATE Anime SET titulo = ?, imagen_portada = ?, provisional = FALSE WHERE id_anime = ? AND provisional = TRUE',
          [titulo, imagen, existente.id_anime]
        );
      }
      return { id: existente.id_anime, nuevo: false };
    }
    try {
      const [result] = await db.execute('INSERT INTO Anime (anilist_id, titulo, imagen_portada, provisional) VALUES (?, ?, ?, ?)', [anilistId, titulo, imagen, provisional]);
      return { id: result.insertId, nuevo: true };
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') throw error;
      // Otra petición lo ha guardado un instante antes.
      return { id: (await Anime.findByAnilistId(anilistId)).id_anime, nuevo: false };
    }
  }

  // Buscar animes por título
  static async searchByTitle(titulo) {
    const query = 'SELECT * FROM Anime WHERE titulo LIKE ? AND provisional = FALSE ORDER BY titulo LIMIT 50';
    const [rows] = await db.execute(query, [`%${titulo}%`]);
    return rows;
  }
  
  // Actualizar solo los campos recibidos
  static async update(id, animeData) {
    const EDITABLES = ['titulo', 'descripcion', 'fecha_estreno', 'num_episodios', 'edad_recomendada', 'imagen_portada'];
    const campos = EDITABLES.filter((campo) => animeData[campo] !== undefined);

    const [result] = await db.execute(
      `UPDATE Anime SET ${campos.map((campo) => `${campo} = ?`).join(', ')} WHERE id_anime = ?`,
      [...campos.map((campo) => animeData[campo]), id]
    );
    
    return result.affectedRows;
  }
  
  // Eliminar anime
  static async delete(id) {
    const query = 'DELETE FROM Anime WHERE id_anime = ?';
    const [result] = await db.execute(query, [id]);
    return result.affectedRows;
  }
  
  // Obtener géneros de un anime
  static async getGenres(animeId) {
    const query = `
      SELECT g.id_genero, g.nombre 
      FROM Genero g
      INNER JOIN Anime_Genero ag ON g.id_genero = ag.id_genero
      WHERE ag.id_anime = ?
    `;
    const [rows] = await db.execute(query, [animeId]);
    return rows;
  }
}

module.exports = Anime;