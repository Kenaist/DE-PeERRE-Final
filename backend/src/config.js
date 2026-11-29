// Lee las variables de entorno (archivo .env en local, App Settings en Azure)
// y revisa que las importantes esten puestas antes de arrancar.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env') });

const produccion = process.env.NODE_ENV === 'production';

const usaSqlServer = (process.env.DB_CLIENT || 'mssql').toLowerCase() === 'mssql';
const necesarias = usaSqlServer ? ['DB_SERVER', 'DB_USER', 'DB_PASSWORD', 'JWT_SECRET'] : ['JWT_SECRET'];
const faltan = necesarias.filter((v) => !process.env[v]);
if (faltan.length) {
  console.error(`Faltan variables de entorno: ${faltan.join(', ')}. Revisa el .env (o la configuracion de Azure).`);
  process.exit(1);
}

// En produccion no dejo arrancar con una clave corta o la de ejemplo.
if (produccion && process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET es muy corto para produccion (minimo 32 caracteres).');
  process.exit(1);
}

module.exports = {
  produccion,
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiraEn: process.env.JWT_EXPIRES_IN || '2h',
  corsOrigins: (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
};
