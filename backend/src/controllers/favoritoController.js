const Favorito = require('../models/Favorito');

// El dueño sale siempre de la sesión: no hay forma de indicar el de otra persona.
const manejar = (mensaje, accion) => async (req, res) => {
  try {
    await accion(req);
    res.json(await Favorito.get(req.user.id));
  } catch (error) {
    // La cuenta se ha borrado, pero su sesión sigue vigente.
    if (error.code === 'ER_NO_REFERENCED_ROW_2') return res.status(404).json({ error: 'Usuario no encontrado' });
    console.error(`${mensaje}:`, error);
    res.status(500).json({ error: mensaje });
  }
};

const getFavoritos = manejar('Error al obtener tus favoritos', async () => {});
const guardarFavorito = manejar('Error al guardar el favorito', (req) => Favorito.guardar(req.user.id, req.params.tipo, req.body));
const quitarFavorito = manejar('Error al quitar el favorito', (req) => Favorito.quitar(req.user.id, req.params.tipo));

module.exports = { getFavoritos, guardarFavorito, quitarFavorito };
