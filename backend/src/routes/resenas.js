// Resenas de los destinos.
//   GET    /api/resenas          -> lista (filtro ?destino=)
//   POST   /api/resenas          -> crear (usuario con sesion, una por destino)
//   PUT    /api/resenas/:id      -> editar (solo el que la escribio)
//   DELETE /api/resenas/:id      -> borrar (el que la escribio o el admin)
const express = require('express');
const { sql, getPool } = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { esEnteroPositivo, esEnteroEnRango, Validador } = require('../utils/validators');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const SELECT_BASE = `
  SELECT r.id_resena, r.id_usuario, u.nombre AS usuario,
         r.id_destino, d.nombre AS destino, r.rating, r.comentario, r.fecha
  FROM dbo.Resenas r
  JOIN dbo.Usuarios u ON u.id_usuario = r.id_usuario
  JOIN dbo.Destinos d ON d.id_destino = r.id_destino`;

// Rating de 1 a 5 y comentario opcional de hasta 500 caracteres.
function validarResena(body, v) {
  v.check(esEnteroEnRango(body.rating, 1, 5), 'rating', 'rating es obligatorio y debe ser un entero entre 1 y 5.');
  const c = body.comentario;
  v.check(c === undefined || c === null || (typeof c === 'string' && c.trim().length <= 500),
    'comentario', 'comentario debe ser texto de hasta 500 caracteres.');
}

function textoComentario(c) {
  return c && String(c).trim() ? String(c).trim() : null;
}

// Busco una resena por id (404 si no existe).
async function buscarResena(pool, idTexto) {
  if (!esEnteroPositivo(idTexto)) throw ApiError.badRequest('El id debe ser un entero positivo.');
  const r = await pool.request()
    .input('id', sql.Int, Number(idTexto))
    .query('SELECT id_resena, id_usuario, id_destino FROM dbo.Resenas WHERE id_resena = @id;');
  if (r.recordset.length === 0) throw ApiError.notFound(`No existe la resena con id ${idTexto}.`);
  return r.recordset[0];
}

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
  const id_usuario = req.usuario.id; // viene de la sesion

  const v = new Validador();
  v.check(esEnteroPositivo(id_destino), 'id_destino', 'id_destino es obligatorio y debe ser un entero positivo.');
  validarResena(req.body, v);
  if (v.tieneErrores()) throw ApiError.badRequest('Datos invalidos.', v.errores);

  const pool = await getPool();

  const dest = await pool.request()
    .input('d', sql.Int, Number(id_destino))
    .query('SELECT 1 FROM dbo.Destinos WHERE id_destino = @d;');
  if (dest.recordset.length === 0) {
    throw ApiError.badRequest(`El destino ${id_destino} no existe.`);
  }

  // Solo una resena por persona en cada lugar.
  const ya = await pool.request()
    .input('u', sql.Int, id_usuario)
    .input('d', sql.Int, Number(id_destino))
    .query('SELECT 1 FROM dbo.Resenas WHERE id_usuario = @u AND id_destino = @d;');
  if (ya.recordset.length > 0) {
    throw ApiError.conflict('Ya escribiste una reseña de este lugar. Puedes editarla o borrarla.');
  }

  const result = await pool.request()
    .input('id_usuario', sql.Int, id_usuario)
    .input('id_destino', sql.Int, Number(id_destino))
    .input('rating', sql.TinyInt, Number(rating))
    .input('comentario', sql.NVarChar(sql.MAX), textoComentario(comentario))
    .query(`
      INSERT INTO dbo.Resenas (id_usuario, id_destino, rating, comentario)
      OUTPUT INSERTED.id_resena, INSERTED.id_usuario, INSERTED.id_destino,
             INSERTED.rating, INSERTED.comentario, INSERTED.fecha
      VALUES (@id_usuario, @id_destino, @rating, @comentario);`);

  res.status(201).json({ ok: true, mensaje: 'Resena creada.', data: result.recordset[0] });
}));

// Editar: solo el que la escribio (ni el admin puede cambiar lo que dijo otra persona).
router.put('/:id', requireAuth, asyncHandler(async (req, res) => {
  const v = new Validador();
  validarResena(req.body, v);
  if (v.tieneErrores()) throw ApiError.badRequest('Datos invalidos.', v.errores);

  const pool = await getPool();
  const resena = await buscarResena(pool, req.params.id);
  if (resena.id_usuario !== req.usuario.id) {
    throw ApiError.forbidden('Solo puedes editar tus propias reseñas.');
  }

  const result = await pool.request()
    .input('id', sql.Int, resena.id_resena)
    .input('rating', sql.TinyInt, Number(req.body.rating))
    .input('comentario', sql.NVarChar(sql.MAX), textoComentario(req.body.comentario))
    .query(`
      UPDATE dbo.Resenas SET rating = @rating, comentario = @comentario
      OUTPUT INSERTED.id_resena, INSERTED.id_usuario, INSERTED.id_destino,
             INSERTED.rating, INSERTED.comentario, INSERTED.fecha
      WHERE id_resena = @id;`);

  res.json({ ok: true, mensaje: 'Resena actualizada.', data: result.recordset[0] });
}));

// Borrar: el que la escribio o el admin (para moderar comentarios).
router.delete('/:id', requireAuth, asyncHandler(async (req, res) => {
  const pool = await getPool();
  const resena = await buscarResena(pool, req.params.id);
  if (resena.id_usuario !== req.usuario.id && req.usuario.rol !== 'admin') {
    throw ApiError.forbidden('Solo puedes borrar tus propias reseñas.');
  }

  await pool.request()
    .input('id', sql.Int, resena.id_resena)
    .query('DELETE FROM dbo.Resenas OUTPUT DELETED.id_resena WHERE id_resena = @id;');

  res.json({ ok: true, mensaje: `Resena ${resena.id_resena} eliminada.` });
}));

module.exports = router;
