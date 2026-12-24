const cloudinary = require('cloudinary').v2;
const multer = require('multer');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const OPCIONES_AVATAR = {
  folder: 'animefav/avatars',
  allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
  transformation: [{ width: 200, height: 200, crop: 'fill' }],
};

// Almacén de Multer que envía el archivo directamente a Cloudinary, sin guardarlo en disco.
const storage = {
  _handleFile(req, file, cb) {
    const subida = cloudinary.uploader.upload_stream(OPCIONES_AVATAR, (error, resultado) => {
      if (error) return cb(new Error(`Cloudinary: ${error.message}`));
      cb(null, { path: resultado.secure_url, size: resultado.bytes, filename: resultado.public_id });
    });
    file.stream.pipe(subida);
  },
  // Multer la llama si la petición falla después de haber subido el archivo.
  _removeFile(req, file, cb) {
    cloudinary.uploader.destroy(file.filename, { invalidate: true }).then(() => cb(null), cb);
  },
};

const MAX_AVATAR_MB = 10;
const TIPOS_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'];

const upload = multer({
  storage,
  limits: { fileSize: MAX_AVATAR_MB * 1024 * 1024, files: 1 },
  // Primer filtro por el tipo declarado; Cloudinary comprueba después el formato real.
  fileFilter: (req, file, cb) => {
    if (TIPOS_PERMITIDOS.includes(file.mimetype)) return cb(null, true);
    cb(Object.assign(new Error('Formato no permitido. Usa JPG, PNG o WebP.'), { status: 415 }));
  },
});

// Recibe el avatar y convierte los errores del archivo en respuestas claras.
const uploadAvatarFile = (req, res, next) => {
  upload.single('avatar')(req, res, (error) => {
    if (!error) return next();
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: `La imagen no puede superar ${MAX_AVATAR_MB} MB` });
    }
    if (error.status === 415) return res.status(415).json({ error: error.message });
    if (error instanceof multer.MulterError) {
      return res.status(400).json({ error: 'El archivo enviado no es válido' });
    }
    next(error);
  });
};

module.exports = { cloudinary, uploadAvatarFile };