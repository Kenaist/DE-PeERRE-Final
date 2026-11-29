// Validaciones de los campos que llegan en el body (lado servidor).

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Texto no vacio (y opcional: con largo maximo).
function esTextoValido(valor, maxLargo) {
  if (typeof valor !== 'string') return false;
  const limpio = valor.trim();
  if (limpio.length === 0) return false;
  if (maxLargo && limpio.length > maxLargo) return false;
  return true;
}

// Email con formato valido.
function esEmail(valor) {
  return typeof valor === 'string' && EMAIL_REGEX.test(valor.trim());
}

// Contrasena: minimo 6 caracteres, con al menos una letra y un numero.
function esPasswordValida(valor) {
  return typeof valor === 'string' && valor.length >= 6 && valor.length <= 100
    && /[A-Za-z]/.test(valor) && /\d/.test(valor);
}

// Entero positivo (para ids y parametros).
function esEnteroPositivo(valor) {
  if (valor === null || valor === undefined || valor === '') return false;
  const n = Number(valor);
  return Number.isInteger(n) && n > 0;
}

// Entero dentro de un rango (para el rating 1-5).
function esEnteroEnRango(valor, min, max) {
  const n = Number(valor);
  return Number.isInteger(n) && n >= min && n <= max;
}

// Imagen en base64 (jpg, png o webp) y que no pase del tamano maximo.
const IMAGEN_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const MAX_IMAGEN = 1500000; // ~1.1 MB de imagen

function esImagenBase64(valor) {
  return typeof valor === 'string' && valor.length <= MAX_IMAGEN && IMAGEN_REGEX.test(valor);
}

// Pequena ayuda para ir juntando los errores de validacion.
class Validador {
  constructor() {
    this.errores = [];
  }
  check(condicion, campo, mensaje) {
    if (!condicion) this.errores.push({ campo, mensaje });
    return this;
  }
  tieneErrores() {
    return this.errores.length > 0;
  }
}

module.exports = {
  esTextoValido,
  esEmail,
  esPasswordValida,
  esEnteroPositivo,
  esEnteroEnRango,
  esImagenBase64,
  Validador,
};
