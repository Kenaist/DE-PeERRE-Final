// Registro, inicio de sesion y cierre de sesion.
//   POST /api/auth/register  -> crea un usuario (contrasena con bcrypt)
//   POST /api/auth/login     -> revisa credenciales y pone la cookie de sesion
//   GET  /api/auth/me        -> dice quien tiene la sesion abierta (y da el token CSRF)
//   POST /api/auth/logout    -> borra la cookie
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const { sql, getPool } = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { esTextoValido, esEmail, esPasswordValida, Validador } = require('../utils/validators');
const { requireAuth, opcionesCookie, COOKIE_SESION } = require('../middleware/auth');
const { generarTokenCsrf } = require('../middleware/csrf');

const router = express.Router();

// Maximo 10 intentos cada 15 minutos por IP (para que no adivinen contrasenas a la fuerza).
const limiteIntentos = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  validate: false,
  // Azure manda la IP como "1.2.3.4:5678", le quito el puerto
  keyGenerator: (req) => String(req.ip || '').replace(/^(\d+\.\d+\.\d+\.\d+):\d+$/, '$1'),
  handler: (req, res, next) => next(new ApiError(429, 'Demasiados intentos. Espera unos minutos y prueba otra vez.')),
});

// Cuanto dura la sesion en milisegundos (sale del mismo JWT).
function duracionMs(token) {
  const { exp, iat } = jwt.decode(token);
  return (exp - iat) * 1000;
}

function abrirSesion(res, usuario) {
  const csrf = generarTokenCsrf();
  const token = jwt.sign(
    { id: usuario.id_usuario, nombre: usuario.nombre, email: usuario.email, rol: usuario.rol, csrf },
    config.jwtSecret,
    { expiresIn: config.jwtExpiraEn, algorithm: 'HS256' }
  );
  const ms = duracionMs(token);
  res.cookie(COOKIE_SESION, token, opcionesCookie(ms));
  return { csrf, expira: Date.now() + ms };
}

router.post('/register', limiteIntentos, asyncHandler(async (req, res) => {
  const { nombre, email, password } = req.body;

  const v = new Validador();
  v.check(esTextoValido(nombre, 100), 'nombre', 'nombre es obligatorio (max 100 caracteres).');
  v.check(esEmail(email), 'email', 'email es obligatorio y debe tener formato valido.');
  v.check(esPasswordValida(password), 'password', 'password es obligatorio (minimo 6 caracteres, con letras y numeros).');
  if (v.tieneErrores()) throw ApiError.badRequest('Datos invalidos.', v.errores);

  const pool = await getPool();

  // Reviso que el email no este repetido (ademas del UNIQUE en la BD).
  const existe = await pool.request()
    .input('email', sql.NVarChar(150), email.trim().toLowerCase())
    .query('SELECT 1 FROM dbo.Usuarios WHERE email = @email;');
  if (existe.recordset.length > 0) {
    throw ApiError.conflict('Ya existe un usuario con ese email.');
  }

  const hash = await bcrypt.hash(password, 10);

  // El rol siempre es 'usuario'; nadie se puede registrar como admin desde la API.
  const result = await pool.request()
    .input('nombre', sql.NVarChar(100), nombre.trim())
    .input('email', sql.NVarChar(150), email.trim().toLowerCase())
    .input('hash', sql.NVarChar(255), hash)
    .query(`
      INSERT INTO dbo.Usuarios (nombre, email, password_hash, rol)
      OUTPUT INSERTED.id_usuario, INSERTED.nombre, INSERTED.email, INSERTED.rol
      VALUES (@nombre, @email, @hash, 'usuario');`);

  res.status(201).json({ ok: true, mensaje: 'Usuario registrado.', data: result.recordset[0] });
}));

router.post('/login', limiteIntentos, asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const v = new Validador();
  v.check(esEmail(email), 'email', 'email es obligatorio y debe tener formato valido.');
  v.check(esTextoValido(password), 'password', 'password es obligatorio.');
  if (v.tieneErrores()) throw ApiError.badRequest('Datos invalidos.', v.errores);

  const pool = await getPool();
  const result = await pool.request()
    .input('email', sql.NVarChar(150), email.trim().toLowerCase())
    .query('SELECT id_usuario, nombre, email, password_hash, rol FROM dbo.Usuarios WHERE email = @email;');

  const usuario = result.recordset[0];
  // Mismo mensaje si el email no existe o la clave es incorrecta.
  if (!usuario || !(await bcrypt.compare(password, usuario.password_hash))) {
    throw ApiError.unauthorized('Credenciales incorrectas.');
  }

  // Guardo cuando fue su ultimo inicio de sesion (lo ve el admin en la pantalla Usuarios)
  // y lo anoto en el registro del servidor.
  try {
    await pool.request()
      .input('id', sql.Int, usuario.id_usuario)
      .input('ahora', sql.DateTime2, new Date())
      .query('UPDATE dbo.Usuarios SET ultimo_login = @ahora WHERE id_usuario = @id;');
  } catch (e) {
    console.warn('No se pudo guardar ultimo_login (falta correr 05_ultimo_login.sql?):', e.message);
  }
  console.log(`Inicio de sesion: ${usuario.email} (${usuario.rol})`);

  const { csrf, expira } = abrirSesion(res, usuario);
  // El JWT NO va en la respuesta, solo en la cookie HttpOnly.
  res.json({
    ok: true,
    mensaje: 'Sesion iniciada.',
    csrfToken: csrf,
    expira,
    usuario: { id: usuario.id_usuario, nombre: usuario.nombre, rol: usuario.rol },
  });
}));

// Si no hay cookie respondo usuario: null (no es un error, solo no hay sesion).
function siHaySesion(req, res, next) {
  if (!req.cookies[COOKIE_SESION]) return res.json({ ok: true, usuario: null });
  requireAuth(req, res, next);
}

router.get('/me', siHaySesion, (req, res) => {
  const u = req.usuario;
  res.json({
    ok: true,
    csrfToken: u.csrf,
    expira: u.exp * 1000,
    usuario: { id: u.id, nombre: u.nombre, rol: u.rol },
  });
});

router.post('/logout', (req, res) => {
  res.clearCookie(COOKIE_SESION, opcionesCookie());
  res.json({ ok: true, mensaje: 'Sesion cerrada.' });
});

module.exports = router;
