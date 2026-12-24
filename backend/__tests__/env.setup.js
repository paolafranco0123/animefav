const path = require('path');
 
process.env.NODE_ENV = 'test';
require('dotenv').config({ path: path.resolve(__dirname, '../.env.test') });
 
// Los tests crean y borran datos: nunca deben tocar la base de datos real.
if (!/_test$/.test(process.env.DB_NAME || '')) {
  throw new Error(`Los tests necesitan una base de datos terminada en "_test" y DB_NAME es "${process.env.DB_NAME}". Usa: bash scripts/test-docker.sh`);
}
