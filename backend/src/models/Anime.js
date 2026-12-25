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
  // del navegador y nadie debe poder alterar lo que ven los demás.
  static async guardarDeAnilist({ anilistId, titulo, imagen }) {
    const existente = await Anime.findByAnilistId(anilistId);
    if (existente) return { id: existente.id_anime, nuevo: false };
    try {
      const [result] = await db.execute('INSERT INTO Anime (anilist_id, titulo, imagen_portada) VALUES (?, ?, ?)', [anilistId, titulo, imagen]);
      return { id: result.insertId, nuevo: true };
    } catch (error) {
      if (error.code !== 'ER_DUP_ENTRY') throw error;
      // Otra petición lo ha guardado un instante antes.
      return { id: (await Anime.findByAnilistId(anilistId)).id_anime, nuevo: false };
    }
  }

  // Un anime guardado antes de usar AniList se reconoce por su ID de MyAnimeList.
  static async vincularPorMal(malId, anilistId) {
    if (!malId) return null;
    const [rows] = await db.execute('SELECT id_anime FROM Anime WHERE mal_id = ? AND anilist_id IS NULL LIMIT 1', [malId]);
    if (!rows[0]) return null;
    await db.execute('UPDATE Anime SET anilist_id = ? WHERE id_anime = ?', [anilistId, rows[0].id_anime]);
    return rows[0].id_anime;
  }

  // Buscar animes por título
  static async searchByTitle(titulo) {
    const query = 'SELECT * FROM Anime WHERE titulo LIKE ? ORDER BY titulo LIMIT 50';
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
  
  // Asignar géneros a un anime
static async assignGenres(animeId, genreIds) {
  if (!genreIds || genreIds.length === 0) return;
  
  const values = genreIds.map(genreId => [animeId, genreId]);
  const placeholders = values.map(() => '(?, ?)').join(', ');
  const flatValues = values.flat();
  
  await db.execute(
    `INSERT IGNORE INTO Anime_Genero (id_anime, id_genero) VALUES ${placeholders}`,
    flatValues
  );
}
}

module.exports = Anime;