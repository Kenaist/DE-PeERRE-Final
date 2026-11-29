/*
  DE-PeERRE - Parte 2
  Datos de prueba (seed)
  Autor: Kenai R. Caraballo Oliveras

  Inserta datos de ejemplo en las 5 tablas. Se puede volver a correr.
  Las llaves foraneas se buscan por nombre/email, asi los datos quedan
  bien sin importar el valor de los IDENTITY.

  Contrasenas de prueba (guardadas como hash bcrypt):
    admin@depeerre.com -> Admin123  (admin)
    demo@depeerre.com  -> Demo1234  (usuario)

  Correr despues de 01_schema.sql.
*/

USE DE_PeERRE;
GO

-- Limpio los datos (hijas primero).
DELETE FROM dbo.Resenas;
DELETE FROM dbo.Destinos;
DELETE FROM dbo.Categorias;
DELETE FROM dbo.Contacto;
DELETE FROM dbo.Usuarios;
GO

-- Usuarios
INSERT INTO dbo.Usuarios (nombre, email, password_hash, rol) VALUES
 (N'Kenai Caraballo', N'admin@depeerre.com', N'$2a$10$LA5z7R5PxgvoG.8CWy5lzORaoBTd3OpfZhn0gRyahWc.GMFVYnmpy', N'admin'),
 (N'Usuario Demo',    N'demo@depeerre.com',  N'$2a$10$sCGDdVUAjPk7TiprYo0AO.IDzWOa3LgEZ.aEfzHCvpw55OFF/c4j2', N'usuario');
GO

-- Categorias
INSERT INTO dbo.Categorias (nombre) VALUES
 (N'Playa'),
 (N'Montaña'),
 (N'Cultura'),
 (N'Eco-Turismo');
GO

-- Destinos (el id_categoria se busca por el nombre de la categoria).
INSERT INTO dbo.Destinos (id_categoria, nombre, descripcion, lat_lon, activo)
SELECT c.id_categoria, d.nombre, d.descripcion, d.lat_lon, 1
FROM (VALUES
 (N'Playa',       N'Playa Buyé, Cabo Rojo',
     N'Playa de aguas tranquilas en el suroeste, ideal para familias y atardeceres. Recoge tu basura y evita dejar plásticos en la arena.',
     N'18.0501,-67.1988'),
 (N'Playa',       N'Playas del este, Fajardo',
     N'Zona popular para snorkel y paseos en bote hacia islas pequeñas. Respeta la vida marina y no toques los corales.',
     N'18.3695,-65.6348'),
 (N'Playa',       N'Playa Jaboncillo, Guayanilla',
     N'Playa tranquila del sur, perfecta para relajarse. Mantente en las áreas seguras y respeta la fauna local.',
     N'17.9710,-66.7920'),
 (N'Montaña',     N'Montañas de Adjuntas',
     N'Clima fresco y vistas panorámicas, ideal para senderismo y visitas a fincas de café. Sigue las veredas marcadas.',
     N'18.1627,-66.7224'),
 (N'Cultura',     N'Cultura boricua (Ponce / Viejo San Juan)',
     N'Festivales, música típica y gastronomía local. Apoya a los comercios y artesanos que mantienen nuestras tradiciones.',
     N'18.0111,-66.6141'),
 (N'Eco-Turismo', N'Reserva Las Cabezas de San Juan, Fajardo',
     N'Recorridos guiados sobre flora, fauna y ecosistemas costeros. Sigue siempre las instrucciones del personal.',
     N'18.3815,-65.6181')
) AS d(categoria, nombre, descripcion, lat_lon)
JOIN dbo.Categorias c ON c.nombre = d.categoria;
GO

-- Resenas (usuario por email, destino por nombre).
INSERT INTO dbo.Resenas (id_usuario, id_destino, rating, comentario)
SELECT u.id_usuario, de.id_destino, r.rating, r.comentario
FROM (VALUES
 (N'demo@depeerre.com',  N'Playa Buyé, Cabo Rojo',                        5, N'Hermoso atardecer y bien limpio. Volvería.'),
 (N'demo@depeerre.com',  N'Montañas de Adjuntas',                         4, N'Vistas increíbles, pero lleva abrigo porque refresca.'),
 (N'admin@depeerre.com', N'Reserva Las Cabezas de San Juan, Fajardo',     5, N'El recorrido guiado vale totalmente la pena.')
) AS r(email, destino, rating, comentario)
JOIN dbo.Usuarios u  ON u.email  = r.email
JOIN dbo.Destinos de ON de.nombre = r.destino;
GO

-- Contacto
INSERT INTO dbo.Contacto (nombre, email, mensaje) VALUES
 (N'Maria Rivera', N'maria@example.com', N'Me encantó la página, sugiero añadir la playa Crash Boat en Aguadilla.'),
 (N'Jose Torres',  N'jose@example.com',  N'Buen recurso para planificar viajes responsables en familia.');
GO

PRINT 'Datos de prueba insertados.';
GO

-- Chequeo rapido.
SELECT 'Usuarios'   AS tabla, COUNT(*) AS filas FROM dbo.Usuarios
UNION ALL SELECT 'Categorias', COUNT(*) FROM dbo.Categorias
UNION ALL SELECT 'Destinos',   COUNT(*) FROM dbo.Destinos
UNION ALL SELECT 'Resenas',    COUNT(*) FROM dbo.Resenas
UNION ALL SELECT 'Contacto',   COUNT(*) FROM dbo.Contacto;
GO
