const User = require('../models/User');

// El rol se lee de la base de datos y no del token: así, degradar o borrar
// a un administrador tiene efecto inmediato aunque su token siga vigente.
const adminAuth = async (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'No autenticado' });
  }

  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(401).json({ error: 'La cuenta ya no existe' });
    }
    if (user.rol !== 'admin') {
      return res.status(403).json({ error: 'Acceso denegado — se requiere rol admin' });
    }
  } catch (error) {
    console.error('Error en adminAuth:', error);
    return res.status(500).json({ error: 'Error al comprobar permisos' });
  }

  next();
};

module.exports = adminAuth;
