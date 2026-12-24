const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const authMiddleware = require('../middleware/auth');
const { uploadAvatarFile } = require('../config/cloudinary');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');

router.post('/avatar/upload', authMiddleware, uploadAvatarFile, userController.uploadAvatar);
router.post('/register', registerLimiter, userController.register);
router.post('/login', loginLimiter, userController.login);
router.get('/verify/:token', userController.verifyEmail);
router.get('/profile', authMiddleware, userController.getProfile);
router.put('/avatar', authMiddleware, userController.updateAvatar);
router.put('/profile', authMiddleware, userController.updateProfile);

module.exports = router;