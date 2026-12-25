const express = require('express');
const idValido = require('../middleware/idValido');
const authMiddleware = require('../middleware/auth');
const optionalAuth = require('../middleware/optionalAuth');
const validar = require('../middleware/validar');
const { buscarUsuariosLimiter, seguirLimiter } = require('../middleware/rateLimit');
const { busquedaUsuarios } = require('../validation/usuarios');
const controlador = require('../controllers/perfilController');

const router = express.Router();
router.param('username', controlador.cargarPerfil);
router.param('id', idValido);

router.get('/', authMiddleware, buscarUsuariosLimiter, validar({ query: busquedaUsuarios }), controlador.buscar);

// Públicas: se ven sin iniciar sesión
router.get('/:username', optionalAuth, controlador.getPerfil);
router.get('/:username/listas/:id', optionalAuth, controlador.getLista);

router.post('/:username/seguir', authMiddleware, seguirLimiter, controlador.seguir);
router.delete('/:username/seguir', authMiddleware, seguirLimiter, controlador.dejarDeSeguir);

module.exports = router;
