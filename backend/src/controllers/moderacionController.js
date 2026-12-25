const Foro = require('../models/Foro');
const Moderacion = require('../models/Moderacion');
const User = require('../models/User');

const manejar = (mensaje, accion) => async (req, res) => {
  try {
    await accion(req, res);
  } catch (error) {
    console.error(`${mensaje}:`, error);
    res.status(500).json({ error: mensaje });
  }
};

const reportar = manejar('Error al reportar el mensaje', async (req, res) => {
  const mensaje = await Foro.findMensaje(req.params.id);
  if (mensaje?.estado !== 'visible') return res.status(404).json({ error: 'Mensaje no encontrado' });
  if (mensaje.id_usuario === req.user.id) return res.status(400).json({ error: 'No puedes reportar tu propio mensaje' });
  if (!(await Moderacion.reportar(mensaje.id_mensaje, req.user.id, req.body.motivo))) {
    return res.status(409).json({ error: 'Ya has reportado este mensaje' });
  }
  res.status(201).json({ message: 'Gracias. Un administrador revisará el mensaje.' });
});

const getReportes = manejar('Error al obtener los reportes', async (req, res) => {
  res.json(await Moderacion.getPendientes(req.query.pagina));
});

const ocultarMensaje = manejar('Error al cambiar el mensaje', async (req, res) => {
  const estado = await Moderacion.setOculto(req.params.id, req.body.oculto);
  if (!estado) return res.status(404).json({ error: 'Mensaje no encontrado' });
  res.json({ estado });
});

const descartarReportes = manejar('Error al descartar el reporte', async (req, res) => {
  if (!(await Moderacion.resolver(req.params.id, 'descartado'))) return res.status(404).json({ error: 'No hay reportes pendientes de este mensaje' });
  res.json({ message: 'Reporte descartado' });
});

const cerrarHilo = manejar('Error al cambiar el hilo', async (req, res) => {
  const { cerrado } = req.body;
  if (!(await Moderacion.setCerrado(req.params.id, cerrado))) return res.status(404).json({ error: 'Hilo no encontrado' });
  res.json({ cerrado });
});

const bloquearUsuario = manejar('Error al cambiar el bloqueo', async (req, res) => {
  const { bloqueado } = req.body;
  if (!(await Moderacion.setBloqueado(req.params.id, bloqueado))) {
    const existe = await User.findById(req.params.id);
    return existe
      ? res.status(400).json({ error: 'No se puede bloquear a un administrador' })
      : res.status(404).json({ error: 'Usuario no encontrado' });
  }
  res.json({ bloqueado });
});

module.exports = { reportar, getReportes, ocultarMensaje, descartarReportes, cerrarHilo, bloquearUsuario };
