const express = require('express');
const router = express.Router();
const idValido = require('../middleware/idValido');

router.param('animeId', idValido);
const puntuacionController = require('../controllers/puntuacionController');
const authMiddleware = require('../middleware/auth');
const validar = require('../middleware/validar');
const { paginacion } = require('../validation/consultas');
const { puntuacion } = require('../validation/valores');

// Todas las rutas requieren autenticación excepto ver promedios
router.get('/animes/:animeId/average', puntuacionController.getAverageRating);
router.get('/animes/:animeId/ratings', validar({ query: paginacion(20) }), puntuacionController.getAnimeRatings);

// Rutas protegidas
router.post('/animes/:animeId/rate', authMiddleware, validar({ body: puntuacion }), puntuacionController.rateAnime);
router.get('/animes/:animeId/my-rating', authMiddleware, puntuacionController.getUserRating);
router.delete('/animes/:animeId/rate', authMiddleware, puntuacionController.deleteRating);
router.get('/my-ratings', authMiddleware, puntuacionController.getUserRatings);

module.exports = router;