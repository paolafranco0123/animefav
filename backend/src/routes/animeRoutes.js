const express = require('express');
const router = express.Router();
const idValido = require('../middleware/idValido');

router.param('id', idValido);
router.param('malId', idValido);
const animeController = require('../controllers/animeController');
const authMiddleware = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth');
const validar = require('../middleware/validar');
const { paginacion, busqueda } = require('../validation/consultas');
const { crearAnime, editarAnime } = require('../validation/animes');

// Rutas públicas
router.get('/', validar({ query: paginacion(50) }), animeController.getAllAnimes);
router.get('/search', validar({ query: busqueda }), animeController.searchAnime);
router.get('/mal/:malId', animeController.getAnimeByMalId); 
router.get('/:id', animeController.getAnimeById);
router.get('/:id/genres', animeController.getAnimeGenres);

// Rutas protegidas (solo administradores)
router.post('/', authMiddleware, adminAuth, validar({ body: crearAnime }), animeController.createAnime);
router.put('/:id', authMiddleware, adminAuth, validar({ body: editarAnime }), animeController.updateAnime);
router.delete('/:id', authMiddleware, adminAuth, animeController.deleteAnime);

module.exports = router;