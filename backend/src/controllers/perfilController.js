const Perfil = require('../models/Perfil');

const manejar = (mensaje, accion) => async (req, res) => {
  try {
    await accion(req, res);
  } catch (error) {
    console.error(`${mensaje}:`, error);
    res.status(500).json({ error: mensaje });
  }
};

// Para router.param: carga en req.perfil el usuario de la dirección.
const cargarPerfil = async (req, res, next, username) => {
  try {
    req.perfil = await Perfil.findByUsername(username.toLowerCase());
  } catch (error) {
    return next(error);
  }
  if (!req.perfil) return res.status(404).json({ error: 'Usuario no encontrado' });
  next();
};

const buscar = manejar('Error al buscar usuarios', async (req, res) => {
  res.json(await Perfil.buscar(req.query.query));
});

const getPerfil = manejar('Error al obtener el perfil', async (req, res) => {
  const { id_usuario, username, nombre, avatar } = req.perfil;
  res.json({ username, nombre, avatar, es_mio: req.user?.id === id_usuario, listas: await Perfil.getListas(id_usuario) });
});

// Una lista privada responde igual que una que no existe, para no revelar que está ahí.
const getLista = manejar('Error al obtener la lista', async (req, res) => {
  const lista = await Perfil.findLista(req.params.id, req.perfil.id_usuario);
  if (!lista) return res.status(404).json({ error: 'Lista no encontrada' });
  res.json({ ...lista, animes: await Perfil.getAnimesDeLista(lista.id_lista) });
});

module.exports = { cargarPerfil, buscar, getPerfil, getLista };
