const db = require('../config/database');

const POR_PAGINA = 20;

class Moderacion {
  // Devuelve false si esa persona ya había reportado el mensaje: lo impide el índice único.
  static async reportar(mensajeId, userId, motivo) {
    try {
      await db.execute('INSERT INTO Foro_Reporte (id_mensaje, id_usuario, motivo) VALUES (?, ?, ?)', [mensajeId, userId, motivo]);
      return true;
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') return false;
      throw error;
    }
  }

  // Mensajes con reportes pendientes, primero los que llevan más tiempo esperando. Es lo único que
  // devuelve el texto de un mensaje eliminado u oculto y quién reporta: solo para administradores.
  static async getPendientes(pagina) {
    const [[{ total }]] = await db.execute("SELECT COUNT(DISTINCT id_mensaje) AS total FROM Foro_Reporte WHERE estado = 'pendiente'");
    const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
    const [mensajes] = await db.execute(
      `SELECT p.id_mensaje, m.texto, m.estado, m.fecha, h.id_hilo, h.titulo, h.cerrado, a.anilist_id, a.titulo AS anime,
              u.id_usuario, u.nombre, u.username, u.rol, u.bloqueado_foro
       FROM (SELECT id_mensaje, MIN(fecha) AS desde FROM Foro_Reporte WHERE estado = 'pendiente'
             GROUP BY id_mensaje ORDER BY desde, id_mensaje LIMIT ${POR_PAGINA} OFFSET ${(Number(pagina) - 1) * POR_PAGINA}) p
       INNER JOIN Foro_Mensaje m ON m.id_mensaje = p.id_mensaje
       INNER JOIN Foro_Hilo h ON h.id_hilo = m.id_hilo
       INNER JOIN Anime a ON a.id_anime = h.id_anime
       LEFT JOIN Usuario u ON u.id_usuario = m.id_usuario
       ORDER BY p.desde, p.id_mensaje`
    );
    if (mensajes.length === 0) return { mensajes: [], total, pagina, paginas };

    const ids = mensajes.map((m) => m.id_mensaje);
    const [reportes] = await db.execute(
      `SELECT r.id_mensaje, r.motivo, r.fecha, u.nombre, u.username FROM Foro_Reporte r INNER JOIN Usuario u ON u.id_usuario = r.id_usuario
       WHERE r.estado = 'pendiente' AND r.id_mensaje IN (${ids.map(() => '?').join(', ')}) ORDER BY r.fecha, r.id_reporte`,
      ids
    );
    return {
      mensajes: mensajes.map((m) => ({
        id_mensaje: m.id_mensaje,
        texto: m.texto,
        estado: m.estado,
        fecha: m.fecha,
        hilo: { id_hilo: m.id_hilo, titulo: m.titulo, cerrado: Boolean(m.cerrado) },
        anime: { anilist_id: m.anilist_id, titulo: m.anime },
        autor: m.id_usuario && { id_usuario: m.id_usuario, nombre: m.nombre, username: m.username, rol: m.rol, bloqueado: Boolean(m.bloqueado_foro) },
        reportes: reportes.filter((r) => r.id_mensaje === m.id_mensaje).map(({ motivo, fecha, nombre, username }) => ({ motivo, fecha, nombre, username })),
      })),
      total,
      pagina,
      paginas,
    };
  }

  static async resolver(mensajeId, estado) {
    const [{ affectedRows }] = await db.execute("UPDATE Foro_Reporte SET estado = ? WHERE id_mensaje = ? AND estado = 'pendiente'", [estado, mensajeId]);
    return affectedRows;
  }

  // Uno que ya eliminó su autor se queda eliminado: si no, al deshacerlo volvería a publicarse.
  static async setOculto(mensajeId, oculto) {
    const [de, a] = oculto ? ['visible', 'oculto'] : ['oculto', 'visible'];
    await db.execute('UPDATE Foro_Mensaje SET estado = ? WHERE id_mensaje = ? AND estado = ?', [a, mensajeId, de]);
    if (oculto) await Moderacion.resolver(mensajeId, 'atendido');
    const [[mensaje]] = await db.execute('SELECT estado FROM Foro_Mensaje WHERE id_mensaje = ?', [mensajeId]);
    return mensaje?.estado;
  }

  static async setCerrado(hiloId, cerrado) {
    const [{ affectedRows }] = await db.execute('UPDATE Foro_Hilo SET cerrado = ? WHERE id_hilo = ?', [cerrado, hiloId]);
    return affectedRows > 0;
  }

  // Un administrador no puede bloquear a otro, pero sí quitar un bloqueo anterior a que lo fuera.
  static async setBloqueado(userId, bloqueado) {
    const [{ affectedRows }] = await db.execute("UPDATE Usuario SET bloqueado_foro = ? WHERE id_usuario = ? AND (? = FALSE OR rol <> 'admin')", [bloqueado, userId, bloqueado]);
    return affectedRows > 0;
  }
}

module.exports = Moderacion;
