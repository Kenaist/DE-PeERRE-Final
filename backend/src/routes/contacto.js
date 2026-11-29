// Mensajes del formulario de contacto.
//   POST /api/contacto  (publico)
//   GET  /api/contacto  (admin)
const express = require('express');
const { sql, getPool } = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { esTextoValido, esEmail, Validador } = require('../utils/validators');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.post('/', asyncHandler(async (req, res) => {
  const { nombre, email, mensaje } = req.body;

  const v = new Validador();
  v.check(esTextoValido(nombre, 100), 'nombre', 'nombre es obligatorio (max 100 caracteres).');
  v.check(esEmail(email), 'email', 'email es obligatorio y debe tener formato valido.');
  v.check(esTextoValido(mensaje), 'mensaje', 'mensaje es obligatorio.');
  if (v.tieneErrores()) throw ApiError.badRequest('Datos invalidos.', v.errores);

  const pool = await getPool();
  const result = await pool.request()
    .input('nombre', sql.NVarChar(100), nombre.trim())
    .input('email', sql.NVarChar(150), email.trim())
    .input('mensaje', sql.NVarChar(sql.MAX), mensaje.trim())
    .query(`
      INSERT INTO dbo.Contacto (nombre, email, mensaje)
      OUTPUT INSERTED.id_mensaje, INSERTED.nombre, INSERTED.email, INSERTED.mensaje, INSERTED.fecha
      VALUES (@nombre, @email, @mensaje);`);

  res.status(201).json({ ok: true, mensaje: 'Mensaje recibido. Gracias por tu sugerencia.', data: result.recordset[0] });
}));

router.get('/', requireAdmin, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .query('SELECT id_mensaje, nombre, email, mensaje, fecha FROM dbo.Contacto ORDER BY fecha DESC;');
  res.json({ ok: true, total: result.recordset.length, data: result.recordset });
}));

module.exports = router;
