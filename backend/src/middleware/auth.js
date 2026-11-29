// Middleware de autenticacion.
// En la Parte 4 el JWT ya no se guarda en el navegador con JavaScript (sessionStorage),
// ahora va en una cookie HttpOnly que JavaScript no puede leer (asi un XSS no lo roba).
//   requireAuth  -> pide una sesion valida (y el token CSRF si cambia datos).
//   requireAdmin -> ademas pide que el usuario sea admin.
const jwt = require('jsonwebtoken');
const config = require('../config');
const ApiError = require('../utils/ApiError');
const { verificarCsrf } = require('./csrf');

const COOKIE_SESION = 'depeerre_sesion';

// Opciones de la cookie de sesion.
function opcionesCookie(maxAgeMs) {
  return {
    httpOnly: true,               // JavaScript no la puede leer
    secure: config.produccion,    // solo viaja por HTTPS (en local es http)
    sameSite: 'strict',           // no se manda desde otros sitios
    path: '/',
    ...(maxAgeMs ? { maxAge: maxAgeMs } : {}),
  };
}

function requireAuth(req, res, next) {
  const token = req.cookies && req.cookies[COOKIE_SESION];
  if (!token) {
    return next(ApiError.unauthorized('Necesitas iniciar sesion.'));
  }

  try {
    req.usuario = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] }); // { id, nombre, email, rol, csrf }
  } catch (e) {
    res.clearCookie(COOKIE_SESION, opcionesCookie());
    return next(ApiError.unauthorized('La sesion expiro. Inicia sesion otra vez.'));
  }
  verificarCsrf(req, res, next);
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (req.usuario.rol !== 'admin') {
      return next(ApiError.forbidden('Esta accion requiere rol de administrador.'));
    }
    next();
  });
}

module.exports = { requireAuth, requireAdmin, opcionesCookie, COOKIE_SESION };
