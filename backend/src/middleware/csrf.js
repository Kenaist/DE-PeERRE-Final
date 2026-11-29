// Proteccion contra CSRF (tambien le dicen XSRF).
//
// Como la sesion va en una cookie, el navegador la manda sola en cada peticion.
// Un sitio malo podria intentar mandar un POST a mi API usando la cookie del usuario.
// Para evitarlo uso tres cosas:
//   1. La cookie de sesion es SameSite=Strict (el navegador no la manda desde otro sitio).
//   2. revisarOrigen: si la peticion cambia datos y trae un Origin de otro dominio, se rechaza.
//   3. Token anti-CSRF: al iniciar sesion la API genera un token al azar que va
//      dentro del JWT y tambien se le da al front. El front lo manda en el header
//      X-CSRF-Token y la API compara los dos (verificarCsrf).
const crypto = require('crypto');
const config = require('../config');
const ApiError = require('../utils/ApiError');

const METODOS_SEGUROS = ['GET', 'HEAD', 'OPTIONS'];

function generarTokenCsrf() {
  return crypto.randomBytes(32).toString('hex');
}

function revisarOrigen(req, res, next) {
  if (METODOS_SEGUROS.includes(req.method)) return next();

  const origen = req.headers.origin;
  if (!origen) return next(); // Postman, curl, etc. no mandan Origin

  let host;
  try {
    host = new URL(origen).host;
  } catch (e) {
    return next(ApiError.forbidden('Origen no permitido.'));
  }
  if (host === req.headers.host || config.corsOrigins.includes(origen)) return next();

  next(ApiError.forbidden('Origen no permitido.'));
}

// Se usa despues de leer el JWT (req.usuario ya existe).
function verificarCsrf(req, res, next) {
  if (METODOS_SEGUROS.includes(req.method)) return next();

  const delHeader = String(req.headers['x-csrf-token'] || '');
  const delToken = String(req.usuario.csrf || '');

  const a = Buffer.from(delHeader);
  const b = Buffer.from(delToken);
  // timingSafeEqual compara sin dar pistas por el tiempo que tarda
  if (a.length === 0 || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(ApiError.forbidden('Token CSRF invalido o ausente.'));
  }
  next();
}

module.exports = { generarTokenCsrf, revisarOrigen, verificarCsrf };
