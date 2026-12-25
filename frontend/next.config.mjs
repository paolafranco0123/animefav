// La dirección del backend queda fijada al compilar: sin ella, la web publicada llamaría a localhost.
if (process.env.VERCEL && !/^https:\/\/.+\/api$/.test(process.env.NEXT_PUBLIC_API_URL || '')) {
  throw new Error('NEXT_PUBLIC_API_URL debe tener la forma https://mi-backend.onrender.com/api');
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Los tests de extremo a extremo compilan en su propia carpeta.
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

export default nextConfig;
