const REQUIRED_VARS_COMUNES = [
  'NODE_ENV',
  'PORT',
  'DATABASE_URL',
  'DB_HOST',
  'DB_USER',
  'DB_PASS',
  'DB_NAME',
  'JWT_SECRET',
  'REDIS_HOST',
  'REDIS_PORT',
  'FRONTEND_URL',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];
 
// En producción, el correo se envía con Brevo o, si no está configurado, con Resend (emails reales).
const requeridasProduccion = () =>
  process.env.BREVO_API_KEY || !process.env.RESEND_API_KEY ? ['BREVO_API_KEY', 'EMAIL_FROM'] : [];
 
// En desarrollo, el correo se envía a Mailtrap (sandbox, no sale de ahí).
const REQUIRED_VARS_DEVELOPMENT = ['MAIL_HOST', 'MAIL_PORT', 'MAIL_USER', 'MAIL_PASS'];
 
// Un secreto corto se puede adivinar por fuerza bruta y permitiría falsificar tokens de admin.
const JWT_SECRET_MIN = 32;

function validateEnv() {
  const faltantes = REQUIRED_VARS_COMUNES.filter((key) => !process.env[key]);
 
  const especificasDelEntorno =
    process.env.NODE_ENV === 'production'
      ? requeridasProduccion()
      : REQUIRED_VARS_DEVELOPMENT;
 
  faltantes.push(...especificasDelEntorno.filter((key) => !process.env[key]));
 
  if (faltantes.length > 0) {
    console.error('❌ Faltan variables de entorno obligatorias:');
    faltantes.forEach((key) => console.error(`   - ${key}`));
    console.error(
      `   Revisa tu archivo .env.${process.env.NODE_ENV || 'development'} contra .env.example`
    );
    process.exit(1);
  }
 
  if (process.env.JWT_SECRET.length < JWT_SECRET_MIN) {
    console.error(`❌ JWT_SECRET debe tener al menos ${JWT_SECRET_MIN} caracteres. Genera uno con:`);
    console.error(`   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`);
    process.exit(1);
  }

  // El navegador envía el origen sin barra final: con ella, CORS rechazaría todas las peticiones.
  process.env.FRONTEND_URL = process.env.FRONTEND_URL.trim().replace(/\/+$/, '');
  if (process.env.NODE_ENV === 'production' && !/^https:\/\/[^/]+$/.test(process.env.FRONTEND_URL)) {
    console.error('❌ FRONTEND_URL debe ser la dirección de la web, sin rutas: https://mi-web.vercel.app');
    process.exit(1);
  }

  console.log(`✅ Variables de entorno validadas (entorno: ${process.env.NODE_ENV})`);
}
 
module.exports = { validateEnv };
 