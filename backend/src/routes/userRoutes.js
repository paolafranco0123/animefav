const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const perfilController = require('../controllers/perfilController');
const favoritoController = require('../controllers/favoritoController');
const authMiddleware = require('../middleware/auth');
const { uploadAvatarFile } = require('../config/cloudinary');
const validar = require('../middleware/validar');
const esquemas = require('../validation/usuarios');
const { tipoFavorito, favorito } = require('../validation/favoritos');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');

router.post('/avatar/upload', authMiddleware, uploadAvatarFile, userController.uploadAvatar);
router.post('/register', registerLimiter, validar({ body: esquemas.registro }), userController.register);
router.post('/login', loginLimiter, validar({ body: esquemas.login }), userController.login);
router.get('/verify/:token', userController.verifyEmail);
router.get('/profile', authMiddleware, userController.getProfile);
router.get('/siguiendo', authMiddleware, perfilController.getSiguiendo);
router.get('/seguidores', authMiddleware, perfilController.getSeguidores);
router.put('/avatar', authMiddleware, validar({ body: esquemas.avatar }), userController.updateAvatar);
router.put('/profile', authMiddleware, validar({ body: esquemas.perfil }), userController.updateProfile);
router.get('/favoritos', authMiddleware, favoritoController.getFavoritos);
router.put('/favoritos/:tipo', authMiddleware, validar({ params: tipoFavorito, body: favorito }), favoritoController.guardarFavorito);
router.delete('/favoritos/:tipo', authMiddleware, validar({ params: tipoFavorito }), favoritoController.quitarFavorito);

module.exports = router;