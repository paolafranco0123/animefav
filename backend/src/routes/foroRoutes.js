const express = require('express');
const idValido = require('../middleware/idValido');
const authMiddleware = require('../middleware/auth');
const optionalAuth = require('../middleware/optionalAuth');
const puedePublicar = require('../middleware/puedePublicar');
const validar = require('../middleware/validar');
const { crearHiloLimiter, mensajeForoLimiter, reportarLimiter } = require('../middleware/rateLimit');
const esquemas = require('../validation/foro');
const controlador = require('../controllers/foroController');
const { reportar } = require('../controllers/moderacionController');

const router = express.Router();
router.param('id', idValido);
router.param('animeId', idValido);

// Leer: cualquiera
router.get('/animes/:animeId/hilos', validar({ query: esquemas.pagina }), controlador.getHilos);
router.get('/hilos/:id', optionalAuth, validar({ query: esquemas.pagina }), controlador.getHilo);

// Escribir. El límite va al final: un formulario con errores no gasta intentos.
router.post('/animes/:animeId/hilos', authMiddleware, validar({ body: esquemas.crearHilo }), puedePublicar, crearHiloLimiter, controlador.crearHilo);
router.post('/hilos/:id/mensajes', authMiddleware, validar({ body: esquemas.mensaje }), puedePublicar, mensajeForoLimiter, controlador.responder);
router.put('/mensajes/:id', authMiddleware, validar({ body: esquemas.editarMensaje }), puedePublicar, mensajeForoLimiter, controlador.editarMensaje);
router.post('/mensajes/:id/reportes', authMiddleware, validar({ body: esquemas.reporte }), puedePublicar, reportarLimiter, reportar);

// Sin puedePublicar: quien está bloqueado puede retirar lo que escribió.
router.delete('/mensajes/:id', authMiddleware, controlador.eliminarMensaje);

module.exports = router;
