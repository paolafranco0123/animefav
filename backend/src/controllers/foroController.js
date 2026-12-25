const Foro = require('../models/Foro');
const Anime = require('../models/Anime');

const manejar = (mensaje, accion) => async (req, res) => {
  try {
    await accion(req, res);
  } catch (error) {
    console.error(`${mensaje}:`, error);
    res.status(500).json({ error: mensaje });
  }
};

const HILO_CERRADO = 'Este hilo está cerrado y no admite cambios';

const getHilos = manejar('Error al obtener los hilos', async (req, res) => {
  res.json(await Foro.getHilos(req.params.animeId, req.query.pagina));
});

const getHilo = manejar('Error al obtener el hilo', async (req, res) => {
  const hilo = await Foro.getHilo(req.params.id, req.query.pagina, req.user?.id);
  if (!hilo) return res.status(404).json({ error: 'Hilo no encontrado' });
  res.json(hilo);
});

const crearHilo = manejar('Error al crear el hilo', async (req, res) => {
  if (!(await Anime.findById(req.params.animeId))) return res.status(404).json({ error: 'Anime no encontrado' });
  res.status(201).json({ id_hilo: await Foro.crearHilo(req.params.animeId, req.user.id, req.body) });
});

const responder = manejar('Error al publicar la respuesta', async (req, res) => {
  const respuesta = await Foro.responder(req.params.id, req.user.id, req.body.texto);
  if (respuesta === null) return res.status(404).json({ error: 'Hilo no encontrado' });
  if (!respuesta) return res.status(409).json({ error: HILO_CERRADO });
  res.status(201).json({ id_mensaje: respuesta.mensajeId, pagina: respuesta.pagina });
});

// Deja pasar solo al autor. Lo primero es de quién es: a los demás no se les cuenta nada más.
const mensajePropio = async (req, res) => {
  const mensaje = await Foro.findMensaje(req.params.id);
  if (!mensaje) {
    res.status(404).json({ error: 'Mensaje no encontrado' });
  } else if (mensaje.id_usuario !== req.user.id) {
    res.status(403).json({ error: 'Solo puedes modificar tus propios mensajes' });
  } else if (mensaje.estado !== 'visible') {
    res.status(409).json({ error: 'Este mensaje está eliminado u oculto y ya no se puede modificar' });
  } else {
    return mensaje;
  }
  return null;
};

const editarMensaje = manejar('Error al editar el mensaje', async (req, res) => {
  const mensaje = await mensajePropio(req, res);
  if (!mensaje) return;
  if (mensaje.cerrado) return res.status(409).json({ error: HILO_CERRADO });
  if (!(await Foro.editar(mensaje, req.user.id, req.body))) return res.status(409).json({ error: 'El mensaje ya no se puede modificar' });
  res.json({ message: 'Mensaje actualizado' });
});

const eliminarMensaje = manejar('Error al eliminar el mensaje', async (req, res) => {
  const mensaje = await mensajePropio(req, res);
  if (!mensaje) return;
  await Foro.eliminar(mensaje.id_mensaje, req.user.id);
  res.json({ message: 'Mensaje eliminado' });
});

module.exports = { getHilos, getHilo, crearHilo, responder, editarMensaje, eliminarMensaje };
