const db = require('../config/database');

// Una cuenta recién creada espera antes de publicar: frena a quien se registra solo para hacer spam.
const MINUTOS_ESPERA = 10;

// Se consulta en la base de datos y no en el token: un bloqueo tiene efecto al momento.
const puedePublicar = async (req, res, next) => {
  try {
    const [[usuario]] = await db.execute(
      `SELECT rol, bloqueado_foro, fecha_registro > NOW() - INTERVAL ${MINUTOS_ESPERA} MINUTE AS reciente
       FROM Usuario WHERE id_usuario = ?`,
      [req.user.id]
    );
    if (!usuario) return res.status(401).json({ error: 'La cuenta ya no existe' });
    if (usuario.rol === 'demo') return res.status(403).json({ error: 'La cuenta de demostración no puede participar en el foro' });
    if (usuario.bloqueado_foro) return res.status(403).json({ error: 'No puedes participar en el foro: un administrador te ha bloqueado' });
    if (usuario.reciente) {
      return res.status(403).json({ error: `Tu cuenta es muy reciente. Podrás participar en el foro ${MINUTOS_ESPERA} minutos después de registrarte.` });
    }
  } catch (error) {
    console.error('Error en puedePublicar:', error);
    return res.status(500).json({ error: 'Error al comprobar permisos' });
  }
  next();
};

module.exports = puedePublicar;
