// Manejo central de errores y ruta 404.
// Convierte los errores en respuestas JSON con el codigo HTTP correcto.
const config = require('../config');
const ApiError = require('../utils/ApiError');

// Cuando la URL no existe.
function notFoundHandler(req, res, next) {
  next(new ApiError(404, `Ruta no encontrada: ${req.method} ${req.path}`));
}

// Manejador de errores (va al final, lleva 4 parametros).
function errorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  let status = err.status || 500;
  let message = err.message || 'Error interno del servidor';
  const details = err.details || undefined;

  // Errores que devuelve SQL Server (vienen en err.number).
  if (err.number === 2627 || err.number === 2601) {
    status = 409;
    message = 'Ya existe un registro con ese valor unico (por ejemplo, el email).';
  } else if (err.number === 547) {
    status = 400;
    message = 'Violacion de integridad: revisa las llaves foraneas o los valores permitidos.';
  } else if (err.type === 'entity.parse.failed') {
    message = 'El JSON enviado no es valido.';
  } else if (err.type === 'entity.too.large') {
    message = 'Lo que se envio es demasiado grande.';
  }

  if (status >= 500) {
    console.error(`Error ${status} en ${req.method} ${req.originalUrl}:`, err);
    // En produccion no muestro el detalle del error (puede tener datos internos).
    if (config.produccion) message = 'Error interno del servidor. Intenta mas tarde.';
  } else {
    console.warn(`Aviso ${status} en ${req.method} ${req.originalUrl}: ${message}`);
  }

  res.status(status).json({
    ok: false,
    error: message,
    ...(details ? { detalles: details } : {}),
  });
}

module.exports = { notFoundHandler, errorHandler };
