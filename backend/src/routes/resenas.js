// Resenas de los destinos.
//   GET  /api/resenas          -> lista (filtro ?destino=)
//   POST /api/resenas          -> crear (usuario con token)
//   DELETE /api/resenas/:id    -> eliminar (admin)
const express = require('express');
const { sql, getPool } = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { esEnteroPositivo, esEnteroEnRango, Validador } = require('../utils/validators');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const SELECT_BASE = `
  SELECT r.id_resena, r.id_usuario, u.nombre AS usuario,
         r.id_destino, d.nombre AS destino, r.rating, r.comentario, r.fecha
  FROM dbo.Resenas r
  JOIN dbo.Usuarios u ON u.id_usuario = r.id_usuario
  JOIN dbo.Destinos d ON d.id_destino = r.id_destino`;

router.get('/', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const request = pool.request();
  let where = '';

  if (req.query.destino !== undefined) {
    if (!esEnteroPositivo(req.query.destino)) {
      throw ApiError.badRequest('El filtro "destino" debe ser un entero positivo.');
    }
    request.input('destino', sql.Int, Number(req.query.destino));
    where = ' WHERE r.id_destino = @destino';
  }

  const result = await request.query(`${SELECT_BASE}${where} ORDER BY r.fecha DESC;`);
  res.json({ ok: true, total: result.recordset.length, data: result.recordset });
}));

router.post('/', requireAuth, asyncHandler(async (req, res) => {
  const { id_destino, rating, comentario } = req.body;
  const id_usuario = req.usuario.id; // viene del token

  const v = new Validador();
  v.check(esEnteroPositivo(id_destino), 'id_destino', 'id_destino es obligatorio y debe ser un entero positivo.');
  v.check(esEnteroEnRango(rating, 1, 5), 'rating', 'rating es obligatorio y debe ser un entero entre 1 y 5.');
  if (v.tieneErrores()) throw ApiError.badRequest('Datos invalidos.', v.errores);

  const pool = await getPool();

  // Reviso que el destino exista.
  const dest = await pool.request()
    .input('d', sql.Int, Number(id_destino))
    .query('SELECT 1 FROM dbo.Destinos WHERE id_destino = @d;');
  if (dest.recordset.length === 0) {
    throw ApiError.badRequest(`El destino ${id_destino} no existe.`);
  }

  const result = await pool.request()
    .input('id_usuario', sql.Int, id_usuario)
    .input('id_destino', sql.Int, Number(id_destino))
    .input('rating', sql.TinyInt, Number(rating))
    .input('comentario', sql.NVarChar(sql.MAX), comentario ? String(comentario).trim() : null)
    .query(`
      INSERT INTO dbo.Resenas (id_usuario, id_destino, rating, comentario)
      OUTPUT INSERTED.id_resena, INSERTED.id_usuario, INSERTED.id_destino,
             INSERTED.rating, INSERTED.comentario, INSERTED.fecha
      VALUES (@id_usuario, @id_destino, @rating, @comentario);`);

  res.status(201).json({ ok: true, mensaje: 'Resena creada.', data: result.recordset[0] });
}));

// Eliminar una resena (solo admin, para moderar comentarios).
router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  if (!esEnteroPositivo(req.params.id)) {
    throw ApiError.badRequest('El id debe ser un entero positivo.');
  }
  const pool = await getPool();
  const result = await pool.request()
    .input('id', sql.Int, Number(req.params.id))
    .query('DELETE FROM dbo.Resenas OUTPUT DELETED.id_resena WHERE id_resena = @id;');

  if (result.recordset.length === 0) {
    throw ApiError.notFound(`No existe la resena con id ${req.params.id}.`);
  }
  res.json({ ok: true, mensaje: `Resena ${req.params.id} eliminada.` });
}));

module.exports = router;
