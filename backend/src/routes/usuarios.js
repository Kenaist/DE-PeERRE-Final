// Lista de usuarios registrados (solo el admin).
//   GET /api/usuarios
// Nunca devuelvo el hash de la contrasena.
const express = require('express');
const { getPool } = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAdmin, asyncHandler(async (req, res) => {
  const pool = await getPool();
  let result;
  try {
    result = await pool.request().query(`
      SELECT id_usuario, nombre, email, rol, fecha_registro, ultimo_login
      FROM dbo.Usuarios
      ORDER BY id_usuario;`);
  } catch (e) {
    // Si la BD de SQL Server es de antes y no tiene la columna ultimo_login
    result = await pool.request().query(`
      SELECT id_usuario, nombre, email, rol, fecha_registro, NULL AS ultimo_login
      FROM dbo.Usuarios
      ORDER BY id_usuario;`);
  }
  res.json({ ok: true, total: result.recordset.length, data: result.recordset });
}));

module.exports = router;
