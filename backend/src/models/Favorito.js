const db = require('../config/database');

class Favorito {
  // { anime, personaje }, con null en los que no haya elegido.
  static async get(userId) {
    const [rows] = await db.execute('SELECT tipo, anilist_id, nombre, imagen FROM Favorito WHERE id_usuario = ?', [userId]);
    const favoritos = { anime: null, personaje: null };
    for (const { tipo, ...favorito } of rows) favoritos[tipo] = favorito;
    return favoritos;
  }

  static async guardar(userId, tipo, { anilistId, nombre, imagen }) {
    await db.execute(
      `INSERT INTO Favorito (id_usuario, tipo, anilist_id, nombre, imagen) VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE anilist_id = VALUES(anilist_id), nombre = VALUES(nombre), imagen = VALUES(imagen)`,
      [userId, tipo, anilistId, nombre, imagen]
    );
  }

  static async quitar(userId, tipo) {
    await db.execute('DELETE FROM Favorito WHERE id_usuario = ? AND tipo = ?', [userId, tipo]);
  }
}

module.exports = Favorito;
