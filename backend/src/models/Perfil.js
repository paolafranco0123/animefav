const db = require('../config/database');

// Lo único que los demás pueden saber de un usuario. No añadir aquí el email ni otros datos privados.
const CAMPOS_PUBLICOS = 'u.username, u.nombre, u.avatar';
// Sin verificar el correo o sin nombre de usuario no hay perfil público. La cuenta demo tampoco lo
// tiene: cualquiera puede entrar en ella y escribir, por ejemplo, el nombre de su favorito.
const CON_PERFIL = "u.email_verificado = TRUE AND u.username IS NOT NULL AND u.rol <> 'demo'";

class Perfil {
  // Incluye el id para las consultas internas: el controlador no lo devuelve.
  static async findByUsername(username) {
    const [rows] = await db.execute(`SELECT u.id_usuario, ${CAMPOS_PUBLICOS} FROM Usuario u WHERE u.username = ? AND ${CON_PERFIL}`, [username]);
    return rows[0];
  }

  static async buscar(texto) {
    // El guion bajo es habitual en los nombres de usuario, pero en LIKE es un comodín.
    const patron = texto.replace(/[\\%_]/g, '\\$&');
    const [rows] = await db.execute(
      `SELECT ${CAMPOS_PUBLICOS} FROM Usuario u WHERE u.username LIKE ? AND ${CON_PERFIL}
       ORDER BY LOCATE(?, u.username), u.username LIMIT 20`,
      [`%${patron}%`, texto]
    );
    return rows;
  }

  static async getListas(userId) {
    const [rows] = await db.execute(
      `SELECT l.id_lista, l.nombre, l.tipo, l.color, COUNT(la.id_anime) AS total_animes
       FROM Lista l LEFT JOIN Lista_Anime la ON l.id_lista = la.id_lista
       WHERE l.id_usuario = ? AND l.publica = TRUE
       GROUP BY l.id_lista, l.nombre, l.tipo, l.color
       ORDER BY l.tipo DESC, l.nombre ASC`,
      [userId]
    );
    return rows;
  }

  // Solo si es de ese usuario y es pública.
  static async findLista(listaId, userId) {
    const [rows] = await db.execute(
      'SELECT id_lista, nombre, tipo, color FROM Lista WHERE id_lista = ? AND id_usuario = ? AND publica = TRUE',
      [listaId, userId]
    );
    return rows[0];
  }

  static async getAnimesDeLista(listaId) {
    const [rows] = await db.execute(
      `SELECT a.id_anime, a.anilist_id, a.titulo, a.imagen_portada
       FROM Anime a INNER JOIN Lista_Anime la ON a.id_anime = la.id_anime
       INNER JOIN Lista l ON la.id_lista = l.id_lista
       WHERE la.id_lista = ? AND l.publica = TRUE
       ORDER BY la.fecha_anadido DESC`,
      [listaId]
    );
    return rows;
  }
}

module.exports = Object.assign(Perfil, { CAMPOS_PUBLICOS, CON_PERFIL });
