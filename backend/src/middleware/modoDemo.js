const jwt = require('jsonwebtoken');
const db = require('../config/database');

// La contraseña de la cuenta demo es pública. Por eso se listan las escrituras que sí puede hacer y
// se rechaza todo lo demás: una ruta nueva queda prohibida mientras no se añada aquí.
const PERMITIDO = [
  ['POST', /^\/users\/(login|register)$/],
  ['PUT|DELETE', /^\/users\/favoritos\/[^/]+$/],
  ['POST', /^\/listas$/],
  ['PUT|DELETE', /^\/listas\/\d+$/], // sin /privacidad: sus listas no pueden hacerse públicas
  ['POST', /^\/listas\/\d+\/animes$/],
  ['DELETE', /^\/listas\/\d+\/animes\/\d+$/],
  ['PATCH', /^\/listas\/\d+\/animes\/\d+\/(progress|mover)$/],
  ['POST|DELETE', /^\/puntuaciones\/animes\/\d+\/rate$/],
  ['POST', /^\/animes\/anilist$/],
  ['DELETE', /^\/foro\/mensajes\/\d+$/], // solo retira los suyos
];
const permitido = ({ method, path }) => PERMITIDO.some(([metodos, ruta]) => metodos.split('|').includes(method) && ruta.test(path));

const usuarioDelToken = (req) => {
  try {
    return jwt.verify(req.headers.authorization.split(' ')[1], process.env.JWT_SECRET).id;
  } catch {
    return null; // sin sesión válida: responde el control de acceso de cada ruta
  }
};

// Va delante de todas las rutas. El rol se lee de la base de datos, no del token.
const modoDemo = async (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const id = usuarioDelToken(req);
  if (!id) return next();
  try {
    const [[usuario]] = await db.execute('SELECT rol FROM Usuario WHERE id_usuario = ?', [id]);
    req.esDemo = usuario?.rol === 'demo';
  } catch (error) {
    console.error('Error en modoDemo:', error);
    return res.status(500).json({ error: 'Error al comprobar permisos' });
  }
  if (req.esDemo && !permitido(req)) {
    return res.status(403).json({ error: 'Estás en modo demo: esta acción no está disponible en la cuenta de demostración.', code: 'MODO_DEMO' });
  }
  next();
};

module.exports = modoDemo;
