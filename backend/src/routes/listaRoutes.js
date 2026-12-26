const express = require('express');
const router = express.Router();
const idValido = require('../middleware/idValido');

router.param('id', idValido);
router.param('animeId', idValido);
const listaController = require('../controllers/listaController');
const authMiddleware = require('../middleware/auth');
const validar = require('../middleware/validar');
const { progreso } = require('../validation/valores');
const { crearLista, editarLista, privacidadLista, anadirAnime, moverAnime } = require('../validation/listas');

// Todas las rutas requieren autenticación
router.use(authMiddleware);

// Rutas de listas
router.get('/', listaController.getUserLists);
router.post('/', validar({ body: crearLista }), listaController.createList);
router.get('/:id', listaController.getListById);
router.put('/:id', validar({ body: editarLista }), listaController.updateList);
router.patch('/:id/privacidad', validar({ body: privacidadLista }), listaController.updatePrivacidad);
router.delete('/:id', listaController.deleteList);

// Rutas de animes en listas
router.get('/:id/animes', listaController.getListAnimes);
router.post('/:id/animes', validar({ body: anadirAnime }), listaController.addAnimeToList);
router.delete('/:id/animes/:animeId', listaController.removeAnimeFromList);
router.patch('/:id/animes/:animeId/mover', validar({ body: moverAnime }), listaController.moveAnime);
router.patch('/:id/animes/:animeId/progress', validar({ body: progreso }), listaController.updateProgress);

module.exports = router;