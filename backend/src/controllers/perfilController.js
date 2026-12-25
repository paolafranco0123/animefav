const Perfil = require('../models/Perfil');
const Seguidor = require('../models/Seguidor');
const Favorito = require('../models/Favorito');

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
  res.json({
    username,
    nombre,
    avatar,
    es_mio: req.user?.id === id_usuario,
    siguiendo: req.user ? await Seguidor.loSigue(req.user.id, id_usuario) : false,
    favoritos: await Favorito.get(id_usuario),
    listas: await Perfil.getListas(id_usuario),
  });
});

// Una lista privada responde igual que una que no existe, para no revelar que está ahí.
const getLista = manejar('Error al obtener la lista', async (req, res) => {
  const lista = await Perfil.findLista(req.params.id, req.perfil.id_usuario);
  if (!lista) return res.status(404).json({ error: 'Lista no encontrada' });
  res.json({ ...lista, animes: await Perfil.getAnimesDeLista(lista.id_lista) });
});

const seguir = manejar('Error al seguir al usuario', async (req, res) => {
  if (req.perfil.id_usuario === req.user.id) return res.status(400).json({ error: 'No puedes seguirte a ti mismo' });
  if (!(await Seguidor.seguir(req.user.id, req.perfil.id_usuario))) {
    return res.status(409).json({ error: 'Ya sigues a este usuario' });
  }
  res.status(201).json({ siguiendo: true });
});

const dejarDeSeguir = manejar('Error al dejar de seguir al usuario', async (req, res) => {
  if (!(await Seguidor.dejarDeSeguir(req.user.id, req.perfil.id_usuario))) {
    return res.status(404).json({ error: 'No sigues a este usuario' });
  }
  res.json({ siguiendo: false });
});

// Solo las propias: a quién sigue cada uno no forma parte de su perfil público.
const getSiguiendo = manejar('Error al obtener a quién sigues', async (req, res) => {
  res.json(await Seguidor.getSiguiendo(req.user.id));
});

const getSeguidores = manejar('Error al obtener tus seguidores', async (req, res) => {
  res.json(await Seguidor.getSeguidores(req.user.id));
});

module.exports = { cargarPerfil, buscar, getPerfil, getLista, seguir, dejarDeSeguir, getSiguiendo, getSeguidores };
