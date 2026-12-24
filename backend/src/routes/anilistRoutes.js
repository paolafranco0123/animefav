const express = require('express');
const idValido = require('../middleware/idValido');
const authMiddleware = require('../middleware/auth');
const validar = require('../middleware/validar');
const { paginaAnilist, busquedaAnilist } = require('../validation/consultas');
const controlador = require('../controllers/anilistController');

const router = express.Router();
router.param('anilistId', idValido);

router.get('/search', validar({ query: busquedaAnilist }), controlador.search);
router.get('/top', validar({ query: paginaAnilist }), controlador.getTop);
router.get('/season/now', validar({ query: paginaAnilist }), controlador.getTemporada);
router.get('/anime/:anilistId', controlador.getAnime);
router.get('/anime/:anilistId/characters', controlador.getPersonajes);
router.get('/calendario', authMiddleware, controlador.getCalendario);
router.post('/import/:anilistId', authMiddleware, controlador.importar);

module.exports = router;
