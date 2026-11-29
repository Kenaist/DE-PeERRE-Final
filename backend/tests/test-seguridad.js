// Pruebas de seguridad de la Parte 4.
// Uso:
//   npm run test:seguridad                          (prueba http://localhost:3000)
//   node backend/tests/test-seguridad.js https://mi-app.azurewebsites.net
// Para las pruebas de admin pide ADMIN_EMAIL y ADMIN_PASSWORD como variables de entorno
// (si no estan, usa las de prueba locales).
const BASE = (process.argv.slice(2).find((a) => !a.startsWith('--')) || 'http://localhost:3000').replace(/\/$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@depeerre.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'Admin123';

let ok = 0;
let fallos = 0;

function revisar(nombre, condicion, detalle) {
  if (condicion) {
    ok++;
    console.log(`OK     ${nombre}${detalle ? '  (' + detalle + ')' : ''}`);
  } else {
    fallos++;
    console.log(`FALLO  ${nombre}${detalle ? '  (' + detalle + ')' : ''}`);
  }
}

async function pedir(metodo, ruta, { body, headers = {}, cookie } = {}) {
  const h = { ...headers };
  if (body) h['Content-Type'] = 'application/json';
  if (cookie) h.Cookie = cookie;
  const r = await fetch(BASE + ruta, { method: metodo, headers: h, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' });
  let json = null;
  try { json = await r.json(); } catch (e) { /* no era json */ }
  return { status: r.status, headers: r.headers, json };
}

async function main() {
  console.log(`Probando ${BASE}\n`);

  // 1. HTTPS
  if (BASE.startsWith('https://')) {
    const http = BASE.replace('https://', 'http://');
    const r = await fetch(http + '/', { redirect: 'manual' });
    revisar('1. http redirige a https', [301, 302, 307, 308].includes(r.status) && (r.headers.get('location') || '').startsWith('https://'),
      `${r.status} -> ${r.headers.get('location')}`);
  } else {
    console.log('--     1. HTTPS (solo se prueba con la URL publica)');
  }

  // 2. Headers de seguridad
  const inicio = await pedir('GET', '/');
  const csp = inicio.headers.get('content-security-policy') || '';
  revisar('2. Content-Security-Policy', csp.includes("default-src 'self'"), csp.slice(0, 60) + '...');
  revisar('2. X-Content-Type-Options', inicio.headers.get('x-content-type-options') === 'nosniff');
  revisar('2. X-Frame-Options', !!inicio.headers.get('x-frame-options'), inicio.headers.get('x-frame-options'));
  revisar('2. Sin X-Powered-By', !inicio.headers.get('x-powered-by'));
  if (BASE.startsWith('https://')) {
    revisar('2. Strict-Transport-Security (HSTS)', !!inicio.headers.get('strict-transport-security'), inicio.headers.get('strict-transport-security'));
  }

  // 3. Cookie de sesion
  const login = await pedir('POST', '/api/auth/login', { body: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
  const setCookie = login.headers.get('set-cookie') || '';
  revisar('3. Login correcto', login.status === 200, `status ${login.status}`);
  revisar('3. Cookie HttpOnly', /HttpOnly/i.test(setCookie));
  revisar('3. Cookie SameSite=Strict', /SameSite=Strict/i.test(setCookie));
  if (BASE.startsWith('https://')) revisar('3. Cookie Secure', /;\s*Secure/i.test(setCookie));
  revisar('3. El JWT no viene en el JSON', login.json && !login.json.token);
  const cookie = setCookie.split(';')[0];
  const csrf = login.json && login.json.csrfToken;

  // 4. Anti-CSRF
  const destino = { id_categoria: 1, nombre: 'Prueba CSRF', descripcion: 'No se deberia crear' };
  const sinToken = await pedir('POST', '/api/destinos', { body: destino, cookie });
  revisar('4. POST sin X-CSRF-Token -> 403', sinToken.status === 403, sinToken.json && sinToken.json.error);
  const tokenMalo = await pedir('POST', '/api/destinos', { body: destino, cookie, headers: { 'X-CSRF-Token': 'a'.repeat(64) } });
  revisar('4. POST con token CSRF falso -> 403', tokenMalo.status === 403);
  const otroSitio = await pedir('DELETE', '/api/resenas/999999', { cookie, headers: { 'X-CSRF-Token': csrf, Origin: 'https://sitio-malo.com' } });
  revisar('4. Peticion desde otro Origin -> 403', otroSitio.status === 403, otroSitio.json && otroSitio.json.error);
  const conToken = await pedir('DELETE', '/api/resenas/999999', { cookie, headers: { 'X-CSRF-Token': csrf } });
  revisar('4. Con cookie + token correcto si pasa (404 porque no existe)', conToken.status === 404);

  // 5. Inyeccion SQL
  const sqli = await pedir('POST', '/api/auth/login', { body: { email: "admin@depeerre.com'--", password: "' OR '1'='1" } });
  revisar('5. Login con inyeccion SQL no entra -> 401', sqli.status === 401, `status ${sqli.status}`);
  const sqli2 = await pedir('GET', '/api/destinos?categoria=1;DROP%20TABLE%20Destinos');
  revisar('5. Filtro con SQL -> 400', sqli2.status === 400);
  const sqli3 = await pedir('GET', "/api/destinos/1%20OR%201=1");
  revisar('5. Id con SQL -> 400', sqli3.status === 400);
  const siguen = await pedir('GET', '/api/destinos');
  revisar('5. La tabla Destinos sigue ahi', siguen.status === 200 && siguen.json.total > 0, `${siguen.json && siguen.json.total} destinos`);

  // 6. XSS: el texto se guarda como texto y el front lo escapa; el CSP no deja correr scripts inline
  revisar('6. CSP no permite scripts inline', !/script-src[^;]*'unsafe-inline'/.test(csp));
  const r404 = await pedir('GET', '/api/<script>alert(1)</script>');
  revisar('6. Las respuestas de la API son JSON (no HTML)', (r404.headers.get('content-type') || '').includes('application/json'));

  // 7. Autorizacion
  const sinSesion = await pedir('DELETE', '/api/destinos/1');
  revisar('7. DELETE sin sesion -> 401', sinSesion.status === 401);
  const contacto = await pedir('GET', '/api/contacto');
  revisar('7. Ver mensajes de contacto sin ser admin -> 401', contacto.status === 401);
  const registroAdmin = await pedir('POST', '/api/auth/register', {
    body: { nombre: 'Usuario Prueba', email: `prueba${Date.now()}@example.com`, password: 'Clave123', rol: 'admin' },
  });
  revisar('7. Registrarse no da rol admin', registroAdmin.json && registroAdmin.json.data && registroAdmin.json.data.rol === 'usuario',
    registroAdmin.json && registroAdmin.json.data && registroAdmin.json.data.rol);

  // 8. Errores sin detalles internos
  const jsonMalo = await fetch(BASE + '/api/contacto', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{malo' });
  const jm = await jsonMalo.json();
  revisar('8. JSON roto -> 400 con mensaje simple', jsonMalo.status === 400 && !/at |node_modules/.test(JSON.stringify(jm)), jm.error);

  // 9. Cerrar sesion
  const salir = await pedir('POST', '/api/auth/logout', { cookie });
  revisar('9. Logout borra la cookie', /depeerre_sesion=;/.test(salir.headers.get('set-cookie') || ''));

  // 10. Limite de intentos de login (va de ultimo porque bloquea la IP 15 min)
  if (process.argv.includes('--rate-limit')) {
    let ultimo = 0;
    for (let i = 0; i < 12; i++) {
      ultimo = (await pedir('POST', '/api/auth/login', { body: { email: 'nadie@x.com', password: 'mala123' } })).status;
    }
    revisar('10. Muchos intentos de login -> 429', ultimo === 429, `ultimo status ${ultimo}`);
  } else {
    console.log('--     10. Limite de intentos (correr con --rate-limit, bloquea la IP 15 minutos)');
  }

  console.log(`\nResultado: ${ok} OK, ${fallos} FALLO`);
  process.exit(fallos ? 1 : 0);
}

main().catch((e) => {
  console.error('No se pudo correr la prueba:', e.message);
  process.exit(1);
});
