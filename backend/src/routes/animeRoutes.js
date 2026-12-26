const express = require('express');
const router = express.Router();
const idValido = require('../middleware/idValido');

router.param('id', idValido);
router.param('malId', idValido);
router.param('anilistId', idValido);
const animeController = require('../controllers/animeController');
const authMiddleware = require('../middleware/auth');
const optionalAuth = require('../middleware/optionalAuth');
const adminAuth = require('../middleware/adminAuth');
const validar = require('../middleware/validar');
const { guardarAnimeLimiter } = require('../middleware/rateLimit');
const { paginacion, busqueda } = require('../validation/consultas');
const { crearAnime, editarAnime, guardarAnime } = require('../validation/animes');

// Rutas públicas
router.get('/', validar({ query: paginacion(50) }), animeController.getAllAnimes);
router.get('/search', validar({ query: busqueda }), animeController.searchAnime);
router.get('/mal/:malId', animeController.getAnimeByMalId); 
router.get('/anilist/:anilistId', optionalAuth, animeController.getGuardado);
router.get('/:id', animeController.getAnimeById);
router.get('/:id/genres', animeController.getAnimeGenres);

// Cualquier usuario con sesión, al puntuar, reseñar o añadir a una lista
router.post('/anilist', authMiddleware, guardarAnimeLimiter, validar({ body: guardarAnime }), animeController.guardarDeAnilist);

// Rutas protegidas (solo administradores)
router.post('/', authMiddleware, adminAuth, validar({ body: crearAnime }), animeController.createAnime);
router.put('/:id', authMiddleware, adminAuth, validar({ body: editarAnime }), animeController.updateAnime);
router.delete('/:id', authMiddleware, adminAuth, animeController.deleteAnime);

module.exports = router;