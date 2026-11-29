// Pruebas del CRUD de la API (las mismas de la Parte 2, pasadas a Node para
// poder correrlas tambien contra la URL publica y con la sesion por cookie).
// Uso:
//   npm run test:api                                   (http://localhost:3000)
//   node backend/tests/test-api.js https://mi-app.azurewebsites.net
// Para la URL publica: poner ADMIN_PASSWORD como variable de entorno antes.
const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@depeerre.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin123';

let ok = 0;
let fallos = 0;
let cookie = '';
let csrf = '';

function esperar(nombre, esperado, real) {
  if (esperado === real) { ok++; console.log(`OK     ${nombre}  (HTTP ${real})`); }
  else { fallos++; console.log(`FALLO  ${nombre}  (esperado ${esperado}, recibido ${real})`); }
}

async function llamar(metodo, ruta, body, conSesion) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (conSesion) { headers.Cookie = cookie; headers['X-CSRF-Token'] = csrf; }
  const r = await fetch(BASE + ruta, { method: metodo, headers, body: body ? JSON.stringify(body) : undefined });
  let json = null;
  try { json = await r.json(); } catch (e) { /* vacio */ }
  return { status: r.status, json, headers: r.headers };
}

async function main() {
  console.log(`Probando la API en ${BASE}\n`);

  let r = await llamar('GET', '/api/destinos');
  esperar('1. Listar destinos', 200, r.status);
  const primero = r.json.data[0].id_destino;

  r = await llamar('GET', `/api/destinos/${primero}`);
  esperar(`2. Obtener destino ${primero}`, 200, r.status);

  r = await llamar('GET', '/api/categorias');
  esperar('3. Listar categorias', 200, r.status);
  const cat = r.json.data[0].id_categoria;

  r = await llamar('GET', `/api/destinos/categoria/${cat}`);
  esperar('4. Filtrar por categoria', 200, r.status);

  r = await llamar('GET', '/api/destinos/999999');
  esperar('5. Destino que no existe', 404, r.status);

  r = await llamar('POST', '/api/destinos', { id_categoria: cat, nombre: 'x', descripcion: 'y' });
  esperar('6. Crear sin sesion', 401, r.status);

  r = await llamar('POST', '/api/auth/login', { email: ADMIN_EMAIL, password: 'ClaveMala123' });
  esperar('7. Login con clave incorrecta', 401, r.status);

  r = await llamar('POST', '/api/auth/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  esperar('8. Login admin', 200, r.status);
  cookie = (r.headers.get('set-cookie') || '').split(';')[0];
  csrf = r.json.csrfToken;

  r = await llamar('POST', '/api/destinos', {
    id_categoria: cat, nombre: 'Playa Crash Boat, Aguadilla',
    descripcion: 'Playa popular en el noroeste.', lat_lon: '18.4572,-67.1620',
  }, true);
  esperar('9. Crear destino', 201, r.status);
  const nuevo = r.json.data.id_destino;

  r = await llamar('POST', '/api/destinos', { id_categoria: 'abc', descripcion: '' }, true);
  esperar('10. Crear con datos invalidos', 400, r.status);

  r = await llamar('PUT', `/api/destinos/${nuevo}`, {
    id_categoria: cat, nombre: 'Playa Crash Boat (editada)', descripcion: 'Descripcion actualizada.', activo: true,
  }, true);
  esperar('11. Actualizar destino', 200, r.status);

  r = await llamar('DELETE', `/api/destinos/${nuevo}`, null, true);
  esperar('12. Eliminar destino', 200, r.status);

  r = await llamar('DELETE', `/api/destinos/${nuevo}`, null, true);
  esperar('13. Eliminar otra vez (ya no existe)', 404, r.status);

  r = await llamar('POST', '/api/contacto', { nombre: 'Ana', email: 'correo-malo', mensaje: 'hola' });
  esperar('14. Contacto con email invalido', 400, r.status);

  r = await llamar('GET', '/api/contacto', null, true);
  esperar('15. Admin ve los mensajes de contacto', 200, r.status);

  console.log(`\nResultado: ${ok} OK, ${fallos} FALLO`);
  process.exit(fallos ? 1 : 0);
}

main().catch((e) => {
  console.error('No se pudo correr la prueba:', e.message);
  process.exit(1);
});
