// Categorias: listar y crear.
//   GET  /api/categorias
//   POST /api/categorias  (admin)
const express = require('express');
const { sql, getPool } = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { esTextoValido, Validador } = require('../utils/validators');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const result = await pool.request()
    .query('SELECT id_categoria, nombre FROM dbo.Categorias ORDER BY id_categoria;');
  res.json({ ok: true, total: result.recordset.length, data: result.recordset });
}));

router.post('/', requireAdmin, asyncHandler(async (req, res) => {
  const { nombre } = req.body;

  const v = new Validador();
  v.check(esTextoValido(nombre, 50), 'nombre', 'nombre es obligatorio (texto, max 50 caracteres).');
  if (v.tieneErrores()) throw ApiError.badRequest('Datos invalidos.', v.errores);

  const pool = await getPool();
  const result = await pool.request()
    .input('nombre', sql.NVarChar(50), nombre.trim())
    .query(`
      INSERT INTO dbo.Categorias (nombre)
      OUTPUT INSERTED.id_categoria, INSERTED.nombre
      VALUES (@nombre);`);

  res.status(201).json({ ok: true, mensaje: 'Categoria creada.', data: result.recordset[0] });
}));

module.exports = router;
