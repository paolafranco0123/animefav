/** @type {import('next').NextConfig} */
const nextConfig = {
  // Los tests de extremo a extremo compilan en su propia carpeta.
  distDir: process.env.NEXT_DIST_DIR || '.next',
};

export default nextConfig;
