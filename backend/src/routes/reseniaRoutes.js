const express = require('express');
const router = express.Router();
const idValido = require('../middleware/idValido');

router.param('id', idValido);
router.param('animeId', idValido);
const reseniaController = require('../controllers/reseniaController');
const authMiddleware = require('../middleware/auth');
const reseniaLikeController = require('../controllers/reseniaLikeController');
const optionalAuth = require('../middleware/optionalAuth');
const validar = require('../middleware/validar');
const { paginacion } = require('../validation/consultas');
const { resenia } = require('../validation/resenias');

// Rutas públicas
router.get('/:id', reseniaController.getReviewById);
router.get('/anime/:animeId', optionalAuth, validar({ query: paginacion(20) }), reseniaController.getAnimeReviews);

// Rutas protegidas
router.post('/:id/like', authMiddleware, reseniaLikeController.toggleLike);
router.post('/anime/:animeId', authMiddleware, validar({ body: resenia }), reseniaController.createReview);
router.get('/user/my-reviews', authMiddleware, reseniaController.getUserReviews);
router.put('/:id', authMiddleware, validar({ body: resenia }), reseniaController.updateReview);
router.delete('/:id', authMiddleware, reseniaController.deleteReview);

module.exports = router;
