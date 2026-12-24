const express = require('express');
const router = express.Router();
const animeController = require('../controllers/animeController');
const authMiddleware = require('../middleware/auth');
const adminAuth = require('../middleware/adminAuth');

// Rutas públicas
router.get('/', animeController.getAllAnimes);
router.get('/search', animeController.searchAnime);
router.get('/mal/:malId', animeController.getAnimeByMalId); 
router.get('/:id', animeController.getAnimeById);
router.get('/:id/genres', animeController.getAnimeGenres);

// Rutas protegidas (solo administradores)
router.post('/', authMiddleware, adminAuth, animeController.createAnime);
router.put('/:id', authMiddleware, adminAuth, animeController.updateAnime);
router.delete('/:id', authMiddleware, adminAuth, animeController.deleteAnime);

module.exports = router;