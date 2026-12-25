const express = require('express');
const router = express.Router();
const idValido = require('../middleware/idValido');

router.param('id', idValido);
const adminController = require('../controllers/adminController');
const authMiddleware = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth');
const moderacion = require('../controllers/moderacionController');
const validar = require('../middleware/validar');
const { pagina, siONo } = require('../validation/foro');

router.use(authMiddleware);
router.use(adminAuth);

router.get('/dashboard', adminController.getDashboard);
router.get('/usuarios', adminController.getUsuarios);
router.put('/usuarios/:id/rol', adminController.updateUsuarioRol);
router.delete('/usuarios/:id', adminController.deleteUsuario);
router.get('/resenias', adminController.getResenias);
router.delete('/resenias/:id', adminController.deleteResenia);
router.get('/estadisticas', adminController.getEstadisticas);

// Moderación del foro
router.get('/foro/reportes', validar({ query: pagina }), moderacion.getReportes);
router.patch('/foro/mensajes/:id', validar({ body: siONo('oculto') }), moderacion.ocultarMensaje);
router.post('/foro/mensajes/:id/descartar', moderacion.descartarReportes);
router.patch('/foro/hilos/:id', validar({ body: siONo('cerrado') }), moderacion.cerrarHilo);
router.patch('/usuarios/:id/foro', validar({ body: siONo('bloqueado') }), moderacion.bloquearUsuario);

module.exports = router;