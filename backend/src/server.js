// Punto de entrada. Arranca el servidor y abre la conexion a la BD.
const config = require('./config'); // primero, para cargar el .env
const app = require('./app');
const { getPool } = require('./db');

app.listen(config.port, () => {
  console.log(`Servidor corriendo en el puerto ${config.port} (${config.produccion ? 'produccion' : 'desarrollo'})`);
  if (!config.produccion) console.log(`Abrir http://localhost:${config.port}`);
});

// Intento conectar de una vez. Si la BD esta dormida (Azure SQL gratis se pausa)
// el servidor sigue arriba y se vuelve a intentar en la proxima peticion.
getPool().catch(() => {
  console.error('La BD no respondio al arrancar. Se va a intentar otra vez con la primera peticion.');
});
