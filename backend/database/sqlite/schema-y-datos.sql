/*
  DE-PeERRE - Parte 4
  Las mismas tablas y datos de prueba de 01_schema.sql y 02_seed.sql, pero
  escritos para SQLite, que es la base de datos de la pagina publicada en Azure.
  El servidor lo corre solo la primera vez que arranca (si la BD esta vacia).
  Autor: Kenai R. Caraballo Oliveras
*/

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS Usuarios (
    id_usuario     INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre         TEXT NOT NULL CHECK (length(nombre) <= 100),
    email          TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(email) <= 150),
    password_hash  TEXT NOT NULL,
    rol            TEXT NOT NULL DEFAULT 'usuario' CHECK (rol IN ('usuario', 'admin')),
    fecha_registro TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    ultimo_login   TEXT
);

CREATE TABLE IF NOT EXISTS Categorias (
    id_categoria INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre       TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(nombre) <= 50)
);

CREATE TABLE IF NOT EXISTS Destinos (
    id_destino   INTEGER PRIMARY KEY AUTOINCREMENT,
    id_categoria INTEGER NOT NULL REFERENCES Categorias (id_categoria),
    nombre       TEXT NOT NULL CHECK (length(nombre) <= 100),
    descripcion  TEXT NOT NULL,
    lat_lon      TEXT,
    imagen       TEXT,
    activo       INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
    fecha_creado TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS Contacto (
    id_mensaje INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre     TEXT NOT NULL,
    email      TEXT NOT NULL,
    mensaje    TEXT NOT NULL,
    fecha      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS Resenas (
    id_resena  INTEGER PRIMARY KEY AUTOINCREMENT,
    id_usuario INTEGER NOT NULL REFERENCES Usuarios (id_usuario),
    id_destino INTEGER NOT NULL REFERENCES Destinos (id_destino) ON DELETE CASCADE,
    rating     INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comentario TEXT,
    fecha      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    UNIQUE (id_usuario, id_destino)
);

-- Datos de prueba
-- La contrasena del admin se cambia al arrancar si existe SEED_ADMIN_PASSWORD.
INSERT INTO Usuarios (nombre, email, password_hash, rol) VALUES
 ('Kenai Caraballo', 'admin@depeerre.com', '$2a$10$LA5z7R5PxgvoG.8CWy5lzORaoBTd3OpfZhn0gRyahWc.GMFVYnmpy', 'admin'),
 ('Usuario Demo',    'demo@depeerre.com',  '$2a$10$sCGDdVUAjPk7TiprYo0AO.IDzWOa3LgEZ.aEfzHCvpw55OFF/c4j2', 'usuario');

INSERT INTO Categorias (nombre) VALUES ('Playa'), ('Montaña'), ('Cultura'), ('Eco-Turismo');

WITH d(categoria, nombre, descripcion, lat_lon) AS (VALUES
 ('Playa', 'Playa Buyé, Cabo Rojo',
  'Playa de aguas tranquilas en el suroeste, ideal para familias y atardeceres. Recoge tu basura y evita dejar plásticos en la arena.',
  '18.0501,-67.1988'),
 ('Playa', 'Playas del este, Fajardo',
  'Zona popular para snorkel y paseos en bote hacia islas pequeñas. Respeta la vida marina y no toques los corales.',
  '18.3695,-65.6348'),
 ('Playa', 'Playa Jaboncillo, Guayanilla',
  'Playa tranquila del sur, perfecta para relajarse. Mantente en las áreas seguras y respeta la fauna local.',
  '17.9710,-66.7920'),
 ('Montaña', 'Montañas de Adjuntas',
  'Clima fresco y vistas panorámicas, ideal para senderismo y visitas a fincas de café. Sigue las veredas marcadas.',
  '18.1627,-66.7224'),
 ('Cultura', 'Cultura boricua (Ponce / Viejo San Juan)',
  'Festivales, música típica y gastronomía local. Apoya a los comercios y artesanos que mantienen nuestras tradiciones.',
  '18.0111,-66.6141'),
 ('Eco-Turismo', 'Reserva Las Cabezas de San Juan, Fajardo',
  'Recorridos guiados sobre flora, fauna y ecosistemas costeros. Sigue siempre las instrucciones del personal.',
  '18.3815,-65.6181')
)
INSERT INTO Destinos (id_categoria, nombre, descripcion, lat_lon, activo)
SELECT c.id_categoria, d.nombre, d.descripcion, d.lat_lon, 1
FROM d JOIN Categorias c ON c.nombre = d.categoria;

WITH r(email, destino, rating, comentario) AS (VALUES
 ('demo@depeerre.com',  'Playa Buyé, Cabo Rojo', 5, 'Hermoso atardecer y bien limpio. Volvería.'),
 ('demo@depeerre.com',  'Montañas de Adjuntas', 4, 'Vistas increíbles, pero lleva abrigo porque refresca.'),
 ('admin@depeerre.com', 'Reserva Las Cabezas de San Juan, Fajardo', 5, 'El recorrido guiado vale totalmente la pena.')
)
INSERT INTO Resenas (id_usuario, id_destino, rating, comentario)
SELECT u.id_usuario, de.id_destino, r.rating, r.comentario
FROM r JOIN Usuarios u ON u.email = r.email JOIN Destinos de ON de.nombre = r.destino;

INSERT INTO Contacto (nombre, email, mensaje) VALUES
 ('Maria Rivera', 'maria@example.com', 'Me encantó la página, sugiero añadir la playa Crash Boat en Aguadilla.'),
 ('Jose Torres',  'jose@example.com',  'Buen recurso para planificar viajes responsables en familia.');
