// Error con codigo HTTP para responder con el status correcto.
// Me evita repetir el mismo objeto de error en cada ruta.
class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }

  static badRequest(message, details) {
    return new ApiError(400, message, details);
  }
  static unauthorized(message = 'No autorizado') {
    return new ApiError(401, message);
  }
  static forbidden(message = 'Acceso denegado') {
    return new ApiError(403, message);
  }
  static notFound(message = 'Recurso no encontrado') {
    return new ApiError(404, message);
  }
  static conflict(message) {
    return new ApiError(409, message);
  }
}

module.exports = ApiError;
