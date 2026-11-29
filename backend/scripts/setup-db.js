// Crea la BD y carga los datos de prueba corriendo los dos .sql con sqlcmd.
// Uso: npm run db:setup
// (Tambien se puede hacer abriendo los .sql en SSMS y ejecutando con F5.)
require('dotenv').config();
const { spawnSync } = require('child_process');
const path = require('path');

const server = process.env.DB_SERVER || 'localhost\\SQLEXPRESS';
const dir = path.join(__dirname, '..', 'database');

function correr(archivo) {
  console.log(`\nEjecutando ${archivo} en ${server} ...`);
  const r = spawnSync(
    'sqlcmd',
    ['-S', server, '-E', '-f', '65001', '-i', path.join(dir, archivo)], // -f 65001 = UTF-8
    { stdio: 'inherit' }
  );
  if (r.error) {
    console.error(`No se pudo ejecutar sqlcmd: ${r.error.message}`);
    console.error('Si no tienes sqlcmd, abre los .sql en SSMS y ejecutalos con F5.');
    process.exit(1);
  }
  if (r.status !== 0) {
    console.error(`sqlcmd termino con codigo ${r.status}.`);
    process.exit(r.status);
  }
}

correr('01_schema.sql');
correr('02_seed.sql');
console.log('\nBase de datos DE_PeERRE lista.');
