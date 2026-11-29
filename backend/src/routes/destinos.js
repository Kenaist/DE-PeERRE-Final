// CRUD del recurso principal: Destinos.
//   GET    /api/destinos                 -> lista (filtros ?categoria= &activo=)
//   GET    /api/destinos/:id             -> uno por id
//   GET    /api/destinos/categoria/:id   -> por categoria
//   POST   /api/destinos                 -> crear (admin)
//   PUT    /api/destinos/:id             -> actualizar (admin)
//   DELETE /api/destinos/:id             -> eliminar (admin)
// Todas las consultas usan parametros (@param) para evitar inyeccion SQL.
const express = require('express');
const { sql, getPool } = require('../db');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { esTextoValido, esEnteroPositivo, esImagenBase64, Validador } = require('../utils/validators');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// SELECT base, incluye el nombre de la categoria.
const SELECT_BASE = `
  SELECT d.id_destino, d.id_categoria, c.nombre AS categoria,
         d.nombre, d.descripcion, d.lat_lon, d.imagen, d.activo, d.fecha_creado
  FROM dbo.Destinos d
  JOIN dbo.Categorias c ON c.id_categoria = d.id_categoria`;

// Listar (con filtros opcionales).
router.get('/', asyncHandler(async (req, res) => {
  const pool = await getPool();
  const request = pool.request();
  const condiciones = [];

  if (req.query.categoria !== undefined) {
    if (!esEnteroPositivo(req.query.categoria)) {
      throw ApiError.badRequest('El filtro "categoria" debe ser un entero positivo.');
    }
    request.input('categoria', sql.Int, Number(req.query.categoria));
    condiciones.push('d.id_categoria = @categoria');
  }

  if (req.query.activo !== undefined) {
    const activo = req.query.activo === 'true' || req.query.activo === '1';
    request.input('activo', sql.Bit, activo);
    condiciones.push('d.activo = @activo');
  }

  const where = condiciones.length ? ` WHERE ${condiciones.join(' AND ')}` : '';
  const result = await request.query(`${SELECT_BASE}${where} ORDER BY d.id_destino;`);

  res.json({ ok: true, total: result.recordset.length, data: result.recordset });
}));

// Por categoria.
router.get('/categoria/:id', asyncHandler(async (req, res) => {
  if (!esEnteroPositivo(req.params.id)) {
    throw ApiError.badRequest('El id de categoria debe ser un entero positivo.');
  }
  const pool = await getPool();
  const result = await pool.request()
    .input('categoria', sql.Int, Number(req.params.id))
    .query(`${SELECT_BASE} WHERE d.id_categoria = @categoria ORDER BY d.id_destino;`);

  res.json({ ok: true, total: result.recordset.length, data: result.recordset });
}));

// Uno por id.
router.get('/:id', asyncHandler(async (req, res) => {
  if (!esEnteroPositivo(req.params.id)) {
    throw ApiError.badRequest('El id debe ser un entero positivo.');
  }
  const pool = await getPool();
  const result = await pool.request()
    .input('id', sql.Int, Number(req.params.id))
    .query(`${SELECT_BASE} WHERE d.id_destino = @id;`);

  if (result.recordset.length === 0) {
    throw ApiError.notFound(`No existe el destino con id ${req.params.id}.`);
  }
  res.json({ ok: true, data: result.recordset[0] });
}));

// Crear (solo admin).
router.post('/', requireAdmin, asyncHandler(async (req, res) => {
  const { id_categoria, nombre, descripcion, lat_lon, imagen, activo } = req.body;

  // Validacion de los campos.
  const v = new Validador();
  v.check(esEnteroPositivo(id_categoria), 'id_categoria', 'id_categoria es obligatorio y debe ser un entero positivo.');
  v.check(esTextoValido(nombre, 100), 'nombre', 'nombre es obligatorio (texto, max 100 caracteres).');
  v.check(esTextoValido(descripcion), 'descripcion', 'descripcion es obligatoria.');
  if (lat_lon !== undefined && lat_lon !== null && lat_lon !== '') {
    v.check(esTextoValido(lat_lon, 100), 'lat_lon', 'lat_lon debe ser texto de hasta 100 caracteres.');
  }
  if (imagen) {
    v.check(esImagenBase64(imagen), 'imagen', 'La imagen debe ser JPG, PNG o WEBP y pesar menos de 1 MB.');
  }
  if (v.tieneErrores()) throw ApiError.badRequest('Datos invalidos.', v.errores);

  const pool = await getPool();

  // Reviso que la categoria exista (para dar 400 claro y no un error de FK).
  const cat = await pool.request()
    .input('cat', sql.Int, Number(id_categoria))
    .query('SELECT 1 FROM dbo.Categorias WHERE id_categoria = @cat;');
  if (cat.recordset.length === 0) {
    throw ApiError.badRequest(`La categoria ${id_categoria} no existe.`);
  }

  const result = await pool.request()
    .input('id_categoria', sql.Int, Number(id_categoria))
    .input('nombre', sql.NVarChar(100), nombre.trim())
    .input('descripcion', sql.NVarChar(sql.MAX), descripcion.trim())
    .input('lat_lon', sql.NVarChar(100), lat_lon ? String(lat_lon).trim() : null)
    .input('imagen', sql.NVarChar(sql.MAX), imagen || null)
    .input('activo', sql.Bit, activo === undefined ? 1 : (activo ? 1 : 0))
    .query(`
      INSERT INTO dbo.Destinos (id_categoria, nombre, descripcion, lat_lon, imagen, activo)
      OUTPUT INSERTED.id_destino, INSERTED.id_categoria, INSERTED.nombre,
             INSERTED.descripcion, INSERTED.lat_lon, INSERTED.imagen, INSERTED.activo, INSERTED.fecha_creado
      VALUES (@id_categoria, @nombre, @descripcion, @lat_lon, @imagen, @activo);`);

  res.status(201).json({ ok: true, mensaje: 'Destino creado.', data: result.recordset[0] });
}));

// Actualizar (solo admin).
router.put('/:id', requireAdmin, asyncHandler(async (req, res) => {
  if (!esEnteroPositivo(req.params.id)) {
    throw ApiError.badRequest('El id debe ser un entero positivo.');
  }
  const { id_categoria, nombre, descripcion, lat_lon, imagen, activo } = req.body;

  const v = new Validador();
  v.check(esEnteroPositivo(id_categoria), 'id_categoria', 'id_categoria es obligatorio y debe ser un entero positivo.');
  v.check(esTextoValido(nombre, 100), 'nombre', 'nombre es obligatorio (texto, max 100 caracteres).');
  v.check(esTextoValido(descripcion), 'descripcion', 'descripcion es obligatoria.');
  if (imagen) {
    v.check(esImagenBase64(imagen), 'imagen', 'La imagen debe ser JPG, PNG o WEBP y pesar menos de 1 MB.');
  }
  if (v.tieneErrores()) throw ApiError.badRequest('Datos invalidos.', v.errores);

  // Si no mandan "imagen" se deja la que tenia. Si mandan null o "" se quita.
  const cambiarImagen = imagen !== undefined;

  const pool = await getPool();

  const cat = await pool.request()
    .input('cat', sql.Int, Number(id_categoria))
    .query('SELECT 1 FROM dbo.Categorias WHERE id_categoria = @cat;');
  if (cat.recordset.length === 0) {
    throw ApiError.badRequest(`La categoria ${id_categoria} no existe.`);
  }

  const result = await pool.request()
    .input('id', sql.Int, Number(req.params.id))
    .input('id_categoria', sql.Int, Number(id_categoria))
    .input('nombre', sql.NVarChar(100), nombre.trim())
    .input('descripcion', sql.NVarChar(sql.MAX), descripcion.trim())
    .input('lat_lon', sql.NVarChar(100), lat_lon ? String(lat_lon).trim() : null)
    .input('imagen', sql.NVarChar(sql.MAX), imagen || null)
    .input('cambiar_imagen', sql.Bit, cambiarImagen ? 1 : 0)
    .input('activo', sql.Bit, activo === undefined ? 1 : (activo ? 1 : 0))
    .query(`
      UPDATE dbo.Destinos
      SET id_categoria = @id_categoria, nombre = @nombre, descripcion = @descripcion,
          lat_lon = @lat_lon, activo = @activo,
          imagen = CASE WHEN @cambiar_imagen = 1 THEN @imagen ELSE imagen END
      OUTPUT INSERTED.id_destino, INSERTED.id_categoria, INSERTED.nombre,
             INSERTED.descripcion, INSERTED.lat_lon, INSERTED.imagen, INSERTED.activo, INSERTED.fecha_creado
      WHERE id_destino = @id;`);

  if (result.recordset.length === 0) {
    throw ApiError.notFound(`No existe el destino con id ${req.params.id}.`);
  }
  res.json({ ok: true, mensaje: 'Destino actualizado.', data: result.recordset[0] });
}));

// Eliminar (solo admin).
router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
  if (!esEnteroPositivo(req.params.id)) {
    throw ApiError.badRequest('El id debe ser un entero positivo.');
  }
  const pool = await getPool();
  const result = await pool.request()
    .input('id', sql.Int, Number(req.params.id))
    .query('DELETE FROM dbo.Destinos OUTPUT DELETED.id_destino WHERE id_destino = @id;');

  if (result.recordset.length === 0) {
    throw ApiError.notFound(`No existe el destino con id ${req.params.id}.`);
  }
  res.json({ ok: true, mensaje: `Destino ${req.params.id} eliminado.` });
}));

module.exports = router;
