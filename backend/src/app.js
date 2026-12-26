
const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '..', `.env.${process.env.NODE_ENV || 'development'}`),
});

const { validateEnv } = require('./config/env');
validateEnv();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { apiLimiter } = require('./middleware/rateLimit');
const modoDemo = require('./middleware/modoDemo');

const app = express();

// Número de proxies de confianza por delante (p. ej. 1 con Nginx), para que el
// límite de peticiones use la IP real del cliente y no la del proxy.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));

// En una visita normal, X-Forwarded-For trae una dirección por proxy. Si no coincide con
// TRUST_PROXY, los límites por IP fallan: se avisa una vez en el registro, sin mostrar las IP.
if (process.env.NODE_ENV === 'production') {
  let comprobado = false;
  app.use((req, res, next) => {
    const cabecera = req.headers['x-forwarded-for'];
    if (cabecera && !comprobado) {
      comprobado = true;
      const proxies = cabecera.split(',').length;
      const correcto = proxies === Number(process.env.TRUST_PROXY || 0);
      console.log(`${correcto ? '✅' : '⚠️'} Proxies detectados: ${proxies} (TRUST_PROXY=${process.env.TRUST_PROXY || 0})`);
    }
    next();
  });
}

app.use(helmet());
// Solo nuestra web. Sin FRONTEND_URL no se permite ningún origen.
app.use(cors({ origin: [process.env.FRONTEND_URL].filter(Boolean) }));
app.use('/api', apiLimiter, modoDemo);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
  res.json({ message: 'API Anime Tracker funcionando 🚀' });
});

const userRoutes = require('./routes/userRoutes');
const perfilRoutes = require('./routes/perfilRoutes');
const animeRoutes = require('./routes/animeRoutes');
const listaRoutes = require('./routes/listaRoutes');
const puntuacionRoutes = require('./routes/puntuacionRoutes');
const reseniaRoutes = require('./routes/reseniaRoutes');
const statsRoutes = require('./routes/statsRoutes');
const foroRoutes = require('./routes/foroRoutes');
const adminRoutes = require('./routes/adminRoutes');

app.use('/api/users', userRoutes);
app.use('/api/perfiles', perfilRoutes);
app.use('/api/animes', animeRoutes);
app.use('/api/listas', listaRoutes);
app.use('/api/puntuaciones', puntuacionRoutes);
app.use('/api/resenias', reseniaRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/foro', foroRoutes);
app.use('/api/admin', adminRoutes);

app.use((err, req, res, next) => {
  // Errores del cliente detectados por Express: JSON mal formado, cuerpo demasiado grande...
  if (err.status === 413) return res.status(413).json({ error: 'La petición es demasiado grande' });
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: 'La petición no es válida' });
  }
  console.error(err.stack);
  res.status(500).json({ error: 'Algo salió mal!' });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

module.exports = app;