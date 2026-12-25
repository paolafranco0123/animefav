const db = require('../config/database');
const { CAMPOS_PUBLICOS, CON_PERFIL } = require('./Perfil');

class Seguidor {
  // Devuelve false si ya lo seguía: lo impide la clave primaria, aunque lleguen dos peticiones a la vez.
  static async seguir(seguidorId, seguidoId) {
    try {
      await db.execute('INSERT INTO Seguidor (id_seguidor, id_seguido) VALUES (?, ?)', [seguidorId, seguidoId]);
      return true;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') return false;
      throw error;
    }
  }

  static async dejarDeSeguir(seguidorId, seguidoId) {
    const [result] = await db.execute('DELETE FROM Seguidor WHERE id_seguidor = ? AND id_seguido = ?', [seguidorId, seguidoId]);
    return result.affectedRows > 0;
  }

  static async loSigue(seguidorId, seguidoId) {
    const [rows] = await db.execute('SELECT 1 FROM Seguidor WHERE id_seguidor = ? AND id_seguido = ?', [seguidorId, seguidoId]);
    return rows.length > 0;
  }

  static async getSiguiendo(userId) {
    const [rows] = await db.execute(
      `SELECT ${CAMPOS_PUBLICOS} FROM Seguidor s INNER JOIN Usuario u ON u.id_usuario = s.id_seguido
       WHERE s.id_seguidor = ? AND ${CON_PERFIL} ORDER BY s.fecha DESC, u.username`,
      [userId]
    );
    return rows;
  }

  static async getSeguidores(userId) {
    const [rows] = await db.execute(
      `SELECT ${CAMPOS_PUBLICOS} FROM Seguidor s INNER JOIN Usuario u ON u.id_usuario = s.id_seguidor
       WHERE s.id_seguido = ? AND ${CON_PERFIL} ORDER BY s.fecha DESC, u.username`,
      [userId]
    );
    return rows;
  }
}

module.exports = Seguidor;
