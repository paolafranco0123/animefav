const db = require('../config/database');

const POR_PAGINA = 20;
// Solo se llama con números ya validados: LIMIT no admite parámetros en sentencias preparadas.
const limite = (pagina) => `LIMIT ${POR_PAGINA} OFFSET ${(Number(pagina) - 1) * POR_PAGINA}`;
const totalPaginas = (total) => Math.max(1, Math.ceil(total / POR_PAGINA));

// Lo único que se muestra del autor. No añadir aquí el email ni otros datos privados.
const AUTOR = 'u.nombre AS autor_nombre, u.username AS autor_username, u.avatar AS autor_avatar';
const aAutor = (fila) =>
  fila.autor_nombre ? { nombre: fila.autor_nombre, username: fila.autor_username, avatar: fila.autor_avatar } : null;

// De un mensaje eliminado u oculto no sale ni el texto ni quién lo escribió.
const aMensaje = (fila, userId) => {
  const visible = fila.estado === 'visible';
  return {
    id_mensaje: fila.id_mensaje,
    es_respuesta: Boolean(fila.es_respuesta),
    estado: fila.estado,
    texto: visible ? fila.texto : null,
    autor: visible ? aAutor(fila) : null,
    es_mio: visible && userId !== undefined && fila.id_usuario === userId,
    fecha: fila.fecha,
    editado: visible && fila.fecha_edicion !== null,
  };
};

// El título es parte del mensaje que abre el hilo: si ese mensaje no se ve, el título tampoco.
const aHilo = (fila) => ({
  id_hilo: fila.id_hilo,
  titulo: fila.estado === 'visible' ? fila.titulo : null,
  estado: fila.estado,
  cerrado: Boolean(fila.cerrado),
  fecha: fila.fecha,
  ultima_actividad: fila.ultima_actividad,
});

async function enTransaccion(accion) {
  const conexion = await db.getConnection();
  try {
    await conexion.beginTransaction();
    const resultado = await accion(conexion);
    await conexion.commit();
    return resultado;
  } catch (error) {
    await conexion.rollback();
    throw error;
  } finally {
    conexion.release();
  }
}

class Foro {
  // Autores y número de respuestas en la misma consulta, sin una más por cada hilo.
  static async getHilos(animeId, pagina) {
    const [[{ total }]] = await db.execute('SELECT COUNT(*) AS total FROM Foro_Hilo WHERE id_anime = ?', [animeId]);
    const [filas] = await db.execute(
      `SELECT h.id_hilo, h.titulo, h.cerrado, h.fecha, h.ultima_actividad, m.estado, ${AUTOR},
              (SELECT COUNT(*) FROM Foro_Mensaje r WHERE r.id_hilo = h.id_hilo AND r.es_respuesta = TRUE) AS respuestas
       FROM Foro_Hilo h
       INNER JOIN Foro_Mensaje m ON m.id_hilo = h.id_hilo AND m.es_respuesta = FALSE
       LEFT JOIN Usuario u ON u.id_usuario = h.id_usuario
       WHERE h.id_anime = ?
       ORDER BY h.ultima_actividad DESC, h.id_hilo DESC ${limite(pagina)}`,
      [animeId]
    );
    return {
      hilos: filas.map((fila) => ({ ...aHilo(fila), autor: fila.estado === 'visible' ? aAutor(fila) : null, respuestas: fila.respuestas })),
      total,
      pagina,
      paginas: totalPaginas(total),
    };
  }

  static async getHilo(hiloId, pagina, userId) {
    const [[hilo]] = await db.execute(
      `SELECT h.*, m.estado, a.anilist_id, a.titulo AS anime_titulo
       FROM Foro_Hilo h
       INNER JOIN Foro_Mensaje m ON m.id_hilo = h.id_hilo AND m.es_respuesta = FALSE
       INNER JOIN Anime a ON a.id_anime = h.id_anime
       WHERE h.id_hilo = ?`,
      [hiloId]
    );
    if (!hilo) return null;
    const total = await Foro.contarMensajes(hiloId);
    const [mensajes] = await db.execute(
      `SELECT m.id_mensaje, m.id_usuario, m.es_respuesta, m.estado, m.texto, m.fecha, m.fecha_edicion, ${AUTOR}
       FROM Foro_Mensaje m LEFT JOIN Usuario u ON u.id_usuario = m.id_usuario
       WHERE m.id_hilo = ?
       ORDER BY m.es_respuesta, m.fecha, m.id_mensaje ${limite(pagina)}`,
      [hiloId]
    );
    return {
      ...aHilo(hilo),
      anime: { anilist_id: hilo.anilist_id, titulo: hilo.anime_titulo },
      mensajes: mensajes.map((fila) => aMensaje(fila, userId)),
      total,
      pagina,
      paginas: totalPaginas(total),
    };
  }

  static async contarMensajes(hiloId) {
    const [[{ total }]] = await db.execute('SELECT COUNT(*) AS total FROM Foro_Mensaje WHERE id_hilo = ?', [hiloId]);
    return total;
  }

  static crearHilo(animeId, userId, { titulo, texto }) {
    return enTransaccion(async (conexion) => {
      const [{ insertId }] = await conexion.execute('INSERT INTO Foro_Hilo (id_anime, id_usuario, titulo) VALUES (?, ?, ?)', [animeId, userId, titulo]);
      await conexion.execute('INSERT INTO Foro_Mensaje (id_hilo, id_usuario, texto, es_respuesta) VALUES (?, ?, ?, FALSE)', [insertId, userId, texto]);
      return insertId;
    });
  }

  // Devuelve null si el hilo no existe y false si está cerrado.
  static async responder(hiloId, userId, texto) {
    const mensajeId = await enTransaccion(async (conexion) => {
      // Bloquea la fila: un cierre simultáneo espera, y no se cuela una respuesta después.
      const [[hilo]] = await conexion.execute('SELECT cerrado FROM Foro_Hilo WHERE id_hilo = ? FOR UPDATE', [hiloId]);
      if (!hilo) return null;
      if (hilo.cerrado) return false;
      const [{ insertId }] = await conexion.execute('INSERT INTO Foro_Mensaje (id_hilo, id_usuario, texto) VALUES (?, ?, ?)', [hiloId, userId, texto]);
      await conexion.execute('UPDATE Foro_Hilo SET ultima_actividad = CURRENT_TIMESTAMP(3) WHERE id_hilo = ?', [hiloId]);
      return insertId;
    });
    if (!mensajeId) return mensajeId;
    // Las respuestas van al final: la nueva está siempre en la última página.
    return { mensajeId, pagina: totalPaginas(await Foro.contarMensajes(hiloId)) };
  }

  static async findMensaje(mensajeId) {
    const [[mensaje]] = await db.execute(
      `SELECT m.id_mensaje, m.id_hilo, m.id_usuario, m.es_respuesta, m.estado, h.cerrado
       FROM Foro_Mensaje m INNER JOIN Foro_Hilo h ON h.id_hilo = m.id_hilo WHERE m.id_mensaje = ?`,
      [mensajeId]
    );
    return mensaje;
  }

  // El autor va también en el WHERE: el permiso no depende solo de la comprobación previa.
  static editar(mensaje, userId, { texto, titulo }) {
    return enTransaccion(async (conexion) => {
      const [{ affectedRows }] = await conexion.execute(
        `UPDATE Foro_Mensaje SET texto = ?, fecha_edicion = CURRENT_TIMESTAMP(3)
         WHERE id_mensaje = ? AND id_usuario = ? AND estado = 'visible'`,
        [texto, mensaje.id_mensaje, userId]
      );
      if (affectedRows && titulo && !mensaje.es_respuesta) {
        await conexion.execute('UPDATE Foro_Hilo SET titulo = ? WHERE id_hilo = ?', [titulo, mensaje.id_hilo]);
      }
      return affectedRows > 0;
    });
  }

  // Borrado lógico: el texto se conserva para poder revisar un reporte, pero la API pública no lo devuelve.
  static async eliminar(mensajeId, userId) {
    const [{ affectedRows }] = await db.execute(
      "UPDATE Foro_Mensaje SET estado = 'eliminado' WHERE id_mensaje = ? AND id_usuario = ? AND estado = 'visible'",
      [mensajeId, userId]
    );
    return affectedRows > 0;
  }

  // Al borrar una cuenta: sus mensajes dejan de verse y las respuestas de los demás se conservan.
  static borrarCuenta(userId) {
    return enTransaccion(async (conexion) => {
      await conexion.execute("UPDATE Foro_Mensaje SET estado = 'eliminado' WHERE id_usuario = ? AND estado = 'visible'", [userId]);
      await conexion.execute('DELETE FROM Usuario WHERE id_usuario = ?', [userId]);
    });
  }
}

module.exports = Foro;
