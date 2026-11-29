// Envuelve las funciones async para no repetir try/catch en cada ruta.
// Si algo falla, el error pasa al manejador central con next().
module.exports = function asyncHandler(fn) {
  return function (req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
